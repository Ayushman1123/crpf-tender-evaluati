import { Router, Request, Response } from 'express';
import axios from 'axios';
import { AppError } from '../middleware/errorHandler.js';

const router = Router();
const TENDER_SERVICE_URL = process.env.TENDER_SERVICE_URL || 'http://localhost:3001';

// Create tender with file upload
router.post('/', async (req: Request, res: Response) => {
  try {
    const { name, description, file } = req.body;

    if (!file) {
      throw new AppError(400, 'File is required');
    }

    const response = await axios.post(`${TENDER_SERVICE_URL}/tenders`, {
      name,
      description,
      file,
      uploadedBy: req.userId
    });

    res.status(201).json({
      success: true,
      data: response.data,
      timestamp: new Date()
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(500, 'Failed to create tender');
  }
});

// Extract criteria from tender
router.post('/:tenderId/extract-criteria', async (req: Request, res: Response) => {
  try {
    const { tenderId } = req.params;

    const response = await axios.post(
      `${TENDER_SERVICE_URL}/tenders/${tenderId}/extract-criteria`,
      {},
      { headers: { 'X-User-ID': req.userId } }
    );

    res.json({
      success: true,
      data: response.data,
      timestamp: new Date()
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(500, 'Failed to extract criteria');
  }
});

// Get tender details
router.get('/:tenderId', async (req: Request, res: Response) => {
  try {
    const { tenderId } = req.params;

    const response = await axios.get(`${TENDER_SERVICE_URL}/tenders/${tenderId}`);

    res.json({
      success: true,
      data: response.data,
      timestamp: new Date()
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(500, 'Failed to fetch tender');
  }
});

// List all tenders
router.get('/', async (req: Request, res: Response) => {
  try {
    const response = await axios.get(`${TENDER_SERVICE_URL}/tenders`);

    res.json({
      success: true,
      data: response.data,
      timestamp: new Date()
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(500, 'Failed to fetch tenders');
  }
});

// Update criteria
router.put('/:tenderId/criteria/:criteriaId', async (req: Request, res: Response) => {
  try {
    const { tenderId, criteriaId } = req.params;

    const response = await axios.put(
      `${TENDER_SERVICE_URL}/tenders/${tenderId}/criteria/${criteriaId}`,
      req.body,
      { headers: { 'X-User-ID': req.userId } }
    );

    res.json({
      success: true,
      data: response.data,
      timestamp: new Date()
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(500, 'Failed to update criteria');
  }
});

export default router;
