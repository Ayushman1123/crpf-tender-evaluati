import { Router, Request, Response } from 'express';
import axios from 'axios';
import { AppError } from '../middleware/errorHandler.js';

const router = Router();
const REPORT_SERVICE_URL = process.env.REPORT_SERVICE_URL || 'http://localhost:3004';

// Generate evaluation report
router.post('/:tenderId/generate', async (req: Request, res: Response) => {
  try {
    const { tenderId } = req.params;

    const response = await axios.post(
      `${REPORT_SERVICE_URL}/reports/${tenderId}/generate`,
      {},
      { headers: { 'X-User-ID': req.userId } }
    );

    res.status(201).json({
      success: true,
      data: response.data,
      timestamp: new Date()
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(500, 'Failed to generate report');
  }
});

// Get report
router.get('/:reportId', async (req: Request, res: Response) => {
  try {
    const { reportId } = req.params;

    const response = await axios.get(`${REPORT_SERVICE_URL}/reports/${reportId}`);

    res.json({
      success: true,
      data: response.data,
      timestamp: new Date()
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(500, 'Failed to fetch report');
  }
});

// Export report as PDF
router.get('/:reportId/pdf', async (req: Request, res: Response) => {
  try {
    const { reportId } = req.params;

    const response = await axios.get(
      `${REPORT_SERVICE_URL}/reports/${reportId}/pdf`,
      { responseType: 'arraybuffer' }
    );

    res.set('Content-Type', 'application/pdf');
    res.send(response.data);
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(500, 'Failed to export report');
  }
});

export default router;
