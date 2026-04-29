import { v4 as uuidv4 } from 'uuid';
import { Request, Response } from 'express';
import {
  pipelineContainer,
  evaluationContainer,
  resultsContainer,
  evaluationQueue
} from '../config/services.js';
import {
  getMatchedKeywordsForCriterion,
  runAgent3CriteriaMatcher,
  runAgent4VerdictGenerator,
  runAgent5RiskAnalyzer,
  runAgent6ComplianceReviewer,
  runAgent7FraudSignalDetector,
  runAgent8ReviewRouter,
  summarizeAgentFindings
} from '../agents/index.js';

type CriterionInput = {
  id: string;
  criterion_text?: string;
  name?: string;
  description?: string;
  mandatory?: boolean;
  threshold?: number | null;
  unit?: string | null;
};

type ExtractedDocumentInput = {
  filename: string;
  extracted_text: string;
  file_type?: string;
  ocr_confidence?: number;
};

type BidderInput = {
  bidder_id: string;
  bidder_name: string;
  documents?: ExtractedDocumentInput[];
  extracted_documents?: ExtractedDocumentInput[];
};

type CriterionVerdict = {
  criterion_id: string;
  verdict: 'ELIGIBLE' | 'NOT_ELIGIBLE' | 'NEEDS_REVIEW';
  reason: string;
  confidence: number;
  evidence_ref: {
    criterion_id: string;
    found_value: string;
    source_document: string;
    source_page: number;
    confidence: number;
    notes: string;
  } | null;
};

type BidderEvaluationResult = {
  id: string;
  pipelineId: string;
  tenderId: string;
  bidder_id: string;
  bidder_name: string;
  overall_verdict: 'ELIGIBLE' | 'NOT_ELIGIBLE' | 'NEEDS_REVIEW';
  criterion_verdicts: CriterionVerdict[];
  verdict: 'eligible' | 'not_eligible' | 'needs_review';
  confidence: number;
  agentFindings?: {
    summary: string;
    riskLevel: 'low' | 'medium' | 'high';
    riskScore: number;
    compliancePass: boolean;
    fraudFlagged: boolean;
  };
  createdAt: Date;
};

const isLocalDevelopment = !pipelineContainer || !resultsContainer || !evaluationQueue;
const localPipelines = new Map<string, any>();
const localResultsByTender = new Map<string, BidderEvaluationResult[]>();
const localResultsById = new Map<string, BidderEvaluationResult>();

function getBidderDocuments(bidder: BidderInput): ExtractedDocumentInput[] {
  return bidder.extracted_documents || bidder.documents || [];
}

async function evaluateBidder(
  pipelineId: string,
  tenderId: string,
  bidder: BidderInput,
  criteria: CriterionInput[]
): Promise<BidderEvaluationResult> {
  const documents = getBidderDocuments(bidder);
  const fullText = documents.map(document => document.extracted_text).join('\n\n').slice(0, 9000);
  const criterionMatchResults = await Promise.all(
    criteria.map(async criterion => {
      const match = await runAgent3CriteriaMatcher(criterion, fullText);
      const verdict = await runAgent4VerdictGenerator(criterion, [match]);
      const matchedKeywords = getMatchedKeywordsForCriterion(criterion, documents);

      return {
        match,
        verdict,
        criterionVerdict: {
          criterion_id: criterion.id,
          verdict: verdict.verdict === 'eligible'
            ? 'ELIGIBLE'
            : verdict.verdict === 'not_eligible'
              ? 'NOT_ELIGIBLE'
              : 'NEEDS_REVIEW',
          reason: verdict.justification,
          confidence: verdict.confidence,
          evidence_ref: match.match
            ? {
                criterion_id: criterion.id,
                found_value: match.extractedValue,
                source_document: documents[0]?.filename || 'unknown',
                source_page: 1,
                confidence: match.confidence,
                notes: matchedKeywords.length > 0
                  ? `Matched keywords: ${matchedKeywords.join(', ')}`
                  : match.reasoning
              }
            : null
        } satisfies CriterionVerdict
      };
    })
  );

  const criterionVerdicts = criterionMatchResults.map(item => item.criterionVerdict);
  const eligibilityVerdicts = criterionMatchResults.map(item => item.verdict);
  const risk = runAgent5RiskAnalyzer(criteria, documents);
  const compliance = runAgent6ComplianceReviewer(criteria, documents);
  const fraud = runAgent7FraudSignalDetector(documents);
  const forceReview = runAgent8ReviewRouter(eligibilityVerdicts, risk, compliance, fraud);

  const baseOverallVerdict = criterionVerdicts.some(result => result.verdict === 'NOT_ELIGIBLE')
    ? 'NOT_ELIGIBLE'
    : criterionVerdicts.some(result => result.verdict === 'NEEDS_REVIEW')
      ? 'NEEDS_REVIEW'
      : 'ELIGIBLE';

  const overallVerdict = forceReview && baseOverallVerdict === 'ELIGIBLE'
    ? 'NEEDS_REVIEW'
    : baseOverallVerdict;

  const confidence = criterionVerdicts.length > 0
    ? criterionVerdicts.reduce((sum, result) => sum + result.confidence, 0) / criterionVerdicts.length
    : 0;

  return {
    id: uuidv4(),
    pipelineId,
    tenderId,
    bidder_id: bidder.bidder_id,
    bidder_name: bidder.bidder_name,
    overall_verdict: overallVerdict,
    criterion_verdicts: criterionVerdicts,
    verdict: overallVerdict.toLowerCase() as 'eligible' | 'not_eligible' | 'needs_review',
    confidence,
    agentFindings: {
      summary: summarizeAgentFindings(
        criterionMatchResults.map(item => item.match),
        eligibilityVerdicts,
        risk,
        compliance,
        fraud
      ),
      riskLevel: risk.level,
      riskScore: risk.score,
      compliancePass: compliance.compliant,
      fraudFlagged: fraud.flagged
    },
    createdAt: new Date()
  };
}

class PipelineController {
  async startPipeline(req: Request, res: Response) {
    try {
      const { tenderId, criteria = [], bidders = [] } = req.body as {
        tenderId: string;
        criteria?: CriterionInput[];
        bidders?: BidderInput[];
      };

      if (!tenderId) {
        return res.status(400).json({
          success: false,
          error: 'tenderId is required',
          timestamp: new Date()
        });
      }

      const pipelineId = uuidv4();

      const pipeline = {
        id: pipelineId,
        tenderId,
        status: 'pending',
        currentAgent: 0,
        startedAt: new Date(),
        results: []
      };

      if (isLocalDevelopment) {
        const computedResults = await Promise.all(
          bidders.map(bidder => evaluateBidder(pipelineId, tenderId, bidder, criteria))
        );
        const completedPipeline = {
          ...pipeline,
          status: 'completed',
          currentAgent: 8,
          completedAt: new Date(),
          results: computedResults.map(result => result.id)
        };

        localPipelines.set(pipelineId, completedPipeline);
        localResultsByTender.set(tenderId, computedResults);

        for (const result of computedResults) {
          localResultsById.set(result.id, result);
        }

        return res.status(201).json({
          success: true,
          data: {
            pipelineId,
            status: 'completed',
            results: computedResults
          },
          timestamp: new Date()
        });
      }

      await pipelineContainer!.items.create(pipeline);

      // Queue the pipeline execution
      await evaluationQueue!.add('evaluate', { pipelineId, tenderId }, {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: true
      });

      res.status(201).json({
        success: true,
        data: { pipelineId, status: 'queued' },
        timestamp: new Date()
      });
    } catch (error) {
      console.error('Error starting pipeline:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to start evaluation pipeline',
        timestamp: new Date()
      });
    }
  }

  async getPipelineStatus(req: Request, res: Response) {
    try {
      const { pipelineId } = req.params;

      if (isLocalDevelopment) {
        const pipeline = localPipelines.get(pipelineId);

        if (!pipeline) {
          throw new Error('Pipeline not found');
        }

        return res.json({
          success: true,
          data: pipeline,
          timestamp: new Date()
        });
      }

      const { resource } = await pipelineContainer!.item(pipelineId, pipelineId).read();

      res.json({
        success: true,
        data: resource,
        timestamp: new Date()
      });
    } catch (error) {
      console.error('Error fetching pipeline:', error);
      res.status(404).json({
        success: false,
        error: 'Pipeline not found',
        timestamp: new Date()
      });
    }
  }

  async getResults(req: Request, res: Response) {
    try {
      const { tenderId } = req.params;

      if (isLocalDevelopment) {
        return res.json({
          success: true,
          data: localResultsByTender.get(tenderId) || [],
          timestamp: new Date()
        });
      }

      const { resources } = await resultsContainer!.items
        .query(`SELECT * FROM results WHERE results.tenderId = '${tenderId}'`)
        .fetchAll();

      res.json({
        success: true,
        data: resources,
        timestamp: new Date()
      });
    } catch (error) {
      console.error('Error fetching results:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch results',
        timestamp: new Date()
      });
    }
  }

  async overrideResult(req: Request, res: Response) {
    try {
      const { resultId } = req.params;
      const { verdict, notes } = req.body;

      if (isLocalDevelopment) {
        const resource = localResultsById.get(resultId);

        if (!resource) {
          throw new Error('Result not found');
        }

        const updated = {
          ...resource,
          overall_verdict: verdict,
          verdict: String(verdict).toLowerCase(),
          overriddenFrom: resource.overall_verdict,
          overriddenTo: verdict,
          overrideNotes: notes,
          reviewedBy: req.headers['x-user-id'],
          reviewedAt: new Date()
        };

        localResultsById.set(resultId, updated as BidderEvaluationResult);
        localResultsByTender.set(
          resource.tenderId,
          (localResultsByTender.get(resource.tenderId) || []).map(result =>
            result.id === resultId ? (updated as BidderEvaluationResult) : result
          )
        );

        return res.json({
          success: true,
          data: updated,
          timestamp: new Date()
        });
      }

      const { resource } = await resultsContainer!.item(resultId, resultId).read();

      const updated = {
        ...resource,
        verdict,
        overriddenFrom: resource.verdict,
        overriddenTo: verdict,
        overrideNotes: notes,
        reviewedBy: req.headers['x-user-id'],
        reviewedAt: new Date()
      };

      await resultsContainer!.item(resultId, resultId).replace(updated);

      res.json({
        success: true,
        data: updated,
        timestamp: new Date()
      });
    } catch (error) {
      console.error('Error overriding result:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to override result',
        timestamp: new Date()
      });
    }
  }
}

export default new PipelineController();
