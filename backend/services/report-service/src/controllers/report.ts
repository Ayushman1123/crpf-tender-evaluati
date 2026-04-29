import { v4 as uuidv4 } from 'uuid';
import { Request, Response } from 'express';
import { reportContainer, resultsContainer } from '../config/azure.js';
import PDFDocument from 'pdfkit';

const isLocalDevelopment = !reportContainer || !resultsContainer;
const localReports = new Map<string, any>();
const localResultsByTender = new Map<string, any[]>();

class ReportController {
  async generateReport(req: Request, res: Response) {
    try {
      const tenderId = String(req.params.tenderId);

      const reportId = uuidv4();

      if (isLocalDevelopment) {
        const results = localResultsByTender.get(tenderId) || [];
        const summary = this.calculateSummary(results);

        const report = {
          id: reportId,
          tenderId,
          generatedAt: new Date(),
          generatedBy: req.headers['x-user-id'],
          summary,
          results,
          status: 'generated'
        };

        localReports.set(reportId, report);

        return res.status(201).json({
          success: true,
          data: report,
          timestamp: new Date()
        });
      }

      // Fetch all evaluation results for this tender
      const { resources: results } = await resultsContainer!.items
        .query(`SELECT * FROM results WHERE results.tenderId = '${tenderId}'`)
        .fetchAll();

      // Calculate summary
      const summary = this.calculateSummary(results);

      // Create report document
      const report = {
        id: reportId,
        tenderId,
        generatedAt: new Date(),
        generatedBy: req.headers['x-user-id'],
        summary,
        results,
        status: 'generated'
      };

      await reportContainer!.items.create(report);

      res.status(201).json({
        success: true,
        data: report,
        timestamp: new Date()
      });
    } catch (error) {
      console.error('Error generating report:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to generate report',
        timestamp: new Date()
      });
    }
  }

  async getReport(req: Request, res: Response) {
    try {
      const reportId = String(req.params.reportId);

      if (isLocalDevelopment) {
        const report = localReports.get(reportId);

        if (!report) {
          return res.status(404).json({
            success: false,
            error: 'Report not found',
            timestamp: new Date()
          });
        }

        return res.json({
          success: true,
          data: report,
          timestamp: new Date()
        });
      }

      const { resource } = await reportContainer!.item(reportId, reportId).read();

      res.json({
        success: true,
        data: resource,
        timestamp: new Date()
      });
    } catch (error) {
      console.error('Error fetching report:', error);
      res.status(404).json({
        success: false,
        error: 'Report not found',
        timestamp: new Date()
      });
    }
  }

  async exportPDF(req: Request, res: Response) {
    try {
      const reportId = String(req.params.reportId);

      if (isLocalDevelopment) {
        const report = localReports.get(reportId);

        if (!report) {
          return res.status(404).json({
            success: false,
            error: 'Report not found',
            timestamp: new Date()
          });
        }

        const pdfBuffer = await this.generatePDF(report);
        res.set('Content-Type', 'application/pdf');
        res.set('Content-Disposition', `attachment; filename="report-${reportId}.pdf"`);
        return res.send(pdfBuffer);
      }

      const { resource: report } = await reportContainer!.item(reportId, reportId).read();

      // Create PDF
      const pdfBuffer = await this.generatePDF(report);

      res.set('Content-Type', 'application/pdf');
      res.set('Content-Disposition', `attachment; filename="report-${reportId}.pdf"`);
      res.send(pdfBuffer);
    } catch (error) {
      console.error('Error exporting PDF:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to export PDF',
        timestamp: new Date()
      });
    }
  }

  private calculateSummary(results: any[]) {
    const eligible = results.filter(r => r.verdict === 'eligible').length;
    const notEligible = results.filter(r => r.verdict === 'not_eligible').length;
    const needsReview = results.filter(r => r.verdict === 'needs_review').length;

    return {
      totalResults: results.length,
      eligible,
      notEligible,
      needsReview,
      eligibilityRate: results.length > 0 ? (eligible / results.length * 100).toFixed(2) : 0
    };
  }

  private async generatePDF(report: any): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument();
      const chunks: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // Header
      doc.fontSize(20).fontBold().text('Tender Evaluation Report', { align: 'center' });
      doc.fontSize(12).font('Helvetica').text(`Report ID: ${report.id}`, { align: 'center' });
      doc.text(`Generated: ${new Date(report.generatedAt).toLocaleString()}`, { align: 'center' });
      doc.moveDown();

      // Summary
      doc.fontSize(14).fontBold().text('Summary');
      doc.fontSize(11).fontNormal()
        .text(`Total Evaluations: ${report.summary.totalResults}`)
        .text(`Eligible: ${report.summary.eligible}`)
        .text(`Not Eligible: ${report.summary.notEligible}`)
        .text(`Needs Review: ${report.summary.needsReview}`);
      doc.moveDown();

      // Results
      doc.fontSize(14).fontBold().text('Detailed Results');
      report.results.forEach((result: any, index: number) => {
        doc.fontSize(11).fontBold().text(`Result ${index + 1}`);
        doc.fontSize(10).fontNormal()
          .text(`Verdict: ${result.verdict}`)
          .text(`Confidence: ${(result.confidence * 100).toFixed(1)}%`)
          .text(`Criterion: ${result.criteriaId}`);
        if (result.notes) {
          doc.text(`Notes: ${result.notes}`);
        }
        doc.moveDown();
      });

      doc.end();
    });
  }
}

export default new ReportController();
