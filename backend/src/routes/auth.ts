import { Router, Request, Response } from 'express';
import { authenticateUser, verifyToken, loadStudentProfile } from '../middleware/auth';
import { AuthService } from '../services/authService';
import { studentQueries } from '../database/queries';

const router = Router();

/**
 * GET /api/auth/profile
 * Get current user's profile
 */
router.get('/profile', authenticateUser, async (req: Request, res: Response) => {
  try {
    res.json({
      user: req.user,
      student: req.student
    });
  } catch (error) {
    console.error('Error getting profile:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to get profile'
    });
  }
});

/**
 * PUT /api/auth/profile
 * Update current user's profile
 */
router.put('/profile', authenticateUser, async (req: Request, res: Response) => {
  try {
    const { full_name } = req.body;

    if (!full_name || typeof full_name !== 'string') {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'full_name is required and must be a string'
      });
    }

    if (!req.student) {
      return res.status(404).json({
        error: 'Profile Not Found',
        message: 'Student profile not found'
      });
    }

    const updatedStudent = await studentQueries.update(req.student.id, {
      full_name: full_name.trim()
    });

    res.json({
      message: 'Profile updated successfully',
      student: updatedStudent
    });
  } catch (error) {
    console.error('Error updating profile:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to update profile'
    });
  }
});

/**
 * POST /api/auth/validate-token
 * Validate and refresh token if needed
 */
router.post('/validate-token', async (req: Request, res: Response) => {
  try {
    const { access_token, refresh_token } = req.body;

    if (!access_token) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'access_token is required'
      });
    }

    // Try to validate the current token
    let session = await AuthService.validateSession(access_token);

    // If validation fails and we have a refresh token, try to refresh
    if (!session && refresh_token) {
      session = await AuthService.refreshSession(refresh_token);
    }

    if (!session) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Invalid or expired token'
      });
    }

    // Check if token will expire soon and recommend refresh
    const willExpireSoon = AuthService.willExpireSoon(session, 10);

    res.json({
      valid: true,
      session,
      should_refresh: willExpireSoon,
      expires_at: new Date(session.expires_at).toISOString()
    });
  } catch (error) {
    console.error('Error validating token:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to validate token'
    });
  }
});

/**
 * POST /api/auth/refresh
 * Refresh access token using refresh token
 */
router.post('/refresh', async (req: Request, res: Response) => {
  try {
    const { refresh_token } = req.body;

    if (!refresh_token) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'refresh_token is required'
      });
    }

    const session = await AuthService.refreshSession(refresh_token);

    if (!session) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Invalid or expired refresh token'
      });
    }

    res.json({
      message: 'Token refreshed successfully',
      session
    });
  } catch (error) {
    console.error('Error refreshing token:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to refresh token'
    });
  }
});

/**
 * POST /api/auth/logout
 * Logout user and revoke session
 */
router.post('/logout', verifyToken, async (req: Request, res: Response) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.substring(7); // Remove 'Bearer ' prefix

    if (token) {
      await AuthService.revokeSession(token);
    }

    res.json({
      message: 'Logged out successfully'
    });
  } catch (error) {
    console.error('Error logging out:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to logout'
    });
  }
});

/**
 * POST /api/auth/create-profile
 * Create student profile for authenticated user (if missing)
 */
router.post('/create-profile', verifyToken, async (req: Request, res: Response) => {
  try {
    const { full_name, role } = req.body;

    if (!full_name || typeof full_name !== 'string') {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'full_name is required and must be a string'
      });
    }

    if (!req.user) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'User not authenticated'
      });
    }

    // Check if profile already exists
    const existingStudent = await studentQueries.findBySupabaseUserId(req.user.supabase_user_id);

    if (existingStudent) {
      return res.status(409).json({
        error: 'Conflict',
        message: 'Profile already exists',
        student: existingStudent
      });
    }

    // Create new student profile
    const student = await studentQueries.create({
      supabase_user_id: req.user.supabase_user_id,
      email: req.user.email,
      full_name: full_name.trim(),
      role: role === 'manager' ? 'manager' : 'student'
    });

    res.status(201).json({
      message: 'Profile created successfully',
      student
    });
  } catch (error) {
    console.error('Error creating profile:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to create profile'
    });
  }
});

/**
 * GET /api/auth/me
 * Get current user session information
 */
router.get('/me', authenticateUser, async (req: Request, res: Response) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.substring(7);

    if (!token) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'No token provided'
      });
    }

    const session = await AuthService.validateSession(token);

    if (!session) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Invalid session'
      });
    }

    res.json({
      session: {
        user: session.user,
        student: session.student,
        expires_at: new Date(session.expires_at).toISOString(),
        is_expired: AuthService.isSessionExpired(session),
        will_expire_soon: AuthService.willExpireSoon(session, 10)
      }
    });
  } catch (error) {
    console.error('Error getting session info:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to get session information'
    });
  }
});

export default router;