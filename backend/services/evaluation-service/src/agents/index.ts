import { openai } from '../config/services.js';

export type AgentCriterion = {
  id: string;
  name?: string;
  description?: string;
  criterion_text?: string;
  mandatory?: boolean;
  threshold?: number | null;
};

export type AgentDocument = {
  filename: string;
  extracted_text: string;
  file_type?: string;
  ocr_confidence?: number;
};

export type CriteriaMatchResult = {
  match: boolean;
  extractedValue: string;
  confidence: number;
  reasoning: string;
};

export type EligibilityScore = {
  verdict: 'eligible' | 'not_eligible' | 'needs_review';
  confidence: number;
  justification: string;
};

export type RiskAssessment = {
  level: 'low' | 'medium' | 'high';
  score: number;
  reasons: string[];
};

export type ComplianceAssessment = {
  compliant: boolean;
  gaps: string[];
  confidence: number;
};

export type FraudSignalAssessment = {
  flagged: boolean;
  score: number;
  signals: string[];
};

function getCriterionLabel(criterion: AgentCriterion): string {
  return criterion.criterion_text || criterion.description || criterion.name || criterion.id;
}

function findKeywordHits(label: string, documents: AgentDocument[]): string[] {
  const keywords = label
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(token => token.length > 3)
    .slice(0, 8);

  const hits: string[] = [];
  for (const document of documents) {
    const text = document.extracted_text.toLowerCase();
    for (const keyword of keywords) {
      if (text.includes(keyword)) {
        hits.push(keyword);
      }
    }
  }

  return Array.from(new Set(hits));
}

// Agent 3: Criteria matcher
export async function runAgent3CriteriaMatcher(
  criterion: AgentCriterion,
  extractedText: string
): Promise<CriteriaMatchResult> {
  if (!openai) {
    const label = getCriterionLabel(criterion);
    const keywords = label.toLowerCase().split(/[^a-z0-9]+/).filter(token => token.length > 3);
    const hitCount = keywords.filter(keyword => extractedText.toLowerCase().includes(keyword)).length;
    const confidence = Math.min(0.95, 0.25 + hitCount * 0.15);

    return {
      match: hitCount > 0,
      extractedValue: hitCount > 0 ? `matched_keywords:${hitCount}` : 'no-evidence',
      confidence,
      reasoning: hitCount > 0 ? 'Local matcher found criterion keywords in extracted text' : 'No strong textual evidence found'
    };
  }

  const prompt = `Analyze if this bidder evidence satisfies the criterion and return strict JSON only.
Criterion: ${getCriterionLabel(criterion)}
Mandatory: ${criterion.mandatory !== false}
Threshold: ${criterion.threshold ?? 'N/A'}

Evidence:\n${extractedText.slice(0, 6000)}`;

  const response = await openai.chat.completions.create({
    model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    messages: [{ role: 'user', content: prompt }],
    temperature: 0.1,
    response_format: { type: 'json_object' }
  });

  const parsed = JSON.parse(response.choices[0].message.content || '{}');
  return {
    match: Boolean(parsed.match),
    extractedValue: String(parsed.extractedValue || 'n/a'),
    confidence: Math.max(0, Math.min(1, Number(parsed.confidence ?? 0.5))),
    reasoning: String(parsed.reasoning || 'No reasoning provided')
  };
}

// Agent 4: Eligibility scorer
export async function runAgent4VerdictGenerator(
  criterion: AgentCriterion,
  matchResults: CriteriaMatchResult[]
): Promise<EligibilityScore> {
  const confidence = matchResults.length > 0
    ? matchResults.reduce((sum, item) => sum + item.confidence, 0) / matchResults.length
    : 0;

  const matched = matchResults.some(item => item.match);

  if (!matched && criterion.mandatory !== false) {
    return {
      verdict: 'not_eligible',
      confidence: Math.max(0.2, confidence),
      justification: 'Mandatory criterion has no supporting match in bidder evidence'
    };
  }

  if (!matched) {
    return {
      verdict: 'needs_review',
      confidence: Math.max(0.2, confidence),
      justification: 'Optional criterion does not have clear support and should be reviewed'
    };
  }

  return {
    verdict: confidence >= 0.7 ? 'eligible' : 'needs_review',
    confidence,
    justification: confidence >= 0.7 ? 'Evidence appears sufficient for this criterion' : 'Evidence exists but confidence is below threshold'
  };
}

// Agent 5: Risk analyzer
export function runAgent5RiskAnalyzer(criteria: AgentCriterion[], documents: AgentDocument[]): RiskAssessment {
  const documentCoverage = criteria.length > 0
    ? Math.min(1, documents.length / criteria.length)
    : 1;
  const lowOcrDocs = documents.filter(doc => (doc.ocr_confidence ?? 1) < 0.6).length;
  const score = Math.max(0, Math.min(1, 1 - documentCoverage * 0.7 + lowOcrDocs * 0.08));

  const reasons: string[] = [];
  if (documentCoverage < 0.7) reasons.push('Low document-to-criterion coverage');
  if (lowOcrDocs > 0) reasons.push('One or more documents have low OCR confidence');

  return {
    level: score >= 0.7 ? 'high' : score >= 0.4 ? 'medium' : 'low',
    score,
    reasons
  };
}

// Agent 6: Compliance reviewer
export function runAgent6ComplianceReviewer(criteria: AgentCriterion[], documents: AgentDocument[]): ComplianceAssessment {
  const text = documents.map(doc => doc.extracted_text.toLowerCase()).join('\n');
  const gaps: string[] = [];

  for (const criterion of criteria) {
    const label = getCriterionLabel(criterion);
    const hits = label
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(token => token.length > 3)
      .some(token => text.includes(token));

    if (!hits && criterion.mandatory !== false) {
      gaps.push(`Missing evidence for mandatory criterion: ${label}`);
    }
  }

  return {
    compliant: gaps.length === 0,
    gaps,
    confidence: gaps.length === 0 ? 0.85 : Math.max(0.25, 0.85 - gaps.length * 0.1)
  };
}

// Agent 7: Fraud signal detector
export function runAgent7FraudSignalDetector(documents: AgentDocument[]): FraudSignalAssessment {
  const duplicateTexts = new Set<string>();
  let duplicateCount = 0;
  const suspiciousSignals: string[] = [];

  for (const document of documents) {
    const trimmed = document.extracted_text.replace(/\s+/g, ' ').trim().slice(0, 500);
    if (duplicateTexts.has(trimmed)) {
      duplicateCount += 1;
    }
    duplicateTexts.add(trimmed);

    if (/lorem ipsum|dummy|sample only|template/i.test(document.extracted_text)) {
      suspiciousSignals.push(`Placeholder-like text detected in ${document.filename}`);
    }
  }

  if (duplicateCount > 0) {
    suspiciousSignals.push(`Detected ${duplicateCount} near-duplicate document payload(s)`);
  }

  const score = Math.max(0, Math.min(1, suspiciousSignals.length * 0.25));

  return {
    flagged: suspiciousSignals.length > 0,
    score,
    signals: suspiciousSignals
  };
}

export function runAgent8ReviewRouter(
  verdicts: EligibilityScore[],
  risk: RiskAssessment,
  compliance: ComplianceAssessment,
  fraud: FraudSignalAssessment,
  confidenceThreshold: number = 0.7
): boolean {
  const lowConfidence = verdicts.some(verdict => verdict.confidence < confidenceThreshold);
  return lowConfidence || !compliance.compliant || fraud.flagged || risk.level === 'high';
}

export function summarizeAgentFindings(
  criterionMatches: CriteriaMatchResult[],
  verdicts: EligibilityScore[],
  risk: RiskAssessment,
  compliance: ComplianceAssessment,
  fraud: FraudSignalAssessment
): string {
  const matchedCount = criterionMatches.filter(match => match.match).length;
  const total = criterionMatches.length;
  const eligibleCount = verdicts.filter(verdict => verdict.verdict === 'eligible').length;

  return [
    `Matched criteria: ${matchedCount}/${total}`,
    `Eligible criterion verdicts: ${eligibleCount}/${verdicts.length}`,
    `Risk: ${risk.level} (${risk.score.toFixed(2)})`,
    `Compliance: ${compliance.compliant ? 'pass' : 'needs-attention'}`,
    `Fraud signals: ${fraud.flagged ? 'present' : 'none'}`
  ].join(' | ');
}

export function getMatchedKeywordsForCriterion(
  criterion: AgentCriterion,
  documents: AgentDocument[]
): string[] {
  return findKeywordHits(getCriterionLabel(criterion), documents);
}
