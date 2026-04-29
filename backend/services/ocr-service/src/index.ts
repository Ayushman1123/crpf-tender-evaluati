import express, { Express } from 'express';
import dotenv from 'dotenv';
import ocrController from './controllers/ocr.js';

dotenv.config();

const app: Express = express();
const PORT = process.env.PORT || 3002;

app.use(express.json({ limit: '100mb' }));

app.get('/health', (req, res) => {
  res.json({
    success: true,
    status: 'healthy',
    service: 'ocr-service',
    timestamp: new Date()
  });
});

// OCR Routes
app.post('/ocr/process/:documentId', ocrController.processDocument);
app.get('/ocr/status/:jobId', ocrController.getStatus);
app.post('/ocr/batch', ocrController.processBatch);

app.listen(PORT, () => {
  console.log(`OCR Service running on port ${PORT}`);
});

export default app;
