/**
 * Shared types across all microservices
 */

// Tender-related types
export interface Tender {
  id: string;
  name: string;
  description: string;
  fileUrl: string;
  uploadedBy: string;
  uploadedAt: Date;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  criteria?: EvaluationCriteria[];
}

export interface EvaluationCriteria {
  id: string;
  tenderId: string;
  name: string;
  description: string;
  type: 'numeric' | 'boolean' | 'text' | 'document';
  mandatory: boolean;
  threshold?: number;
  unit?: string;
  acceptableValues?: string[];
}

// Bidder-related types
export interface Bidder {
  id: string;
  tenderId: string;
  name: string;
  email: string;
  phone: string;
  registrationNumber: string;
  documents: BidderDocument[];
}

export interface BidderDocument {
  id: string;
  bidderId: string;
  tenderId: string;
  fileName: string;
  fileUrl: string;
  fileType: 'pdf' | 'image' | 'docx' | 'xlsx';
  uploadedAt: Date;
  ocrProcessed: boolean;
  ocrConfidence?: number;
  extractedText?: string;
  documentType?: 'proof_of_experience' | 'financial' | 'compliance' | 'other';
}

// Evaluation-related types
export interface EvaluationResult {
  id: string;
  tenderId: string;
  bidderId: string;
  criteriaId: string;
  verdict: 'eligible' | 'not_eligible' | 'needs_review';
  confidence: number;
  evidence: EvidenceReference[];
  notes?: string;
  reviewedBy?: string;
  reviewedAt?: Date;
  overriddenFrom?: string;
}

export interface EvidenceReference {
  documentId: string;
  fileName: string;
  pageNumber?: number;
  extractedValue: string;
  confidence: number;
}

// Pipeline execution
export interface PipelineExecution {
  id: string;
  tenderId: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  currentAgent: number;
  startedAt: Date;
  completedAt?: Date;
  error?: string;
  results: EvaluationResult[];
}

// Audit trail
export interface AuditLog {
  id: string;
  tenderId: string;
  timestamp: Date;
  agentId: string;
  agentVersion: string;
  action: string;
  input: Record<string, any>;
  output: Record<string, any>;
  userId?: string;
  modelUsed?: string;
  confidence?: number;
}

// API Response types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp: Date;
}

// User/authenticate types
export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'admin' | 'evaluator' | 'reviewer';
  azureId?: string;
}

export interface AuthToken {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}
