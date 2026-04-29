export type CriterionType = 'financial' | 'technical' | 'compliance' | 'document'

export type VerdictStatus = 'ELIGIBLE' | 'NOT_ELIGIBLE' | 'NEEDS_REVIEW'

export interface Criterion {
  id: string
  criterion_text: string
  type: CriterionType
  mandatory: boolean
  threshold: number | null
  unit: string | null
  notes: string
}

export interface ExtractedDocument {
  filename: string
  extracted_text: string
  file_type: string
  ocr_confidence: number
  page_count: number
}

export interface Evidence {
  criterion_id: string
  found_value: string
  source_document: string
  source_page: number
  confidence: number
  notes: string
}

export interface CriterionVerdict {
  criterion_id: string
  verdict: VerdictStatus
  reason: string
  evidence_ref: Evidence | null
  confidence: number
}

export interface BidderEvaluation {
  bidder_id: string
  bidder_name: string
  overall_verdict: VerdictStatus
  criterion_verdicts: CriterionVerdict[]
}

export interface AgentLog {
  timestamp: string
  agent_id: string
  criterion_id?: string
  bidder_id?: string
  input_hash: string
  output: any
  model_version: string
  confidence?: number
}

export interface HumanReview {
  id: string
  tender_id: string
  bidder_id: string
  criterion_id: string
  original_verdict: VerdictStatus
  override_verdict: VerdictStatus
  reviewer_id: string
  justification: string
  timestamp: string
}

export interface TenderData {
  id: string
  name: string
  criteria: Criterion[]
  uploaded_at: string
}

export interface BidderSubmission {
  bidder_id: string
  bidder_name: string
  documents: File[]
  extracted_documents?: ExtractedDocument[]
}

export interface PipelineStatus {
  current_agent: number
  agent_name: string
  status: 'idle' | 'running' | 'completed' | 'error'
  progress: number
  message: string
}

export interface EvaluationReport {
  tender_id: string
  tender_name: string
  total_bidders: number
  eligible_count: number
  not_eligible_count: number
  needs_review_count: number
  bidder_evaluations: BidderEvaluation[]
  generated_at: string
  audit_logs: AgentLog[]
}
