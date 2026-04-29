import { DocumentAnalysisClient, AzureKeyCredential } from '@azure/ai-form-recognizer';
import { BlobServiceClient } from '@azure/storage-blob';
import { DefaultAzureCredential } from '@azure/identity';
import { CosmosClient } from '@azure/cosmos';

const isLocalDevelopment =
  process.env.LOCAL_DEV === 'true' ||
  !process.env.FORM_RECOGNIZER_ENDPOINT ||
  !process.env.COSMOS_ENDPOINT ||
  !process.env.AZURE_STORAGE_ACCOUNT;

const credential = isLocalDevelopment ? null : new DefaultAzureCredential();

// Azure Form Recognizer for OCR
export const ocrClient = isLocalDevelopment
  ? null
  : new DocumentAnalysisClient(
      process.env.FORM_RECOGNIZER_ENDPOINT || '',
      new AzureKeyCredential(process.env.FORM_RECOGNIZER_KEY || '')
    );

// Azure Blob Storage
export const blobServiceClient = isLocalDevelopment
  ? null
  : new BlobServiceClient(
      `https://${process.env.AZURE_STORAGE_ACCOUNT}.blob.core.windows.net`,
      credential!
    );

// Cosmos DB
export const cosmosClient = isLocalDevelopment
  ? null
  : new CosmosClient({
      endpoint: process.env.COSMOS_ENDPOINT || '',
      aadCredentials: credential!
    });

export const database = cosmosClient?.database(process.env.COSMOS_DATABASE || 'tender-platform') || null;
export const ocrJobContainer = database?.container('ocr-jobs') || null;
export const documentContainer = database?.container('documents') || null;
