import express, { Express } from 'express';
import dotenv from 'dotenv';
import auditController from './controllers/audit.js';

dotenv.config();

const app: Express = express();
const PORT = process.env.PORT || 3005;

app.use(express.json());

app.get('/health', (req, res) => {
  res.json({
    success: true,
    status: 'healthy',
    service: 'audit-service',
    timestamp: new Date()
  });
});

// Audit Routes
app.post('/audit/log', auditController.logEvent);
app.get('/audit/tender/:tenderId', auditController.getTenderAudit);
app.get('/audit/result/:resultId', auditController.getResultAudit);
app.get('/audit/:logId', auditController.getAuditLog);

app.listen(PORT, () => {
  console.log(`Audit Service running on port ${PORT}`);
});

export default app;
