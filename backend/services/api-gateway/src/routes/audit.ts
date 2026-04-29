import { Router, Request, Response } from 'express';
import axios from 'axios';
import { AppError } from '../middleware/errorHandler.js';

const router = Router();
const AUDIT_SERVICE_URL = process.env.AUDIT_SERVICE_URL || 'http://localhost:3005';

// Get audit trail for tender
router.get('/tender/:tenderId', async (req: Request, res: Response) => {
  try {
    const { tenderId } = req.params;
    const { skip = 0, limit = 100 } = req.query;

    const response = await axios.get(
      `${AUDIT_SERVICE_URL}/audit/tender/${tenderId}`,
      { params: { skip, limit } }
    );

    res.json({
      success: true,
      data: response.data,
      timestamp: new Date()
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(500, 'Failed to fetch audit trail');
  }
});

// Get audit log by ID
router.get('/:logId', async (req: Request, res: Response) => {
  try {
    const { logId } = req.params;

    const response = await axios.get(`${AUDIT_SERVICE_URL}/audit/${logId}`);

    res.json({
      success: true,
      data: response.data,
      timestamp: new Date()
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(500, 'Failed to fetch audit log');
  }
});

// Get audit trail for evaluation result
router.get('/result/:resultId', async (req: Request, res: Response) => {
  try {
    const { resultId } = req.params;

    const response = await axios.get(
      `${AUDIT_SERVICE_URL}/audit/result/${resultId}`
    );

    res.json({
      success: true,
      data: response.data,
      timestamp: new Date()
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(500, 'Failed to fetch audit trail');
  }
});

export default router;
