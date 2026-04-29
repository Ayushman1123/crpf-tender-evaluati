import { v4 as uuidv4 } from 'uuid';
import { Request, Response } from 'express';
import { blobServiceClient, bidderContainer, documentContainer } from '../config/azure.js';
import { Bidder, BidderDocument } from '../shared/types.js';

type UploadDocumentPayload = {
  fileName: string;
  fileType: string;
  documentType?: string;
  data: string;
  textContent?: string;
  extractedText?: string;
  ocrConfidence?: number;
};

const isLocalDevelopment = !bidderContainer || !documentContainer || !blobServiceClient;
const localBidders = new Map<string, Bidder>();
const localBidderDocuments = new Map<string, BidderDocument[]>();

class BidderController {
  async registerBidder(req: Request, res: Response) {
    try {
      const { name, email, phone, registrationNumber, tenderId } = req.body;
      const bidderId = uuidv4();

      const bidder: Bidder = {
        id: bidderId,
        tenderId,
        name,
        email,
        phone,
        registrationNumber,
        documents: []
      };

      if (isLocalDevelopment) {
        localBidders.set(bidderId, bidder);

        return res.status(201).json({
          success: true,
          data: bidder,
          timestamp: new Date()
        });
      }

      await bidderContainer!.items.create(bidder);

      res.status(201).json({
        success: true,
        data: bidder,
        timestamp: new Date()
      });
    } catch (error) {
      console.error('Error registering bidder:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to register bidder',
        timestamp: new Date()
      });
    }
  }

  async getBidderById(req: Request, res: Response) {
    try {
      const { bidderId } = req.params;

      if (isLocalDevelopment) {
        const bidder = localBidders.get(bidderId);

        if (!bidder) {
          throw new Error('Bidder not found');
        }

        return res.json({
          success: true,
          data: bidder,
          timestamp: new Date()
        });
      }

      const { resource } = await bidderContainer!.item(bidderId, bidderId).read();

      res.json({
        success: true,
        data: resource,
        timestamp: new Date()
      });
    } catch (error) {
      console.error('Error fetching bidder:', error);
      res.status(404).json({
        success: false,
        error: 'Bidder not found',
        timestamp: new Date()
      });
    }
  }

  async getBiddersByTenderId(req: Request, res: Response) {
    try {
      const { tenderId } = req.params;

      if (isLocalDevelopment) {
        const resources = Array.from(localBidders.values()).filter(bidder => bidder.tenderId === tenderId);

        return res.json({
          success: true,
          data: resources,
          timestamp: new Date()
        });
      }

      const { resources } = await bidderContainer!.items
        .query(`SELECT * FROM bidders WHERE bidders.tenderId = '${tenderId}'`)
        .fetchAll();

      res.json({
        success: true,
        data: resources,
        timestamp: new Date()
      });
    } catch (error) {
      console.error('Error fetching bidders:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch bidders',
        timestamp: new Date()
      });
    }
  }

  async uploadDocuments(req: Request, res: Response) {
    try {
      const { bidderId } = req.params;
      const { tenderId, documents } = req.body as { tenderId: string; documents: UploadDocumentPayload[] };

      const uploadedDocs: BidderDocument[] = [];

      if (isLocalDevelopment) {
        const bidder = localBidders.get(bidderId);

        if (!bidder) {
          return res.status(404).json({
            success: false,
            error: 'Bidder not found',
            timestamp: new Date()
          });
        }

        for (const doc of documents) {
          const documentId = uuidv4();
          const bidderDocument: BidderDocument = {
            id: documentId,
            bidderId,
            tenderId,
            fileName: doc.fileName,
            fileUrl: `local://bidders/${tenderId}/${bidderId}/${documentId}/${doc.fileName}`,
            fileType: doc.fileType,
            uploadedAt: new Date(),
            ocrProcessed: Boolean(doc.extractedText || doc.textContent),
            documentType: doc.documentType,
            extractedText: doc.extractedText || doc.textContent,
            ocrConfidence: doc.ocrConfidence
          };

          uploadedDocs.push(bidderDocument);
        }

        localBidderDocuments.set(bidderId, [
          ...(localBidderDocuments.get(bidderId) || []),
          ...uploadedDocs
        ]);

        bidder.documents = [
          ...bidder.documents,
          ...uploadedDocs.map(document => document.id)
        ];

        return res.status(201).json({
          success: true,
          data: uploadedDocs,
          timestamp: new Date()
        });
      }

      for (const doc of documents) {
        const documentId = uuidv4();
        const containerClient = blobServiceClient!.getContainerClient('bidder-documents');
        const blockBlobClient = containerClient.getBlockBlobClient(
          `${tenderId}/${bidderId}/${documentId}`
        );

        const buffer = Buffer.from(doc.data, 'base64');
        await blockBlobClient.upload(buffer, buffer.length);

        const bidderDocument: BidderDocument = {
          id: documentId,
          bidderId,
          tenderId,
          fileName: doc.fileName,
          fileUrl: blockBlobClient.url,
          fileType: doc.fileType,
          uploadedAt: new Date(),
          ocrProcessed: false,
          documentType: doc.documentType
        };

        await documentContainer!.items.create(bidderDocument);
        uploadedDocs.push(bidderDocument);
      }

      res.status(201).json({
        success: true,
        data: uploadedDocs,
        timestamp: new Date()
      });
    } catch (error) {
      console.error('Error uploading documents:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to upload documents',
        timestamp: new Date()
      });
    }
  }
}

export default new BidderController();
