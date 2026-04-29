import type { 
  Criterion, 
  ExtractedDocument, 
  Evidence, 
  CriterionVerdict, 
  BidderEvaluation,
  VerdictStatus,
  AgentLog 
} from './types'

export async function tenderParserAgent(fileContent: string): Promise<Criterion[]> {
  const prompt = spark.llmPrompt`You are a government procurement analyst. Extract all eligibility criteria from this tender document. Return a JSON array where each item has: id, criterion_text, type (financial|technical|compliance|document), mandatory (true|false), threshold (numeric value or null), unit (string or null), notes. Distinguish mandatory from optional using language cues like 'shall', 'must', 'should', 'desirable'.

Tender Document:
${fileContent}

Return ONLY the JSON array, no other text.`

  const result = await spark.llm(prompt, 'gpt-4o', true)
  const parsed = JSON.parse(result)
  
  if (parsed.criteria && Array.isArray(parsed.criteria)) {
    return parsed.criteria
  }
  
  return Array.isArray(parsed) ? parsed : []
}

export async function ocrAgent(file: File): Promise<ExtractedDocument> {
  const fileType = file.type
  let extractedText = ''
  let ocrConfidence = 1.0
  
  if (fileType === 'application/pdf') {
    extractedText = await extractTextFromPDF(file)
    ocrConfidence = 0.95
  } else if (fileType.startsWith('image/')) {
    const result = await performOCR(file)
    extractedText = result.text
    ocrConfidence = result.confidence
  } else if (fileType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    extractedText = await extractTextFromDocx(file)
    ocrConfidence = 1.0
  } else {
    extractedText = await file.text()
    ocrConfidence = 1.0
  }
  
  return {
    filename: file.name,
    extracted_text: extractedText,
    file_type: fileType,
    ocr_confidence: ocrConfidence,
    page_count: 1
  }
}

async function extractTextFromPDF(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer()
  const text = new TextDecoder().decode(arrayBuffer)
  
  const textMatches = text.match(/BT\s*(.*?)\s*ET/gs)
  if (textMatches) {
    return textMatches.map(match => {
      const content = match.replace(/BT\s*|\s*ET/g, '')
      return content.replace(/Tj|TJ|Td|TD|Tm|T\*/g, ' ').trim()
    }).join('\n')
  }
  
  return text.slice(0, 5000)
}

async function performOCR(file: File): Promise<{ text: string; confidence: number }> {
  const prompt = spark.llmPrompt`You are an OCR system. This image contains a document. Extract all text from it exactly as it appears. If the image quality is poor, note any uncertain text with [?]. Return the extracted text.`
  
  const text = await spark.llm(prompt, 'gpt-4o', false)
  
  const uncertaintyCount = (text.match(/\[\?\]/g) || []).length
  const totalWords = text.split(/\s+/).length
  const confidence = Math.max(0.5, 1 - (uncertaintyCount / totalWords))
  
  return { text, confidence }
}

async function extractTextFromDocx(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer()
  const text = new TextDecoder().decode(arrayBuffer)
  return text.slice(0, 5000)
}

export async function criteriaMatcherAgent(
  criteria: Criterion[], 
  documents: ExtractedDocument[]
): Promise<Evidence[]> {
  const documentsText = documents.map(doc => 
    `Document: ${doc.filename}\nContent: ${doc.extracted_text.slice(0, 2000)}\n`
  ).join('\n---\n')
  
  const prompt = spark.llmPrompt`You are evaluating a government tender bid. Here are the eligibility criteria:

${JSON.stringify(criteria, null, 2)}

Here are the bidder's documents:

${documentsText}

For each criterion, find the relevant evidence in the documents. Return JSON with a single property "evidence" that contains an array of objects. Each object must have: criterion_id, found_value, source_document, source_page, confidence (0-1), notes.

If no evidence found for a criterion, include it with found_value as "NOT_FOUND", confidence 0, and notes explaining why.`

  const result = await spark.llm(prompt, 'gpt-4o', true)
  const parsed = JSON.parse(result)
  
  return parsed.evidence || []
}

export function verdictEngine(
  criteria: Criterion[],
  evidence: Evidence[]
): CriterionVerdict[] {
  const verdicts: CriterionVerdict[] = []
  
  for (const criterion of criteria) {
    const ev = evidence.find(e => e.criterion_id === criterion.id)
    
    if (!ev || ev.found_value === 'NOT_FOUND') {
      verdicts.push({
        criterion_id: criterion.id,
        verdict: criterion.mandatory ? 'NEEDS_REVIEW' : 'ELIGIBLE',
        reason: 'No evidence found in submitted documents',
        evidence_ref: ev || null,
        confidence: 0
      })
      continue
    }
    
    if (ev.confidence < 0.7) {
      verdicts.push({
        criterion_id: criterion.id,
        verdict: 'NEEDS_REVIEW',
        reason: `Low confidence (${(ev.confidence * 100).toFixed(0)}%) in extracted value`,
        evidence_ref: ev,
        confidence: ev.confidence
      })
      continue
    }
    
    if (criterion.threshold !== null) {
      const numericValue = parseFloat(ev.found_value.replace(/[^\d.-]/g, ''))
      
      if (isNaN(numericValue)) {
        verdicts.push({
          criterion_id: criterion.id,
          verdict: 'NEEDS_REVIEW',
          reason: 'Could not parse numeric value from evidence',
          evidence_ref: ev,
          confidence: ev.confidence
        })
        continue
      }
      
      const meetsThreshold = numericValue >= criterion.threshold
      
      verdicts.push({
        criterion_id: criterion.id,
        verdict: meetsThreshold ? 'ELIGIBLE' : (criterion.mandatory ? 'NOT_ELIGIBLE' : 'ELIGIBLE'),
        reason: meetsThreshold 
          ? `Value ${numericValue} meets threshold of ${criterion.threshold}` 
          : `Value ${numericValue} below threshold of ${criterion.threshold}`,
        evidence_ref: ev,
        confidence: ev.confidence
      })
    } else {
      verdicts.push({
        criterion_id: criterion.id,
        verdict: 'ELIGIBLE',
        reason: 'Evidence found and verified',
        evidence_ref: ev,
        confidence: ev.confidence
      })
    }
  }
  
  return verdicts
}

export function calculateOverallVerdict(verdicts: CriterionVerdict[], criteria: Criterion[]): VerdictStatus {
  const mandatoryVerdicts = verdicts.filter(v => {
    const criterion = criteria.find(c => c.id === v.criterion_id)
    return criterion?.mandatory
  })
  
  if (mandatoryVerdicts.some(v => v.verdict === 'NOT_ELIGIBLE')) {
    return 'NOT_ELIGIBLE'
  }
  
  if (mandatoryVerdicts.some(v => v.verdict === 'NEEDS_REVIEW')) {
    return 'NEEDS_REVIEW'
  }
  
  return 'ELIGIBLE'
}

export async function runEvaluationPipeline(
  tenderId: string,
  criteria: Criterion[],
  bidders: Array<{ bidder_id: string; bidder_name: string; documents: ExtractedDocument[] }>,
  onProgress: (agent: number, message: string) => void
): Promise<BidderEvaluation[]> {
  const evaluations: BidderEvaluation[] = []
  
  for (let i = 0; i < bidders.length; i++) {
    const bidder = bidders[i]
    
    onProgress(3, `Matching criteria for ${bidder.bidder_name} (${i + 1}/${bidders.length})`)
    
    const evidence = await criteriaMatcherAgent(criteria, bidder.documents)
    
    onProgress(4, `Evaluating ${bidder.bidder_name} (${i + 1}/${bidders.length})`)
    
    const criterionVerdicts = verdictEngine(criteria, evidence)
    const overallVerdict = calculateOverallVerdict(criterionVerdicts, criteria)
    
    evaluations.push({
      bidder_id: bidder.bidder_id,
      bidder_name: bidder.bidder_name,
      overall_verdict: overallVerdict,
      criterion_verdicts: criterionVerdicts
    })
  }
  
  onProgress(5, 'Generating report...')
  
  return evaluations
}

export function createAgentLog(
  agentId: string,
  input: any,
  output: any,
  modelVersion: string = 'gpt-4o',
  confidence?: number
): AgentLog {
  return {
    timestamp: new Date().toISOString(),
    agent_id: agentId,
    input_hash: hashInput(input),
    output,
    model_version: modelVersion,
    confidence
  }
}

function hashInput(input: any): string {
  const str = JSON.stringify(input)
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash = hash & hash
  }
  return hash.toString(16)
}
