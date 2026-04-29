import { Router, Request, Response } from 'express';
import axios from 'axios';
import { AppError } from '../middleware/errorHandler.js';

const router = Router();
const TENDER_SERVICE_URL = process.env.TENDER_SERVICE_URL || 'http://localhost:3001';

// Upload bidder documents
router.post('/:bidderId/documents', async (req: Request, res: Response) => {
  try {
    const { bidderId } = req.params;
    const { tenderId, documents } = req.body;

    if (!documents || documents.length === 0) {
      throw new AppError(400, 'At least one document is required');
    }

    const response = await axios.post(
      `${TENDER_SERVICE_URL}/bidders/${bidderId}/documents`,
      { tenderId, documents },
      { headers: { 'X-User-ID': req.userId } }
    );

    res.status(201).json({
      success: true,
      data: response.data,
      timestamp: new Date()
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(500, 'Failed to upload documents');
  }
});

// Register bidder
router.post('/', async (req: Request, res: Response) => {
  try {
    const { name, email, phone, registrationNumber, tenderId } = req.body;

    const response = await axios.post(
      `${TENDER_SERVICE_URL}/bidders`,
      { name, email, phone, registrationNumber, tenderId },
      { headers: { 'X-User-ID': req.userId } }
    );

    res.status(201).json({
      success: true,
      data: response.data,
      timestamp: new Date()
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(500, 'Failed to register bidder');
  }
});

// Get bidder details
router.get('/:bidderId', async (req: Request, res: Response) => {
  try {
    const { bidderId } = req.params;

    const response = await axios.get(`${TENDER_SERVICE_URL}/bidders/${bidderId}`);

    res.json({
      success: true,
      data: response.data,
      timestamp: new Date()
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(500, 'Failed to fetch bidder');
  }
});

// List bidders for tender
router.get('/tender/:tenderId', async (req: Request, res: Response) => {
  try {
    const { tenderId } = req.params;

    const response = await axios.get(`${TENDER_SERVICE_URL}/bidders/tender/${tenderId}`);

    res.json({
      success: true,
      data: response.data,
      timestamp: new Date()
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(500, 'Failed to fetch bidders');
  }
});

export default router;
