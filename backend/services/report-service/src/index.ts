import express, { Express } from 'express';
import dotenv from 'dotenv';
import reportController from './controllers/report.js';

dotenv.config();

const app: Express = express();
const PORT = process.env.PORT || 3004;

app.use(express.json());

app.get('/health', (req, res) => {
  res.json({
    success: true,
    status: 'healthy',
    service: 'report-service',
    timestamp: new Date()
  });
});

// Report Routes
app.post('/reports/:tenderId/generate', reportController.generateReport);
app.get('/reports/:reportId', reportController.getReport);
app.get('/reports/:reportId/pdf', reportController.exportPDF);

app.listen(PORT, () => {
  console.log(`Report Service running on port ${PORT}`);
});

export default app;
