import { BlobServiceClient } from '@azure/storage-blob';
import { CosmosClient } from '@azure/cosmos';
import { DefaultAzureCredential } from '@azure/identity';

const isLocalDevelopment =
  process.env.LOCAL_DEV === 'true' ||
  !process.env.AZURE_STORAGE_ACCOUNT ||
  !process.env.COSMOS_ENDPOINT;

const credential = isLocalDevelopment ? null : new DefaultAzureCredential();

export const blobServiceClient = isLocalDevelopment
  ? null
  : new BlobServiceClient(
      `https://${process.env.AZURE_STORAGE_ACCOUNT}.blob.core.windows.net`,
      credential!
    );

export const cosmosClient = isLocalDevelopment
  ? null
  : new CosmosClient({
      endpoint: process.env.COSMOS_ENDPOINT || '',
      aadCredentials: credential!
    });

export const database = cosmosClient?.database(process.env.COSMOS_DATABASE || 'tender-platform') || null;
export const reportContainer = database?.container('reports') || null;
export const resultsContainer = database?.container('evaluation-results') || null;
