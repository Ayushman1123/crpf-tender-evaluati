import { v4 as uuidv4 } from 'uuid';
import { Request, Response } from 'express';
import { ocrClient, blobServiceClient, ocrJobContainer, documentContainer } from '../config/azure.js';

const isLocalDevelopment = !ocrClient || !blobServiceClient || !ocrJobContainer || !documentContainer;
const localJobs = new Map<string, any>();

class OCRController {
  async processDocument(req: Request, res: Response) {
    try {
      const { documentId } = req.params;
      const fileUrl = String(req.body.fileUrl || '');

      const jobId = uuidv4();

      if (isLocalDevelopment) {
        const job = {
          id: jobId,
          documentId,
          status: 'completed',
          createdAt: new Date(),
          completedAt: new Date(),
          confidence: 0.8,
          extractedText: 'Local OCR mode: extracted text is not available in mock execution.'
        };

        localJobs.set(jobId, job);

        return res.status(202).json({
          success: true,
          data: { jobId, status: 'completed', localMode: true },
          timestamp: new Date()
        });
      }

      // Create job record
      const job = {
        id: jobId,
        documentId,
        status: 'processing',
        createdAt: new Date(),
        confidence: 0,
        extractedText: null
      };

      await ocrJobContainer!.items.create(job);

      // Process document with Azure Form Recognizer asynchronously
      this.processDocumentAsync(String(documentId), fileUrl, jobId).catch(err => {
        console.error('Async OCR processing error:', err);
      });

      res.status(202).json({
        success: true,
        data: { jobId, status: 'processing' },
        timestamp: new Date()
      });
    } catch (error) {
      console.error('Error processing document:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to process document',
        timestamp: new Date()
      });
    }
  }

  private async processDocumentAsync(documentId: string, fileUrl: string, jobId: string) {
    try {
      // Download document
      const containerClient = blobServiceClient!.getContainerClient('bidder-documents');
      
      // Parse URL to get blob name
      const blobName = new URL(fileUrl).pathname.split('/').pop();
      if (!blobName) throw new Error('Invalid file URL');

      const blockBlobClient = containerClient.getBlockBlobClient(blobName);
      const downloadBlockBlobResponse = await blockBlobClient.download(0);
      const buffer = await this.streamToBuffer(downloadBlockBlobResponse.readableStreamBody);

      // Process with Form Recognizer
      let extractedText = '';
      let confidence = 0.85; // Mock confidence

      const poller = await ocrClient!.beginAnalyzeDocument('prebuilt-document', buffer, {
        onProgress: (state: any) => {
          console.log(`OCR status: ${state.status}`);
        }
      });

      const result = await poller.pollUntilDone();

      // Extract text
      if (result.paragraphs) {
        extractedText = result.paragraphs.map((p: any) => p.content).join('\n');
      }

      // Calculate confidence based on results
      confidence = result.confidence || 0.85;

      // Update document with extracted text
      const { resource: doc } = await documentContainer!.item(documentId, documentId).read();
      const updated = {
        ...doc,
        ocrProcessed: true,
        ocrConfidence: confidence,
        extractedText: extractedText
      };
      
      await documentContainer!.item(documentId, documentId).replace(updated);

      // Update job status
      const jobUpdate = {
        id: jobId,
        documentId,
        status: 'completed',
        createdAt: new Date(),
        completedAt: new Date(),
        confidence,
        extractedText
      };

      await ocrJobContainer!.item(jobId, jobId).replace(jobUpdate);
    } catch (error) {
      console.error('Error in async OCR processing:', error);

      // Update job status to failed
      const jobUpdate = {
        id: jobId,
        documentId,
        status: 'failed',
        error: (error as Error).message
      };

      try {
        await ocrJobContainer!.item(jobId, jobId).replace(jobUpdate);
      } catch (updateError) {
        console.error('Error updating job status:', updateError);
      }
    }
  }

  private async streamToBuffer(readableStream: any): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      readableStream.on('data', (data: Buffer) => {
        chunks.push(data);
      });
      readableStream.on('end', () => {
        resolve(Buffer.concat(chunks));
      });
      readableStream.on('error', reject);
    });
  }

  async getStatus(req: Request, res: Response) {
    try {
      const { jobId } = req.params;

      if (isLocalDevelopment) {
        const resource = localJobs.get(String(jobId));

        if (!resource) {
          return res.status(404).json({
            success: false,
            error: 'Job not found',
            timestamp: new Date()
          });
        }

        return res.json({
          success: true,
          data: resource,
          timestamp: new Date()
        });
      }

      const { resource } = await ocrJobContainer!.item(jobId, jobId).read();

      res.json({
        success: true,
        data: resource,
        timestamp: new Date()
      });
    } catch (error) {
      console.error('Error fetching job status:', error);
      res.status(404).json({
        success: false,
        error: 'Job not found',
        timestamp: new Date()
      });
    }
  }

  async processBatch(req: Request, res: Response) {
    try {
      const { documents } = req.body;

      const jobIds = [];

      if (isLocalDevelopment) {
        for (const doc of documents) {
          const jobId = uuidv4();
          localJobs.set(jobId, {
            id: jobId,
            documentId: doc.id,
            status: 'completed',
            createdAt: new Date(),
            completedAt: new Date(),
            confidence: 0.8,
            extractedText: 'Local OCR mode result'
          });
          jobIds.push(jobId);
        }

        return res.status(202).json({
          success: true,
          data: { jobIds, status: 'completed', localMode: true },
          timestamp: new Date()
        });
      }

      for (const doc of documents) {
        const jobId = uuidv4();
        
        const job = {
          id: jobId,
          documentId: doc.id,
          status: 'queued',
          createdAt: new Date()
        };

        await ocrJobContainer!.items.create(job);
        jobIds.push(jobId);

        // Process asynchronously
        this.processDocumentAsync(doc.id, doc.fileUrl, jobId).catch(err => {
          console.error('Batch processing error:', err);
        });
      }

      res.status(202).json({
        success: true,
        data: { jobIds, status: 'processing' },
        timestamp: new Date()
      });
    } catch (error) {
      console.error('Error processing batch:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to process batch',
        timestamp: new Date()
      });
    }
  }
}

export default new OCRController();
