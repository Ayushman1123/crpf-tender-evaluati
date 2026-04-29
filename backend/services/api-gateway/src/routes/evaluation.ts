import { Router, Request, Response } from 'express';
import axios from 'axios';
import { AppError } from '../middleware/errorHandler.js';

const router = Router();
const EVALUATION_SERVICE_URL = process.env.EVALUATION_SERVICE_URL || 'http://localhost:3003';

// Start evaluation pipeline
router.post('/pipeline/start', async (req: Request, res: Response) => {
  try {
    const { tenderId, criteria, bidders } = req.body;

    if (!tenderId) {
      throw new AppError(400, 'tenderId is required');
    }

    const response = await axios.post(
      `${EVALUATION_SERVICE_URL}/pipeline/start`,
      { tenderId, criteria, bidders },
      { headers: { 'X-User-ID': req.userId } }
    );

    res.status(201).json({
      success: true,
      data: response.data,
      timestamp: new Date()
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(500, 'Failed to start evaluation pipeline');
  }
});

// Get pipeline status
router.get('/pipeline/:pipelineId', async (req: Request, res: Response) => {
  try {
    const { pipelineId } = req.params;

    const response = await axios.get(
      `${EVALUATION_SERVICE_URL}/pipeline/${pipelineId}`
    );

    res.json({
      success: true,
      data: response.data,
      timestamp: new Date()
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(500, 'Failed to fetch pipeline status');
  }
});

// Get evaluation results
router.get('/results/:tenderId', async (req: Request, res: Response) => {
  try {
    const { tenderId } = req.params;

    const response = await axios.get(
      `${EVALUATION_SERVICE_URL}/results/${tenderId}`
    );

    res.json({
      success: true,
      data: response.data,
      timestamp: new Date()
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(500, 'Failed to fetch evaluation results');
  }
});

// Override evaluation result
router.put('/results/:resultId/override', async (req: Request, res: Response) => {
  try {
    const { resultId } = req.params;
    const { verdict, notes } = req.body;

    const response = await axios.put(
      `${EVALUATION_SERVICE_URL}/results/${resultId}/override`,
      { verdict, notes },
      { headers: { 'X-User-ID': req.userId } }
    );

    res.json({
      success: true,
      data: response.data,
      timestamp: new Date()
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(500, 'Failed to override evaluation result');
  }
});

export default router;
