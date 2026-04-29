import type { BidderEvaluation, BidderSubmission, Criterion, CriterionType, ExtractedDocument, PipelineStatus } from './types'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api').replace(/\/$/, '')

const AGENT_NAMES: Record<number, string> = {
  1: 'Tender Parser',
  2: 'OCR Processor',
  3: 'Criteria Matcher',
  4: 'Verdict Scorer',
  5: 'Risk Analyzer',
  6: 'Compliance Reviewer',
  7: 'Fraud Signal Detector',
  8: 'Review Router'
}

type ApiRequestOptions = {
  method?: string
  body?: unknown
}

type RawCriterion = {
  id: string
  criterion_text?: string
  description?: string
  name?: string
  type?: string
  mandatory?: boolean
  threshold?: number | null
  unit?: string | null
  notes?: string
}

type RawEvidence = {
  criterion_id?: string
  found_value?: string
  source_document?: string
  source_page?: number
  confidence?: number
  notes?: string
}

type RawCriterionVerdict = {
  criterion_id?: string
  verdict?: string
  reason?: string
  confidence?: number
  evidence_ref?: RawEvidence | null
}

type RawBidderEvaluation = {
  bidder_id?: string
  bidder_name?: string
  overall_verdict?: string
  criterion_verdicts?: RawCriterionVerdict[]
}

type PipelineStartResponse = {
  pipelineId: string
  status: string
  results?: RawBidderEvaluation[]
}

async function sleep(ms: number): Promise<void> {
  await new Promise(resolve => setTimeout(resolve, ms))
}

function toCriterionType(type: string | undefined): CriterionType {
  if (type === 'financial' || type === 'technical' || type === 'compliance' || type === 'document') {
    return type
  }

  if (type === 'numeric') {
    return 'financial'
  }

  return 'compliance'
}

function toVerdict(value: string | undefined): 'ELIGIBLE' | 'NOT_ELIGIBLE' | 'NEEDS_REVIEW' {
  const normalized = (value || '').toUpperCase()
  if (normalized === 'ELIGIBLE' || normalized === 'NOT_ELIGIBLE' || normalized === 'NEEDS_REVIEW') {
    return normalized
  }

  if (normalized === 'NOT_ELIGIBLE') {
    return 'NOT_ELIGIBLE'
  }

  return normalized === 'ELIGIBLE' ? 'ELIGIBLE' : 'NEEDS_REVIEW'
}

function unwrapApiData<T>(payload: unknown): T {
  let value = payload as Record<string, unknown>
  let depth = 0

  while (value && typeof value === 'object' && 'data' in value && depth < 4) {
    value = value.data as Record<string, unknown>
    depth += 1
  }

  return value as T
}

async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: options.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-User-ID': 'frontend-user'
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined
  })

  const payload = await response.json().catch(() => null)

  if (!response.ok || (payload && payload.success === false)) {
    const message = payload?.error || payload?.message || `Request failed with ${response.status}`
    throw new Error(message)
  }

  return unwrapApiData<T>(payload)
}

function normalizeCriterion(item: RawCriterion, index: number): Criterion {
  return {
    id: item.id,
    criterion_text: item.criterion_text || item.description || item.name || `Criterion ${index + 1}`,
    type: toCriterionType(item.type),
    mandatory: item.mandatory !== false,
    threshold: typeof item.threshold === 'number' ? item.threshold : null,
    unit: item.unit || null,
    notes: item.notes || ''
  }
}

function normalizeEvaluation(item: RawBidderEvaluation): BidderEvaluation {
  return {
    bidder_id: item.bidder_id || 'unknown-bidder',
    bidder_name: item.bidder_name || 'Unknown Bidder',
    overall_verdict: toVerdict(item.overall_verdict),
    criterion_verdicts: (item.criterion_verdicts || []).map(verdict => ({
      criterion_id: verdict.criterion_id || 'unknown-criterion',
      verdict: toVerdict(verdict.verdict),
      reason: verdict.reason || 'No reason provided',
      confidence: typeof verdict.confidence === 'number' ? verdict.confidence : 0,
      evidence_ref: verdict.evidence_ref
        ? {
            criterion_id: verdict.evidence_ref.criterion_id || verdict.criterion_id || 'unknown-criterion',
            found_value: verdict.evidence_ref.found_value || 'n/a',
            source_document: verdict.evidence_ref.source_document || 'unknown',
            source_page: typeof verdict.evidence_ref.source_page === 'number' ? verdict.evidence_ref.source_page : 1,
            confidence: typeof verdict.evidence_ref.confidence === 'number' ? verdict.evidence_ref.confidence : 0,
            notes: verdict.evidence_ref.notes || ''
          }
        : null
    }))
  }
}

async function toBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const value = String(reader.result || '')
      const encoded = value.includes(',') ? value.split(',')[1] : value
      resolve(encoded)
    }
    reader.onerror = () => reject(new Error(`Failed to read file: ${file.name}`))
    reader.readAsDataURL(file)
  })
}

async function extractDocumentContent(file: File): Promise<{ extractedText: string; ocrConfidence: number }> {
  if (file.type.startsWith('image/')) {
    return {
      extractedText: `[Image document uploaded: ${file.name}]`,
      ocrConfidence: 0.55
    }
  }

  const text = await file.text().catch(() => '')
  const normalized = text.replace(/\s+/g, ' ').trim()

  if (normalized.length === 0) {
    return {
      extractedText: `[Binary document uploaded: ${file.name}]`,
      ocrConfidence: 0.6
    }
  }

  return {
    extractedText: normalized.slice(0, 16000),
    ocrConfidence: 0.92
  }
}

export function getAgentName(agentId: number): string {
  return AGENT_NAMES[agentId] || ''
}

export function safeGithubUrl(url: string | undefined): string {
  if (!url) {
    return 'https://github.com'
  }

  try {
    const parsed = new URL(url)
    if (!/^https?:$/.test(parsed.protocol) || parsed.hostname !== 'github.com') {
      return 'https://github.com'
    }
    return parsed.toString()
  } catch {
    return 'https://github.com'
  }
}

export async function createTenderAndExtractCriteria(file: File): Promise<{ tenderId: string; criteria: Criterion[] }> {
  const [base64Data, localText] = await Promise.all([
    toBase64(file),
    file.text().catch(() => '')
  ])

  const tender = await apiRequest<{ id: string }>('/tenders', {
    method: 'POST',
    body: {
      name: file.name,
      description: `Tender uploaded from web UI (${new Date().toISOString()})`,
      file: {
        data: base64Data,
        fileName: file.name,
        fileType: file.type,
        textContent: localText.slice(0, 20000)
      }
    }
  })

  const rawCriteria = await apiRequest<RawCriterion[]>(`/tenders/${tender.id}/extract-criteria`, {
    method: 'POST',
    body: {}
  })

  return {
    tenderId: tender.id,
    criteria: (rawCriteria || []).map(normalizeCriterion)
  }
}

export async function syncBidderDocuments(
  tenderId: string,
  bidderName: string,
  files: File[],
  existingBidderId?: string
): Promise<{ bidderId: string; extractedDocuments: ExtractedDocument[] }> {
  const bidder = existingBidderId
    ? { id: existingBidderId }
    : await apiRequest<{ id: string }>('/bidders', {
        method: 'POST',
        body: {
          name: bidderName,
          email: `${bidderName.toLowerCase().replace(/[^a-z0-9]+/g, '.')}@example.com`,
          phone: 'N/A',
          registrationNumber: `REG-${Date.now()}`,
          tenderId
        }
      })

  const filePayloads = await Promise.all(files.map(async file => {
    const [base64Data, extracted] = await Promise.all([toBase64(file), extractDocumentContent(file)])
    return {
      fileName: file.name,
      fileType: file.type || 'application/octet-stream',
      data: base64Data,
      textContent: extracted.extractedText,
      extractedText: extracted.extractedText,
      ocrConfidence: extracted.ocrConfidence
    }
  }))

  await apiRequest(`/bidders/${bidder.id}/documents`, {
    method: 'POST',
    body: {
      tenderId,
      documents: filePayloads
    }
  })

  return {
    bidderId: bidder.id,
    extractedDocuments: filePayloads.map(payload => ({
      filename: payload.fileName,
      extracted_text: payload.extractedText,
      file_type: payload.fileType,
      ocr_confidence: payload.ocrConfidence,
      page_count: 1
    }))
  }
}

export async function runBackendEvaluationPipeline(
  tenderId: string,
  criteria: Criterion[],
  bidders: BidderSubmission[],
  onProgress?: (status: Partial<PipelineStatus>) => void
): Promise<BidderEvaluation[]> {
  onProgress?.({
    current_agent: 3,
    agent_name: getAgentName(3),
    status: 'running',
    progress: 35,
    message: 'Starting orchestration for multi-agent evaluation...'
  })

  const payload = {
    tenderId,
    criteria,
    bidders: bidders.map(bidder => ({
      bidder_id: bidder.bidder_id,
      bidder_name: bidder.bidder_name,
      extracted_documents: bidder.extracted_documents || []
    }))
  }

  const startResponse = await apiRequest<PipelineStartResponse>('/evaluations/pipeline/start', {
    method: 'POST',
    body: payload
  })

  if (startResponse.status === 'completed' && Array.isArray(startResponse.results)) {
    onProgress?.({
      current_agent: 8,
      agent_name: getAgentName(8),
      status: 'completed',
      progress: 100,
      message: 'Evaluation completed by orchestrated agent pipeline'
    })

    return startResponse.results.map(normalizeEvaluation)
  }

  const pipelineId = startResponse.pipelineId

  if (!pipelineId) {
    throw new Error('Pipeline ID missing from evaluation response')
  }

  for (let attempt = 0; attempt < 20; attempt += 1) {
    await sleep(1500)

    const pipeline = await apiRequest<{ status: string; currentAgent?: number }>(`/evaluations/pipeline/${pipelineId}`)
    const currentAgent = typeof pipeline.currentAgent === 'number' ? pipeline.currentAgent : 3
    const progress = Math.min(95, Math.max(20, Math.round((currentAgent / 8) * 100)))

    onProgress?.({
      current_agent: currentAgent,
      agent_name: getAgentName(currentAgent),
      status: 'running',
      progress,
      message: `Running ${getAgentName(currentAgent) || 'evaluation stage'}...`
    })

    if (pipeline.status === 'completed') {
      const results = await apiRequest<RawBidderEvaluation[]>(`/evaluations/results/${tenderId}`)

      onProgress?.({
        current_agent: 8,
        agent_name: getAgentName(8),
        status: 'completed',
        progress: 100,
        message: 'Evaluation completed successfully'
      })

      return (results || []).map(normalizeEvaluation)
    }
  }

  throw new Error('Pipeline did not complete in expected time')
}
