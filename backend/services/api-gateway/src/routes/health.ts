import { Router, Request, Response } from 'express';
import axios from 'axios';

const router = Router();

type ServiceHealth = {
  status: 'healthy' | 'unhealthy';
  message?: string;
};

async function checkService(url: string): Promise<ServiceHealth> {
  try {
    const response = await axios.get(url, { timeout: 2500 });
    if (response.status >= 200 && response.status < 300) {
      return { status: 'healthy' };
    }

    return { status: 'unhealthy', message: `HTTP ${response.status}` };
  } catch (error: any) {
    return {
      status: 'unhealthy',
      message: error?.message || 'No response'
    };
  }
}

router.get('/', async (req: Request, res: Response) => {
  const tenderServiceUrl = process.env.TENDER_SERVICE_URL || 'http://localhost:3001';
  const ocrServiceUrl = process.env.OCR_SERVICE_URL || 'http://localhost:3002';
  const evaluationServiceUrl = process.env.EVALUATION_SERVICE_URL || 'http://localhost:3003';
  const reportServiceUrl = process.env.REPORT_SERVICE_URL || 'http://localhost:3004';
  const auditServiceUrl = process.env.AUDIT_SERVICE_URL || 'http://localhost:3005';

  const [
    tenderHealth,
    ocrHealth,
    evaluationHealth,
    reportHealth,
    auditHealth
  ] = await Promise.all([
    checkService(`${tenderServiceUrl}/health`),
    checkService(`${ocrServiceUrl}/health`),
    checkService(`${evaluationServiceUrl}/health`),
    checkService(`${reportServiceUrl}/health`),
    checkService(`${auditServiceUrl}/health`)
  ]);

  const services = {
    api_gateway: { status: 'healthy' as const },
    tender_service: tenderHealth,
    ocr_service: ocrHealth,
    evaluation_service: evaluationHealth,
    report_service: reportHealth,
    audit_service: auditHealth
  };

  const hasCriticalFailure = [
    tenderHealth.status,
    evaluationHealth.status,
    reportHealth.status
  ].includes('unhealthy');

  res.status(hasCriticalFailure ? 503 : 200).json({
    success: !hasCriticalFailure,
    status: hasCriticalFailure ? 'degraded' : 'healthy',
    timestamp: new Date(),
    uptime: process.uptime(),
    services
  });
});

router.get('/ready', (req: Request, res: Response) => {
  res.json({
    success: true,
    ready: true,
    timestamp: new Date()
  });
});

export default router;
