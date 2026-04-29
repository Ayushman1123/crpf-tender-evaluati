import express, { Express } from 'express';
import dotenv from 'dotenv';
import pipelineController from './controllers/pipeline.js';

dotenv.config();

const app: Express = express();
const PORT = process.env.PORT || 3003;

app.use(express.json());

app.get('/health', (req, res) => {
  res.json({
    success: true,
    status: 'healthy',
    service: 'evaluation-service',
    timestamp: new Date()
  });
});

// Pipeline Routes
app.post('/pipeline/start', pipelineController.startPipeline);
app.get('/pipeline/:pipelineId', pipelineController.getPipelineStatus);
app.get('/results/:tenderId', pipelineController.getResults);
app.put('/results/:resultId/override', pipelineController.overrideResult);

app.listen(PORT, () => {
  console.log(`Evaluation Service running on port ${PORT}`);
});

export default app;
