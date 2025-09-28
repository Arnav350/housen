import { Router, Request, Response } from 'express';
import { authenticateUser, requireRole } from '../middleware/auth';
import { pledgeQueries, floorPlanQueries, referralCodeQueries, discountTierQueries } from '../database/queries';
import { pledgeMonitoring } from '../services/pledgeMonitoring';
import { notificationService } from '../services/notificationService';

const router = Router();

/**
 * GET /api/pledges
 * Get pledges for authenticated user or all pledges for managers
 */
router.get('/', authenticateUser, async (req: Request, res: Response) => {
  try {
    let pledges;

    if (req.student?.role === 'manager') {
      // Managers can see all pledges
      const { floor_plan_id } = req.query;
      if (floor_plan_id) {
        pledges = await pledgeQueries.findByFloorPlanId(floor_plan_id as string);
      } else {
        // Get all pledges (would need a new query function for this)
        pledges = await pledgeQueries.findAll();
      }
    } else {
      // Students can only see their own pledges
      if (!req.student) {
        return res.status(404).json({
          error: 'Profile Not Found',
          message: 'Student profile not found'
        });
      }
      pledges = await pledgeQueries.findByStudentId(req.student.id);
    }

    res.json({
      pledges
    });
  } catch (error) {
    console.error('Error fetching pledges:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to fetch pledges'
    });
  }
});

/**
 * POST /api/pledges
 * Create new pledge for authenticated user
 */
router.post('/', authenticateUser, async (req: Request, res: Response) => {
  try {
    const { floor_plan_id } = req.body;

    if (!floor_plan_id) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'floor_plan_id is required'
      });
    }

    if (!req.student) {
      return res.status(404).json({
        error: 'Profile Not Found',
        message: 'Student profile not found'
      });
    }

    // Check if floor plan exists
    const floorPlan = await floorPlanQueries.findById(floor_plan_id);
    if (!floorPlan) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Floor plan not found'
      });
    }

    // Check if user already has a pledge for this floor plan
    const existingPledges = await pledgeQueries.findByStudentId(req.student.id);
    const existingPledge = existingPledges.find(
      p => p.floor_plan_id === floor_plan_id && p.status === 'active'
    );

    if (existingPledge) {
      return res.status(409).json({
        error: 'Conflict',
        message: 'You already have an active pledge for this floor plan'
      });
    }

    // Create the pledge
    const pledge = await pledgeQueries.create({
      student_id: req.student.id,
      floor_plan_id,
      status: 'active'
    });

    // Monitor pledge creation and handle threshold achievements
    const thresholdAlerts = await pledgeMonitoring.onPledgeCreated({
      student_id: req.student.id,
      floor_plan_id
    });

    // Send notifications for any reached thresholds
    for (const alert of thresholdAlerts) {
      // Notify managers about threshold achievement
      await notificationService.notifyThresholdReached(alert);

      // Notify students about unlocked referral codes
      await notificationService.notifyReferralCodeGenerated(
        floor_plan_id,
        alert.referral_codes_generated,
        alert.discount_percentage
      );
    }

    // Get updated metrics for response
    const updatedMetrics = await pledgeMonitoring.getFloorPlanMetrics(floor_plan_id);

    res.status(201).json({
      message: 'Pledge created successfully',
      pledge,
      metrics: updatedMetrics,
      threshold_alerts: thresholdAlerts
    });
  } catch (error) {
    console.error('Error creating pledge:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to create pledge'
    });
  }
});

/**
 * PUT /api/pledges/:id
 * Update pledge status
 */
router.put('/:id', authenticateUser, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'status is required'
      });
    }

    const validStatuses = ['active', 'cancelled', 'converted'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        error: 'Bad Request',
        message: `Invalid status. Must be one of: ${validStatuses.join(', ')}`
      });
    }

    // Check if pledge exists and user has permission to update it
    const pledges = await pledgeQueries.findByStudentId(req.student?.id || '');
    const pledge = pledges.find(p => p.id === id);

    if (!pledge && req.student?.role !== 'manager') {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Pledge not found or you do not have permission to update it'
      });
    }

    const updatedPledge = await pledgeQueries.updateStatus(id, status);

    res.json({
      message: 'Pledge updated successfully',
      pledge: updatedPledge
    });
  } catch (error) {
    console.error('Error updating pledge:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to update pledge'
    });
  }
});

/**
 * DELETE /api/pledges/:id
 * Delete/cancel pledge
 */
router.delete('/:id', authenticateUser, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    // Check if pledge exists and user has permission to delete it
    const pledges = await pledgeQueries.findByStudentId(req.student?.id || '');
    const pledge = pledges.find(p => p.id === id);

    if (!pledge && req.student?.role !== 'manager') {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Pledge not found or you do not have permission to delete it'
      });
    }

    await pledgeQueries.delete(id);

    res.json({
      message: 'Pledge deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting pledge:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to delete pledge'
    });
  }
});

/**
 * GET /api/pledges/floor-plan/:floorPlanId/stats
 * Get pledge statistics for a floor plan
 */
router.get('/floor-plan/:floorPlanId/stats', async (req: Request, res: Response) => {
  try {
    const { floorPlanId } = req.params;

    const floorPlan = await floorPlanQueries.findById(floorPlanId);
    if (!floorPlan) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Floor plan not found'
      });
    }

    const pledgeCount = await pledgeQueries.countActiveByFloorPlanId(floorPlanId);
    const pledges = await pledgeQueries.findByFloorPlanId(floorPlanId);

    // Calculate discount information
    const unlockedTiers = floorPlan.discount_tiers
      .filter((tier: any) => pledgeCount >= tier.min_pledges)
      .sort((a: any, b: any) => b.discount_percentage - a.discount_percentage);

    const currentDiscount = unlockedTiers.length > 0 ? unlockedTiers[0] : null;

    const nextTier = floorPlan.discount_tiers
      .filter((tier: any) => pledgeCount < tier.min_pledges)
      .sort((a: any, b: any) => a.min_pledges - b.min_pledges)[0] || null;

    // Group pledges by status
    const pledgesByStatus = pledges.reduce((acc: any, pledge) => {
      acc[pledge.status] = (acc[pledge.status] || 0) + 1;
      return acc;
    }, {});

    res.json({
      floor_plan: {
        id: floorPlan.id,
        name: floorPlan.name,
        base_rent: floorPlan.base_rent
      },
      pledge_count: pledgeCount,
      pledges_by_status: pledgesByStatus,
      current_discount: currentDiscount,
      next_tier: nextTier,
      progress_to_next_tier: nextTier
        ? {
            current: pledgeCount,
            target: nextTier.min_pledges,
            remaining: nextTier.min_pledges - pledgeCount,
            percentage: Math.round((pledgeCount / nextTier.min_pledges) * 100)
          }
        : null,
      discounted_rent: currentDiscount
        ? floorPlan.base_rent * (1 - currentDiscount.discount_percentage / 100)
        : floorPlan.base_rent
    });
  } catch (error) {
    console.error('Error fetching pledge stats:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to fetch pledge statistics'
    });
  }
});

/**
 * Helper function to generate referral codes
 */
function generateReferralCode(floorPlanName: string, discountPercentage: number): string {
  const prefix = floorPlanName.substring(0, 3).toUpperCase();
  const discount = Math.round(discountPercentage);
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${prefix}${discount}${random}`;
}

export default router;