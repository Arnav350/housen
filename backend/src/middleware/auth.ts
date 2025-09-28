import { Request, Response, NextFunction } from 'express';
import { supabase } from '../config/supabase';
import { studentQueries } from '../database/queries';

// Extend Express Request type to include user data
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        supabase_user_id: string;
      };
      student?: {
        id: string;
        supabase_user_id: string;
        email: string;
        full_name: string;
        role: 'student' | 'manager';
        created_at: string;
      };
    }
  }
}

/**
 * Middleware to verify Supabase JWT token and extract user information
 */
export const verifyToken = async (req: Request, res: Response, next: NextFunction) => {
  try {
    // Get token from Authorization header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Missing or invalid authorization header'
      });
    }

    const token = authHeader.substring(7); // Remove 'Bearer ' prefix

    // Verify token with Supabase
    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error || !user) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Invalid or expired token'
      });
    }

    // Add user data to request object
    req.user = {
      id: user.id,
      email: user.email!,
      supabase_user_id: user.id
    };

    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Error verifying authentication'
    });
  }
};

/**
 * Middleware to load student profile data
 * Should be used after verifyToken
 */
export const loadStudentProfile = async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'User not authenticated'
      });
    }

    // Load student profile from database
    const student = await studentQueries.findBySupabaseUserId(req.user.supabase_user_id);

    if (!student) {
      return res.status(404).json({
        error: 'Profile Not Found',
        message: 'Student profile not found. Please complete registration.'
      });
    }

    // Add student data to request object
    req.student = student;

    next();
  } catch (error) {
    console.error('Load student profile error:', error);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Error loading student profile'
    });
  }
};

/**
 * Middleware to require specific roles
 * Should be used after loadStudentProfile
 */
export const requireRole = (roles: ('student' | 'manager')[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.student) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Student profile not loaded'
      });
    }

    if (!roles.includes(req.student.role)) {
      return res.status(403).json({
        error: 'Forbidden',
        message: `Access denied. Required role: ${roles.join(' or ')}`
      });
    }

    next();
  };
};

/**
 * Middleware to require manager role
 * Convenience function for manager-only endpoints
 */
export const requireManager = requireRole(['manager']);

/**
 * Middleware to require student role
 * Convenience function for student-only endpoints
 */
export const requireStudent = requireRole(['student']);

/**
 * Combined middleware for authenticated routes
 * Verifies token and loads student profile
 */
export const authenticateUser = [verifyToken, loadStudentProfile];

/**
 * Combined middleware for manager routes
 * Verifies token, loads profile, and requires manager role
 */
export const authenticateManager = [verifyToken, loadStudentProfile, requireManager];

/**
 * Optional authentication middleware
 * Loads user if token is present, but doesn't require it
 */
export const optionalAuth = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      // No token provided, continue without authentication
      return next();
    }

    const token = authHeader.substring(7);

    // Try to verify token
    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (!error && user) {
      // Token is valid, add user data
      req.user = {
        id: user.id,
        email: user.email!,
        supabase_user_id: user.id
      };

      // Try to load student profile
      try {
        const student = await studentQueries.findBySupabaseUserId(user.id);
        if (student) {
          req.student = student;
        }
      } catch (profileError) {
        // Profile loading failed, but continue without it
        console.warn('Failed to load student profile in optional auth:', profileError);
      }
    }

    next();
  } catch (error) {
    console.error('Optional auth middleware error:', error);
    // Continue without authentication on error
    next();
  }
};

/**
 * Middleware to ensure user owns the resource
 * Checks if the student_id parameter matches the authenticated user
 */
export const requireOwnership = (paramName: string = 'studentId') => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.student) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication required'
      });
    }

    const resourceId = req.params[paramName];

    if (!resourceId) {
      return res.status(400).json({
        error: 'Bad Request',
        message: `Missing ${paramName} parameter`
      });
    }

    // Allow access if user owns the resource or is a manager
    if (req.student.id !== resourceId && req.student.role !== 'manager') {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Access denied. You can only access your own resources.'
      });
    }

    next();
  };
};