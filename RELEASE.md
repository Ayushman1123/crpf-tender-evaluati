# Release Guide

This project now uses a release-first Azure delivery flow for all backend microservices.

## What happens in CI/CD

1. Build each backend service.
2. Build and push containers to Azure Container Registry (ACR).
3. Generate release manifests from `infrastructure/kubernetes/release-template.yaml`.
4. Stamp images with the release tag (`Build.BuildId`).
5. Deploy:
   - `develop` branch -> development AKS namespace.
   - `v*` tags -> production AKS namespace.

## Required pipeline variables

- `AZURE_CONTAINER_REGISTRY_URL` (for example: `myregistry.azurecr.io`)

## Required service connections

- `azure-container-registry`
- `aks-dev-connection`
- `aks-prod-connection`

## Required Kubernetes secret

Create secret `platform-secrets` in namespace `tender-platform` before deployment.
Use `infrastructure/kubernetes/platform-secrets.example.yaml` as a template.

## Creating a production release

1. Merge validated code into `main`.
2. Create and push a semantic tag:
   - `git tag v1.0.0`
   - `git push origin v1.0.0`
3. Azure Pipeline deploys the tagged release to production.
