import { v4 as uuidv4 } from 'uuid';
import { Request, Response } from 'express';
import { blobServiceClient, tenderContainer, criteriaContainer } from '../config/azure.js';
import { Tender, EvaluationCriteria } from '../shared/types.js';

type CreateTenderFile = {
  data: string;
  fileName?: string;
  fileType?: string;
  textContent?: string;
};

type LocalTender = Tender & {
  documentText?: string;
  fileName?: string;
  fileType?: string;
};

const isLocalDevelopment = !tenderContainer || !criteriaContainer || !blobServiceClient;
const localTenders = new Map<string, LocalTender>();
const localCriteria = new Map<string, EvaluationCriteria[]>();

function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

function inferCriteriaType(line: string): EvaluationCriteria['type'] {
  if (/(minimum|at least|turnover|experience|years?|months?|days?|amount|value|score|rs\.?|inr)/i.test(line)) {
    return 'numeric';
  }

  if (/(certificate|registration|license|compliance|document|annexure|affidavit|declaration|gst|pan)/i.test(line)) {
    return 'document';
  }

  if (/(yes|no|true|false|complied|compliance)/i.test(line)) {
    return 'boolean';
  }

  return 'text';
}

function extractThreshold(line: string): { threshold?: number; unit?: string } {
  const thresholdMatch = line.match(/(at least|minimum|not less than)\s+(\d+(?:\.\d+)?)/i)
    || line.match(/(\d+(?:\.\d+)?)\s*(years?|months?|days?|crore|lakhs?|rs\.?|inr)/i);

  if (!thresholdMatch) {
    return {};
  }

  const numericToken = thresholdMatch.find(token => /\d/.test(token));
  const unitToken = thresholdMatch.find(token => /years?|months?|days?|crore|lakhs?|rs\.?|inr/i.test(token));

  return {
    threshold: numericToken ? parseFloat(numericToken) : undefined,
    unit: unitToken?.toLowerCase()
  };
}

function buildCriteriaFromText(tenderId: string, documentText: string): EvaluationCriteria[] {
  const candidateLines = documentText
    .split(/\r?\n/)
    .map(line => normalizeWhitespace(line))
    .filter(line => line.length > 24)
    .filter(line => /(shall|must|required|minimum|at least|experience|certificate|license|registration|turnover|gst|pan|emd|compliance)/i.test(line));

  const uniqueLines = Array.from(new Set(candidateLines)).slice(0, 12);
  const sourceLines = uniqueLines.length > 0
    ? uniqueLines
    : [
        'Bidder must submit a valid company registration certificate.',
        'Bidder should have at least 5 years of relevant experience.',
        'Bidder must provide GST and PAN registration details.'
      ];

  return sourceLines.map((line, index) => {
    const { threshold, unit } = extractThreshold(line);

    return {
      id: uuidv4(),
      tenderId,
      name: `Criterion ${index + 1}`,
      description: line,
      type: inferCriteriaType(line),
      mandatory: /(shall|must|required|mandatory)/i.test(line),
      threshold,
      unit
    };
  });
}

function sanitizeTender(tender: LocalTender): Tender {
  return {
    id: tender.id,
    name: tender.name,
    description: tender.description,
    fileUrl: tender.fileUrl,
    uploadedBy: tender.uploadedBy,
    uploadedAt: tender.uploadedAt,
    status: tender.status
  };
}

class TenderController {
  async createTender(req: Request, res: Response) {
    try {
      const { name, description, file, uploadedBy } = req.body as {
        name: string;
        description?: string;
        file: CreateTenderFile;
        uploadedBy?: string;
      };
      const tenderId = uuidv4();

      if (!file?.data) {
        return res.status(400).json({
          success: false,
          error: 'Tender file is required',
          timestamp: new Date()
        });
      }

      if (isLocalDevelopment) {
        const buffer = Buffer.from(file.data, 'base64');
        const tender: LocalTender = {
          id: tenderId,
          name,
          description,
          fileUrl: `local://tenders/${tenderId}/${file.fileName || 'document'}`,
          uploadedBy,
          uploadedAt: new Date(),
          status: 'pending',
          documentText: file.textContent || buffer.toString('utf-8'),
          fileName: file.fileName,
          fileType: file.fileType
        };

        localTenders.set(tenderId, tender);

        return res.status(201).json({
          success: true,
          data: sanitizeTender(tender),
          timestamp: new Date()
        });
      }

      // Upload file to Azure Blob Storage
      const containerClient = blobServiceClient!.getContainerClient('tender-documents');
      const blockBlobClient = containerClient.getBlockBlobClient(`${tenderId}/document`);

      const buffer = Buffer.from(file.data, 'base64');
      await blockBlobClient.upload(buffer, buffer.length);

      // Store metadata in Cosmos DB
      const tender: Tender = {
        id: tenderId,
        name,
        description,
        fileUrl: blockBlobClient.url,
        uploadedBy,
        uploadedAt: new Date(),
        status: 'pending'
      };

      await tenderContainer!.items.create(tender);

      res.status(201).json({
        success: true,
        data: tender,
        timestamp: new Date()
      });
    } catch (error) {
      console.error('Error creating tender:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to create tender',
        timestamp: new Date()
      });
    }
  }

  async getTenders(req: Request, res: Response) {
    try {
      if (isLocalDevelopment) {
        const resources = Array.from(localTenders.values())
          .sort((left, right) => right.uploadedAt.getTime() - left.uploadedAt.getTime())
          .map(sanitizeTender);

        return res.json({
          success: true,
          data: resources,
          timestamp: new Date()
        });
      }

      const { resources } = await tenderContainer!.items.query('SELECT * FROM tenders ORDER BY tenders.uploadedAt DESC').fetchAll();

      res.json({
        success: true,
        data: resources,
        timestamp: new Date()
      });
    } catch (error) {
      console.error('Error fetching tenders:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch tenders',
        timestamp: new Date()
      });
    }
  }

  async getTenderById(req: Request, res: Response) {
    try {
      const { tenderId } = req.params;

      if (isLocalDevelopment) {
        const tender = localTenders.get(tenderId);

        if (!tender) {
          throw new Error('Tender not found');
        }

        return res.json({
          success: true,
          data: sanitizeTender(tender),
          timestamp: new Date()
        });
      }

      const { resource } = await tenderContainer!.item(tenderId, tenderId).read();

      res.json({
        success: true,
        data: resource,
        timestamp: new Date()
      });
    } catch (error) {
      console.error('Error fetching tender:', error);
      res.status(404).json({
        success: false,
        error: 'Tender not found',
        timestamp: new Date()
      });
    }
  }

  async extractCriteria(req: Request, res: Response) {
    try {
      const { tenderId } = req.params;

      if (isLocalDevelopment) {
        const tender = localTenders.get(tenderId);

        if (!tender) {
          return res.status(404).json({
            success: false,
            error: 'Tender not found',
            timestamp: new Date()
          });
        }

        const criteria = buildCriteriaFromText(tenderId, tender.documentText || '');
        localCriteria.set(tenderId, criteria);
        tender.status = 'criteria_extracted';

        return res.json({
          success: true,
          data: criteria,
          timestamp: new Date()
        });
      }

      // TODO: Call Agent 1 (Tender Parser) to extract criteria from document
      // For now, return mock criteria

      const criteria: EvaluationCriteria[] = [
        {
          id: uuidv4(),
          tenderId,
          name: 'Company Registration',
          description: 'Valid company registration certificate',
          type: 'document',
          mandatory: true
        },
        {
          id: uuidv4(),
          tenderId,
          name: 'Minimum Experience',
          description: 'At least 5 years of experience',
          type: 'numeric',
          mandatory: true,
          threshold: 5,
          unit: 'years'
        },
        {
          id: uuidv4(),
          tenderId,
          name: 'Financial Stability',
          description: 'Positive cash flow for last 3 years',
          type: 'boolean',
          mandatory: true
        }
      ];

      // Store criteria in Cosmos DB
      for (const criterion of criteria) {
        await criteriaContainer!.items.create(criterion);
      }

      res.json({
        success: true,
        data: criteria,
        timestamp: new Date()
      });
    } catch (error) {
      console.error('Error extracting criteria:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to extract criteria',
        timestamp: new Date()
      });
    }
  }

  async updateCriteria(req: Request, res: Response) {
    try {
      const { tenderId, criteriaId } = req.params;
      const updates = req.body;

      if (isLocalDevelopment) {
        const criteria = localCriteria.get(tenderId) || [];
        const criterionIndex = criteria.findIndex(criterion => criterion.id === criteriaId);

        if (criterionIndex === -1) {
          return res.status(404).json({
            success: false,
            error: 'Criterion not found',
            timestamp: new Date()
          });
        }

        const updated = {
          ...criteria[criterionIndex],
          ...updates,
          updatedAt: new Date()
        };

        criteria[criterionIndex] = updated;
        localCriteria.set(tenderId, criteria);

        return res.json({
          success: true,
          data: updated,
          timestamp: new Date()
        });
      }

      const { resource } = await criteriaContainer!.item(criteriaId, criteriaId).read();
      const updated = { ...resource, ...updates, updatedAt: new Date() };

      await criteriaContainer!.item(criteriaId, criteriaId).replace(updated);

      res.json({
        success: true,
        data: updated,
        timestamp: new Date()
      });
    } catch (error) {
      console.error('Error updating criteria:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to update criteria',
        timestamp: new Date()
      });
    }
  }
}

export default new TenderController();
