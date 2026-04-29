import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import { Request, Response } from 'express';
import { auditContainer } from '../config/azure.js';

const isLocalDevelopment = !auditContainer;
const localAuditLogs = new Map<string, any>();

class AuditController {
  async logEvent(req: Request, res: Response) {
    try {
      const {
        tenderId,
        agentId,
        agentVersion,
        action,
        input,
        output,
        resultId,
        userId,
        modelUsed,
        confidence
      } = req.body;

      const logId = uuidv4();

      // Create hash of input for integrity
      const inputHash = crypto
        .createHash('sha256')
        .update(JSON.stringify(input))
        .digest('hex');

      const auditLog = {
        id: logId,
        tenderId,
        timestamp: new Date(),
        agentId,
        agentVersion,
        action,
        inputHash,
        output,
        resultId,
        userId: userId || req.headers['x-user-id'],
        modelUsed,
        confidence,
        immutable: true
      };

      if (isLocalDevelopment) {
        localAuditLogs.set(logId, auditLog);
      } else {
        await auditContainer!.items.create(auditLog);
      }

      res.status(201).json({
        success: true,
        data: { logId },
        timestamp: new Date()
      });
    } catch (error) {
      console.error('Error logging audit event:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to log audit event',
        timestamp: new Date()
      });
    }
  }

  async getTenderAudit(req: Request, res: Response) {
    try {
      const { tenderId } = req.params;
      const { skip = 0, limit = 100 } = req.query;

      const skipNum = parseInt(skip as string) || 0;
      const limitNum = parseInt(limit as string) || 100;

      if (isLocalDevelopment) {
        const resources = Array.from(localAuditLogs.values())
          .filter(log => log.tenderId === tenderId)
          .sort((left, right) => +new Date(right.timestamp) - +new Date(left.timestamp))
          .slice(skipNum, skipNum + limitNum);

        return res.json({
          success: true,
          data: resources,
          timestamp: new Date()
        });
      }

      const { resources } = await auditContainer!.items
        .query(`
          SELECT * FROM audit 
          WHERE audit.tenderId = '${tenderId}'
          ORDER BY audit.timestamp DESC
          OFFSET ${skipNum} LIMIT ${limitNum}
        `)
        .fetchAll();

      res.json({
        success: true,
        data: resources,
        timestamp: new Date()
      });
    } catch (error) {
      console.error('Error fetching tender audit:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch audit trail',
        timestamp: new Date()
      });
    }
  }

  async getResultAudit(req: Request, res: Response) {
    try {
      const { resultId } = req.params;

      if (isLocalDevelopment) {
        const resources = Array.from(localAuditLogs.values())
          .filter(log => log.resultId === resultId)
          .sort((left, right) => +new Date(right.timestamp) - +new Date(left.timestamp));

        return res.json({
          success: true,
          data: resources,
          timestamp: new Date()
        });
      }

      const { resources } = await auditContainer!.items
        .query(`
          SELECT * FROM audit 
          WHERE audit.resultId = '${resultId}'
          ORDER BY audit.timestamp DESC
        `)
        .fetchAll();

      res.json({
        success: true,
        data: resources,
        timestamp: new Date()
      });
    } catch (error) {
      console.error('Error fetching result audit:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch audit trail',
        timestamp: new Date()
      });
    }
  }

  async getAuditLog(req: Request, res: Response) {
    try {
      const logId = String(req.params.logId);

      if (isLocalDevelopment) {
        const resource = localAuditLogs.get(String(logId));

        if (!resource) {
          return res.status(404).json({
            success: false,
            error: 'Audit log not found',
            timestamp: new Date()
          });
        }

        return res.json({
          success: true,
          data: resource,
          timestamp: new Date()
        });
      }

      const { resource } = await auditContainer!.item(logId, logId).read();

      res.json({
        success: true,
        data: resource,
        timestamp: new Date()
      });
    } catch (error) {
      console.error('Error fetching audit log:', error);
      res.status(404).json({
        success: false,
        error: 'Audit log not found',
        timestamp: new Date()
      });
    }
  }
}

export default new AuditController();
