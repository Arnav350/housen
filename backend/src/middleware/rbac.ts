import { Request, Response, NextFunction } from 'express';

/**
 * Role-Based Access Control (RBAC) middleware
 * Provides fine-grained access control based on user roles and resource ownership
 */

export type Permission =
  | 'read:own:profile'
  | 'update:own:profile'
  | 'read:own:pledges'
  | 'create:own:pledges'
  | 'update:own:pledges'
  | 'delete:own:pledges'
  | 'read:apartments'
  | 'read:floor_plans'
  | 'read:discount_tiers'
  | 'read:referral_codes'
  | 'manage:apartments'
  | 'manage:floor_plans'
  | 'manage:discount_tiers'
  | 'manage:referral_codes'
  | 'read:all:pledges'
  | 'read:analytics'
  | 'manage:users';

/**
 * Role permission mapping
 */
const rolePermissions: Record<'student' | 'manager', Permission[]> = {
  student: [
    'read:own:profile',
    'update:own:profile',
    'read:own:pledges',
    'create:own:pledges',
    'update:own:pledges',
    'delete:own:pledges',
    'read:apartments',
    'read:floor_plans',
    'read:discount_tiers',
    'read:referral_codes'
  ],
  manager: [
    'read:own:profile',
    'update:own:profile',
    'read:own:pledges',
    'create:own:pledges',
    'update:own:pledges',
    'delete:own:pledges',
    'read:apartments',
    'read:floor_plans',
    'read:discount_tiers',
    'read:referral_codes',
    'manage:apartments',
    'manage:floor_plans',
    'manage:discount_tiers',
    'manage:referral_codes',
    'read:all:pledges',
    'read:analytics'
  ]
};

/**
 * Check if a user has a specific permission
 */
export function hasPermission(userRole: 'student' | 'manager', permission: Permission): boolean {
  return rolePermissions[userRole]?.includes(permission) || false;
}

/**
 * Middleware to require specific permissions
 */
export function requirePermission(permission: Permission) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.student) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication required'
      });
    }

    if (!hasPermission(req.student.role, permission)) {
      return res.status(403).json({
        error: 'Forbidden',
        message: `Insufficient permissions. Required: ${permission}`
      });
    }

    next();
  };
}

/**
 * Middleware to require multiple permissions (all must be satisfied)
 */
export function requireAllPermissions(permissions: Permission[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.student) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication required'
      });
    }

    const missingPermissions = permissions.filter(
      permission => !hasPermission(req.student!.role, permission)
    );

    if (missingPermissions.length > 0) {
      return res.status(403).json({
        error: 'Forbidden',
        message: `Insufficient permissions. Missing: ${missingPermissions.join(', ')}`
      });
    }

    next();
  };
}

/**
 * Middleware to require at least one of the specified permissions
 */
export function requireAnyPermission(permissions: Permission[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.student) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication required'
      });
    }

    const hasAnyPermission = permissions.some(
      permission => hasPermission(req.student!.role, permission)
    );

    if (!hasAnyPermission) {
      return res.status(403).json({
        error: 'Forbidden',
        message: `Insufficient permissions. Required one of: ${permissions.join(', ')}`
      });
    }

    next();
  };
}

/**
 * Middleware to check resource ownership
 * For "own" permissions, verify the user owns the resource
 */
export function checkResourceOwnership(
  resourceIdParam: string = 'id',
  ownerIdField: string = 'student_id'
) {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!req.student) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication required'
      });
    }

    // Managers can access all resources
    if (req.student.role === 'manager') {
      return next();
    }

    const resourceId = req.params[resourceIdParam];
    if (!resourceId) {
      return res.status(400).json({
        error: 'Bad Request',
        message: `Missing ${resourceIdParam} parameter`
      });
    }

    // For student users, we'll need to verify ownership at the route level
    // since it requires database queries specific to each resource type
    // This middleware just ensures the user is authenticated
    next();
  };
}

/**
 * Utility function to get all permissions for a role
 */
export function getRolePermissions(role: 'student' | 'manager'): Permission[] {
  return rolePermissions[role] || [];
}

/**
 * Utility function to check if user can access a resource
 */
export function canAccessResource(
  userRole: 'student' | 'manager',
  userId: string,
  resourceOwnerId: string,
  permission: Permission
): boolean {
  // Check if user has the permission
  if (!hasPermission(userRole, permission)) {
    return false;
  }

  // If it's an "own" permission, check ownership
  if (permission.includes(':own:')) {
    return userId === resourceOwnerId || userRole === 'manager';
  }

  // For non-ownership permissions, having the permission is sufficient
  return true;
}

/**
 * Express middleware for common permission patterns
 */
export const permissions = {
  // Profile permissions
  readOwnProfile: requirePermission('read:own:profile'),
  updateOwnProfile: requirePermission('update:own:profile'),

  // Pledge permissions
  readOwnPledges: requirePermission('read:own:pledges'),
  createPledges: requirePermission('create:own:pledges'),
  updateOwnPledges: requirePermission('update:own:pledges'),
  deleteOwnPledges: requirePermission('delete:own:pledges'),
  readAllPledges: requirePermission('read:all:pledges'),

  // Public data permissions
  readApartments: requirePermission('read:apartments'),
  readFloorPlans: requirePermission('read:floor_plans'),
  readDiscountTiers: requirePermission('read:discount_tiers'),
  readReferralCodes: requirePermission('read:referral_codes'),

  // Management permissions
  manageApartments: requirePermission('manage:apartments'),
  manageFloorPlans: requirePermission('manage:floor_plans'),
  manageDiscountTiers: requirePermission('manage:discount_tiers'),
  manageReferralCodes: requirePermission('manage:referral_codes'),
  readAnalytics: requirePermission('read:analytics'),

  // Combined permissions
  manageProperty: requireAllPermissions([
    'manage:apartments',
    'manage:floor_plans',
    'manage:discount_tiers'
  ]),

  readPropertyData: requireAnyPermission([
    'read:apartments',
    'manage:apartments'
  ])
};

/**
 * Debug utility to log user permissions (development only)
 */
export function logUserPermissions(req: Request, res: Response, next: NextFunction) {
  if (process.env.NODE_ENV === 'development' && req.student) {
    const userPermissions = getRolePermissions(req.student.role);
    console.log(`User ${req.student.email} (${req.student.role}) permissions:`, userPermissions);
  }
  next();
}