/**
 * Scheduled task system using Azure Functions or CRON jobs
 * This runs periodic maintenance and batch operations
 */

import { CronJob } from 'cron';
import axios from 'axios';

// Cleanup old unprocessed documents (every 24 hours)
export const cleanupDocumentsJob = new CronJob('0 0 * * *', async () => {
  console.log('Running document cleanup job...');
  try {
    // Mark documents older than 30 days as archived
    const response = await axios.post('http://localhost:3001/admin/cleanup-documents', {
      olderThanDays: 30
    });
    console.log('Cleanup completed:', response.data);
  } catch (error) {
    console.error('Cleanup job failed:', error);
  }
});

// Retry failed OCR jobs (every 2 hours)
export const retryOCRJob = new CronJob('0 */2 * * *', async () => {
  console.log('Retrying failed OCR jobs...');
  try {
    const response = await axios.post('http://localhost:3002/admin/retry-failed-jobs', {
      limit: 50
    });
    console.log('OCR retry completed:', response.data);
  } catch (error) {
    console.error('OCR retry job failed:', error);
  }
});

// Generate daily summary reports (every day at 6 AM)
export const dailySummaryJob = new CronJob('0 6 * * *', async () => {
  console.log('Generating daily summary reports...');
  try {
    const response = await axios.post('http://localhost:3004/admin/generate-daily-summary');
    console.log('Daily summary generated:', response.data);
  } catch (error) {
    console.error('Daily summary job failed:', error);
  }
});

// Archive old audit logs (every Sunday at midnight)
export const archiveAuditLogsJob = new CronJob('0 0 * * 0', async () => {
  console.log('Archiving old audit logs...');
  try {
    const response = await axios.post('http://localhost:3005/admin/archive-old-logs', {
      olderThanDays: 90
    });
    console.log('Audit log archival completed:', response.data);
  } catch (error) {
    console.error('Audit archival job failed:', error);
  }
});

// Health check for all services (every 5 minutes)
export const healthCheckJob = new CronJob('*/5 * * * *', async () => {
  console.log('Running health checks...');
  const services = [
    { name: 'API Gateway', url: 'http://localhost:3000/api/health' },
    { name: 'Tender Service', url: 'http://localhost:3001/health' },
    { name: 'OCR Service', url: 'http://localhost:3002/health' },
    { name: 'Evaluation Service', url: 'http://localhost:3003/health' },
    { name: 'Report Service', url: 'http://localhost:3004/health' },
    { name: 'Audit Service', url: 'http://localhost:3005/health' }
  ];

  for (const service of services) {
    try {
      await axios.get(service.url, { timeout: 5000 });
      console.log(`✓ ${service.name} is healthy`);
    } catch (error) {
      console.error(`✗ ${service.name} is down`);
      // TODO: Send alert to monitoring system
    }
  }
});

// Export job starter function
export function startScheduledJobs() {
  console.log('Starting scheduled jobs...');
  
  if (process.env.ENABLE_CLEANUP_JOB !== 'false') cleanupDocumentsJob.start();
  if (process.env.ENABLE_OCR_RETRY !== 'false') retryOCRJob.start();
  if (process.env.ENABLE_DAILY_SUMMARY !== 'false') dailySummaryJob.start();
  if (process.env.ENABLE_AUDIT_ARCHIVE !== 'false') archiveAuditLogsJob.start();
  if (process.env.ENABLE_HEALTH_CHECK !== 'false') healthCheckJob.start();

  console.log('Scheduled jobs started');
}

// Graceful shutdown
export function stopScheduledJobs() {
  console.log('Stopping scheduled jobs...');
  cleanupDocumentsJob.stop();
  retryOCRJob.stop();
  dailySummaryJob.stop();
  archiveAuditLogsJob.stop();
  healthCheckJob.stop();
  console.log('All scheduled jobs stopped');
}
