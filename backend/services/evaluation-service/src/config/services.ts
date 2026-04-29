import OpenAI from 'openai';
import { DefaultAzureCredential } from '@azure/identity';
import { CosmosClient } from '@azure/cosmos';
import { createClient } from 'redis';
import { Queue } from 'bullmq';

const isLocalDevelopment =
  process.env.LOCAL_DEV === 'true' ||
  !process.env.OPENAI_API_KEY ||
  !process.env.COSMOS_ENDPOINT ||
  !process.env.REDIS_HOST;

const credential = isLocalDevelopment ? null : new DefaultAzureCredential();

// OpenAI for agent operations
export const openai = isLocalDevelopment
  ? null
  : new OpenAI({
      apiKey: process.env.OPENAI_API_KEY
    });

// Cosmos DB
export const cosmosClient = isLocalDevelopment
  ? null
  : new CosmosClient({
      endpoint: process.env.COSMOS_ENDPOINT || '',
      aadCredentials: credential!
    });

export const database = cosmosClient?.database(process.env.COSMOS_DATABASE || 'tender-platform') || null;
export const pipelineContainer = database?.container('pipelines') || null;
export const evaluationContainer = database?.container('evaluations') || null;
export const resultsContainer = database?.container('evaluation-results') || null;

// Redis for caching and job queue
export const redisClient = isLocalDevelopment
  ? null
  : createClient({
      socket: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379')
      }
    });

redisClient?.on('error', err => console.error('Redis error:', err));
redisClient?.connect().catch(err => console.error('Failed to connect Redis:', err));

export const evaluationQueue = isLocalDevelopment
  ? null
  : new Queue('evaluations', {
      connection: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379')
      }
    });
