import express, { Express } from 'express';
import dotenv from 'dotenv';
import 'express-async-errors';

dotenv.config();

import tenderController from './controllers/tender.js';
import bidderController from './controllers/bidder.js';
import { errorHandler } from './middleware/errorHandler.js';

const app: Express = express();
const PORT = process.env.PORT || 3001;

app.use(express.json({ limit: '100mb' }));

app.get('/health', (req, res) => {
  res.json({
    success: true,
    status: 'healthy',
    service: 'tender-service',
    timestamp: new Date()
  });
});

// Routes
app.post('/tenders', tenderController.createTender);
app.get('/tenders', tenderController.getTenders);
app.get('/tenders/:tenderId', tenderController.getTenderById);
app.post('/tenders/:tenderId/extract-criteria', tenderController.extractCriteria);
app.put('/tenders/:tenderId/criteria/:criteriaId', tenderController.updateCriteria);

app.post('/bidders', bidderController.registerBidder);
app.get('/bidders/:bidderId', bidderController.getBidderById);
app.get('/bidders/tender/:tenderId', bidderController.getBiddersByTenderId);
app.post('/bidders/:bidderId/documents', bidderController.uploadDocuments);

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Tender Service running on port ${PORT}`);
});

export default app;
