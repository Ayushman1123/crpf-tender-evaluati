# Azure Infrastructure as Code (Terraform)
# Complete microservices deployment on Azure

terraform {
  required_version = ">= 1.0"
  
  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 3.0"
    }
    kubernetes = {
      source  = "hashicorp/kubernetes"
      version = "~> 2.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.0"
    }
  }

  backend "azurerm" {
    resource_group_name  = "tender-eval-rg"
    storage_account_name = "tenderevalstate"
    container_name       = "tfstate"
    key                  = "prod.tfstate"
  }
}

provider "azurerm" {
  features {
    virtual_machine {
      graceful_shutdown = true
    }
  }
}

# Local variables
locals {
  project_name = "tender-evaluation"
  environment  = var.environment
  location     = var.azure_region
  
  tags = {
    Environment = local.environment
    Project     = local.project_name
    ManagedBy   = "Terraform"
    CreatedAt   = timestamp()
  }
}

# Resource Group
resource "azurerm_resource_group" "main" {
  name     = "${local.project_name}-${local.environment}-rg"
  location = local.location
  tags     = local.tags
}

# Service Principal for AKS
resource "azurerm_user_assigned_identity" "aks" {
  name                = "${local.project_name}-aks-identity"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  tags                = local.tags
}

# Container Registry
resource "azurerm_container_registry" "acr" {
  name                = "${replace(local.project_name, "-", "")}${local.environment}acr"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  sku                 = "Premium"
  admin_enabled       = true
  
  tags = local.tags
}

# Virtual Network
resource "azurerm_virtual_network" "vnet" {
  name                = "${local.project_name}-${local.environment}-vnet"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  address_space       = ["10.0.0.0/16"]
  
  tags = local.tags
}

# Subnet for AKS
resource "azurerm_subnet" "aks" {
  name                 = "aks-subnet"
  resource_group_name  = azurerm_resource_group.main.name
  virtual_network_name = azurerm_virtual_network.vnet.name
  address_prefixes     = ["10.0.1.0/24"]
}

# Subnet for Container Instances
resource "azurerm_subnet" "container" {
  name                 = "container-subnet"
  resource_group_name  = azurerm_resource_group.main.name
  virtual_network_name = azurerm_virtual_network.vnet.name
  address_prefixes     = ["10.0.2.0/24"]

  delegation {
    name = "delegation"
    service_delegation {
      name = "Microsoft.ContainerInstance/containerGroups"
    }
  }
}

# AKS Cluster
resource "azurerm_kubernetes_cluster" "aks" {
  name                = "${local.project_name}-${local.environment}-aks"
  location            = azurerm_resource_group.main.location
  resource_group_name = azurerm_resource_group.main.name
  dns_prefix          = "${local.project_name}-${local.environment}"
  kubernetes_version  = "1.27"

  default_node_pool {
    name            = "default"
    node_count      = var.aks_node_count
    vm_size         = var.aks_vm_size
    vnet_subnet_id  = azurerm_subnet.aks.id
    os_disk_size_gb = 100

    upgrade_settings {
      max_surge = "10"
    }
  }

  identity {
    type         = "UserAssigned"
    identity_ids = [azurerm_user_assigned_identity.aks.id]
  }

  network_profile {
    network_plugin    = "azure"
    load_balancer_sku = "standard"
    network_policy    = "azure"
  }

  tags = local.tags

  depends_on = [azurerm_role_assignment.acrpull]
}

# Role assignment for ACR pull
resource "azurerm_role_assignment" "acrpull" {
  scope              = azurerm_container_registry.acr.id
  role_definition_name = "AcrPull"
  principal_id       = azurerm_user_assigned_identity.aks.principal_id
}

# Cosmos DB Account
resource "azurerm_cosmosdb_account" "cosmos" {
  name                = "${local.project_name}-${local.environment}-cosmos"
  location            = azurerm_resource_group.main.location
  resource_group_name = azurerm_resource_group.main.name
  offer_type          = "Standard"
  
  consistency_policy {
    consistency_level = "Strong"
  }

  geo_location {
    location          = azurerm_resource_group.main.location
    failover_priority = 0
  }

  depends_on = [azurerm_resource_group.main]
  tags       = local.tags
}

# Cosmos DB Database
resource "azurerm_cosmosdb_sql_database" "database" {
  name                = "tender-platform"
  account_name        = azurerm_cosmosdb_account.cosmos.name
  resource_group_name = azurerm_resource_group.main.name
}

# Cosmos DB Containers
resource "azurerm_cosmosdb_sql_container" "containers" {
  for_each = toset([
    "tenders",
    "bidders",
    "documents",
    "criteria",
    "pipelines",
    "evaluations",
    "evaluation-results",
    "ocr-jobs",
    "reports",
    "audit"
  ])

  name                = each.key
  account_name        = azurerm_cosmosdb_account.cosmos.name
  database_name       = azurerm_cosmosdb_sql_database.database.name
  resource_group_name = azurerm_resource_group.main.name
  partition_key_path  = "/id"

  indexing_policy {
    indexing_mode = "consistent"
    included_path {
      path = "/*"
    }
  }
}

# Storage Account
resource "azurerm_storage_account" "storage" {
  name                     = "${replace(local.project_name, "-", "")}${local.environment}storage"
  resource_group_name      = azurerm_resource_group.main.name
  location                 = azurerm_resource_group.main.location
  account_tier             = "Standard"
  account_replication_type = "GRS"
  
  tags = local.tags
}

# Storage Containers
resource "azurerm_storage_container" "containers" {
  for_each = toset([
    "tender-documents",
    "bidder-documents",
    "evaluation-reports",
    "audit-logs"
  ])

  name                  = each.key
  storage_account_name  = azurerm_storage_account.storage.name
  container_access_type = "private"
}

# App Configuration Service
resource "azurerm_app_configuration" "appconfig" {
  name                = "${local.project_name}-${local.environment}-config"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  
  sku = "standard"
  
  tags = local.tags
}

# Key Vault
resource "azurerm_key_vault" "vault" {
  name                = "${local.project_name}-${local.environment}-kv"
  location            = azurerm_resource_group.main.location
  resource_group_name = azurerm_resource_group.main.name
  tenant_id           = data.azurerm_client_config.current.tenant_id
  sku_name            = "standard"

  access_policy {
    tenant_id = data.azurerm_client_config.current.tenant_id
    object_id = data.azurerm_client_config.current.object_id

    secret_permissions = [
      "Get",
      "List",
      "Set",
      "Delete",
      "Recover",
      "Backup",
      "Restore"
    ]
  }

  tags = local.tags
}

# Secrets
resource "azurerm_key_vault_secret" "secrets" {
  for_each = var.key_vault_secrets

  name            = each.key
  value           = each.value
  key_vault_id    = azurerm_key_vault.vault.id
  expiration_date = timeadd(timestamp(), "8760h") # 1 year
}

# Azure Cache for Redis
resource "azurerm_redis_cache" "redis" {
  name                = "${local.project_name}-${local.environment}-redis"
  location            = azurerm_resource_group.main.location
  resource_group_name = azurerm_resource_group.main.name
  capacity            = 2
  family              = "C"
  sku_name            = "Standard"
  enable_non_ssl_port = false

  minimum_tls_version = "1.2"

  tags = local.tags
}

# Application Insights
resource "azurerm_application_insights" "appinsights" {
  name                = "${local.project_name}-${local.environment}-ai"
  location            = azurerm_resource_group.main.location
  resource_group_name = azurerm_resource_group.main.name
  application_type    = "web"

  tags = local.tags
}

# Log Analytics Workspace
resource "azurerm_log_analytics_workspace" "logs" {
  name                = "${local.project_name}-${local.environment}-logs"
  location            = azurerm_resource_group.main.location
  resource_group_name = azurerm_resource_group.main.name
  sku                 = "PerGB2018"
  retention_in_days   = 30

  tags = local.tags
}

# Data source for current Azure context
data "azurerm_client_config" "current" {}

# Outputs
output "aks_cluster_name" {
  value       = azurerm_kubernetes_cluster.aks.name
  description = "AKS Cluster Name"
}

output "acr_url" {
  value       = azurerm_container_registry.acr.login_server
  description = "Azure Container Registry URL"
}

output "cosmos_db_endpoint" {
  value       = azurerm_cosmosdb_account.cosmos.endpoint
  description = "Cosmos DB Endpoint"
}

output "storage_account_name" {
  value       = azurerm_storage_account.storage.name
  description = "Storage Account Name"
}

output "key_vault_id" {
  value       = azurerm_key_vault.vault.id
  description = "Key Vault ID"
}
