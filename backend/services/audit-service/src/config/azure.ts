import { CosmosClient } from '@azure/cosmos';
import { DefaultAzureCredential } from '@azure/identity';

const isLocalDevelopment =
  process.env.LOCAL_DEV === 'true' ||
  !process.env.COSMOS_ENDPOINT;

const credential = isLocalDevelopment ? null : new DefaultAzureCredential();

export const cosmosClient = isLocalDevelopment
  ? null
  : new CosmosClient({
      endpoint: process.env.COSMOS_ENDPOINT || '',
      aadCredentials: credential!
    });

export const database = cosmosClient?.database(process.env.COSMOS_DATABASE || 'tender-platform') || null;
export const auditContainer = database?.container('audit') || null;
