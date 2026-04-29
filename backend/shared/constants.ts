/**
 * Shared constants and configuration
 */

export const AGENT_CONFIG = {
  AGENT_1_TENDER_PARSER: {
    name: 'Tender Parser',
    version: '1.0.0',
    timeout: 30000,
  },
  AGENT_2_OCR: {
    name: 'OCR Processor',
    version: '1.0.0',
    timeout: 60000,
  },
  AGENT_3_MATCHER: {
    name: 'Criteria Matcher',
    version: '1.0.0',
    timeout: 45000,
  },
  AGENT_4_VERDICT: {
    name: 'Verdict Generator',
    version: '1.0.0',
    timeout: 45000,
  },
  AGENT_5_REPORT: {
    name: 'Report Generator',
    version: '1.0.0',
    timeout: 60000,
  },
  AGENT_6_REVIEW_ROUTER: {
    name: 'Review Router',
    version: '1.0.0',
    timeout: 30000,
  },
};

export const OCR_CONFIG = {
  MIN_CONFIDENCE_THRESHOLD: 0.5,
  SUPPORTED_FILE_TYPES: ['pdf', 'image', 'docx'],
  MAX_FILE_SIZE: 50 * 1024 * 1024, // 50MB
};

export const EVALUATION_CONFIG = {
  MIN_CONFIDENCE_FOR_AUTO_DECISION: 0.7,
  CONFIDENCE_THRESHOLD_REVIEW: 0.7,
};

export const DATABASE_CONFIG = {
  CONNECTION_TIMEOUT: 5000,
  QUERY_TIMEOUT: 30000,
};

export const AZURE_CONFIG = {
  STORAGE_CONTAINER_DOCUMENTS: 'tender-documents',
  STORAGE_CONTAINER_REPORTS: 'evaluation-reports',
  STORAGE_CONTAINER_AUDITS: 'audit-logs',
};
