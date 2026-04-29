import { BlobServiceClient } from '@azure/storage-blob';
import { CosmosClient } from '@azure/cosmos';
import { DefaultAzureCredential } from '@azure/identity';

const isLocalDevelopment =
  process.env.LOCAL_DEV === 'true' ||
  !process.env.AZURE_STORAGE_ACCOUNT ||
  !process.env.COSMOS_ENDPOINT;

const credential = isLocalDevelopment ? null : new DefaultAzureCredential();

// Azure Blob Storage for file uploads
export const blobServiceClient = isLocalDevelopment
  ? null
  : new BlobServiceClient(
      `https://${process.env.AZURE_STORAGE_ACCOUNT}.blob.core.windows.net`,
      credential!
    );

// Cosmos DB for document metadata
export const cosmosClient = isLocalDevelopment
  ? null
  : new CosmosClient({
      endpoint: process.env.COSMOS_ENDPOINT || '',
      aadCredentials: credential!
    });

export const database = cosmosClient?.database(process.env.COSMOS_DATABASE || 'tender-platform') || null;

// Containers
export const tenderContainer = database?.container('tenders') || null;
export const bidderContainer = database?.container('bidders') || null;
export const documentContainer = database?.container('documents') || null;
export const criteriaContainer = database?.container('criteria') || null;
