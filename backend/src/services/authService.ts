import { supabase } from '../config/supabase';
import { studentQueries } from '../database/queries';

export interface UserSession {
  user: {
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
  access_token: string;
  refresh_token?: string;
  expires_at: number;
}

export class AuthService {
  /**
   * Validate and refresh a user session
   */
  static async validateSession(accessToken: string): Promise<UserSession | null> {
    try {
      // Verify the access token with Supabase
      const { data: { user }, error } = await supabase.auth.getUser(accessToken);

      if (error || !user) {
        return null;
      }

      // Load student profile
      const student = await studentQueries.findBySupabaseUserId(user.id);

      // Calculate token expiration (Supabase JWTs are typically valid for 1 hour)
      const tokenPayload = JSON.parse(atob(accessToken.split('.')[1]));
      const expiresAt = (tokenPayload.exp || 0) * 1000; // Convert to milliseconds

      return {
        user: {
          id: user.id,
          email: user.email!,
          supabase_user_id: user.id
        },
        student: student || undefined,
        access_token: accessToken,
        expires_at: expiresAt
      };
    } catch (error) {
      console.error('Error validating session:', error);
      return null;
    }
  }

  /**
   * Refresh an access token using a refresh token
   */
  static async refreshSession(refreshToken: string): Promise<UserSession | null> {
    try {
      const { data, error } = await supabase.auth.refreshSession({
        refresh_token: refreshToken
      });

      if (error || !data.session) {
        return null;
      }

      const { session } = data;

      // Load student profile
      const student = await studentQueries.findBySupabaseUserId(session.user.id);

      return {
        user: {
          id: session.user.id,
          email: session.user.email!,
          supabase_user_id: session.user.id
        },
        student: student || undefined,
        access_token: session.access_token,
        refresh_token: session.refresh_token || undefined,
        expires_at: session.expires_at ? new Date(session.expires_at).getTime() : Date.now() + 3600000
      };
    } catch (error) {
      console.error('Error refreshing session:', error);
      return null;
    }
  }

  /**
   * Create a user session after successful authentication
   */
  static async createSession(accessToken: string, refreshToken?: string): Promise<UserSession | null> {
    try {
      const { data: { user }, error } = await supabase.auth.getUser(accessToken);

      if (error || !user) {
        throw new Error('Invalid access token');
      }

      // Load or create student profile
      let student = await studentQueries.findBySupabaseUserId(user.id);

      if (!student) {
        // Create student profile if it doesn't exist
        student = await studentQueries.create({
          supabase_user_id: user.id,
          email: user.email!,
          full_name: user.user_metadata?.full_name || user.email!.split('@')[0],
          role: 'student'
        });
      }

      // Calculate token expiration
      const tokenPayload = JSON.parse(atob(accessToken.split('.')[1]));
      const expiresAt = tokenPayload.exp * 1000;

      return {
        user: {
          id: user.id,
          email: user.email!,
          supabase_user_id: user.id
        },
        student,
        access_token: accessToken,
        refresh_token: refreshToken,
        expires_at: expiresAt
      };
    } catch (error) {
      console.error('Error creating session:', error);
      return null;
    }
  }

  /**
   * Revoke a user session (logout)
   */
  static async revokeSession(accessToken: string): Promise<boolean> {
    try {
      // Set the session context for the operation
      await supabase.auth.getUser(accessToken);

      // Sign out the user
      const { error } = await supabase.auth.signOut();

      if (error) {
        console.error('Error revoking session:', error);
        return false;
      }

      return true;
    } catch (error) {
      console.error('Error revoking session:', error);
      return false;
    }
  }

  /**
   * Check if a session is expired
   */
  static isSessionExpired(session: UserSession): boolean {
    return Date.now() >= session.expires_at;
  }

  /**
   * Check if a session will expire within a given time (in minutes)
   */
  static willExpireSoon(session: UserSession, minutesFromNow: number = 10): boolean {
    const expirationThreshold = Date.now() + (minutesFromNow * 60 * 1000);
    return session.expires_at <= expirationThreshold;
  }

  /**
   * Get user by ID (admin operation)
   */
  static async getUserById(userId: string): Promise<any> {
    try {
      const { data: { user }, error } = await supabase.auth.admin.getUserById(userId);

      if (error) {
        throw error;
      }

      return user;
    } catch (error) {
      console.error('Error getting user by ID:', error);
      throw error;
    }
  }

  /**
   * Update user metadata (admin operation)
   */
  static async updateUserMetadata(userId: string, metadata: Record<string, any>): Promise<any> {
    try {
      const { data: { user }, error } = await supabase.auth.admin.updateUserById(
        userId,
        { user_metadata: metadata }
      );

      if (error) {
        throw error;
      }

      return user;
    } catch (error) {
      console.error('Error updating user metadata:', error);
      throw error;
    }
  }

  /**
   * Delete user (admin operation)
   */
  static async deleteUser(userId: string): Promise<boolean> {
    try {
      const { error } = await supabase.auth.admin.deleteUser(userId);

      if (error) {
        throw error;
      }

      return true;
    } catch (error) {
      console.error('Error deleting user:', error);
      return false;
    }
  }

  /**
   * List all users (admin operation, paginated)
   */
  static async listUsers(page: number = 1, perPage: number = 50): Promise<any> {
    try {
      const { data, error } = await supabase.auth.admin.listUsers({
        page,
        perPage
      });

      if (error) {
        throw error;
      }

      return data;
    } catch (error) {
      console.error('Error listing users:', error);
      throw error;
    }
  }
}