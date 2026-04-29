import { Request, Response, NextFunction } from 'express';
import { AppError } from './errorHandler.js';

declare global {
  namespace Express {
    interface Request {
      userId?: string;
      userRole?: string;
    }
  }
}

export const authMiddleware = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization;
    const isLocalDevelopment = process.env.NODE_ENV !== 'production';

    if (!authHeader && isLocalDevelopment) {
      req.userId = (req.headers['x-user-id'] as string) || 'local-dev-user';
      req.userRole = (req.headers['x-user-role'] as string) || 'evaluator';
      return next();
    }
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'Missing or invalid authorization header');
    }

    const token = authHeader.substring(7);

    // TODO: Validate JWT token with Azure AD
    // For now, we'll accept any token and extract claims
    // In production, validate with Azure AD B2C or Entra ID

    const decoded = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
    
    req.userId = decoded.sub || decoded.oid;
    req.userRole = decoded.role || 'evaluator';

    next();
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(401, 'Invalid token');
  }
};

export const roleMiddleware = (allowedRoles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!allowedRoles.includes(req.userRole || '')) {
      throw new AppError(403, 'Insufficient permissions');
    }
    next();
  };
};
