import { Router, Request, Response } from 'express';
import { authenticateUser, requireRole } from '../middleware/auth';
import {
  apartmentQueries,
  floorPlanQueries,
  pledgeQueries,
  discountTierQueries,
  referralCodeQueries,
  studentQueries
} from '../database/queries';

const router = Router();

/**
 * GET /api/dashboard/overview
 * Get overall dashboard metrics (managers only)
 */
router.get('/overview', authenticateUser, requireRole(['manager']), async (req: Request, res: Response) => {
  try {
    // Get basic counts
    const apartments = await apartmentQueries.findAll();
    const allFloorPlans = await floorPlanQueries.findAll();
    const allPledges = await pledgeQueries.findAll();

    // Calculate aggregate statistics
    const totalApartments = apartments.length;
    const totalFloorPlans = allFloorPlans.length;
    const totalPledges = allPledges.filter(p => p.status === 'active').length;
    const totalStudents = new Set(allPledges.map(p => p.student_id)).size;

    // Calculate pledge status breakdown
    const pledgesByStatus = allPledges.reduce((acc: any, pledge) => {
      acc[pledge.status] = (acc[pledge.status] || 0) + 1;
      return acc;
    }, {});

    // Calculate popular apartments (by pledge count)
    const apartmentPledgeCounts = await Promise.all(
      apartments.map(async (apartment) => {
        const floorPlans = await floorPlanQueries.findByApartmentId(apartment.id);
        let totalPledges = 0;

        for (const floorPlan of floorPlans) {
          const count = await pledgeQueries.countActiveByFloorPlanId(floorPlan.id);
          totalPledges += count;
        }

        return {
          apartment,
          pledge_count: totalPledges,
          floor_plan_count: floorPlans.length
        };
      })
    );

    // Sort by pledge count
    const popularApartments = apartmentPledgeCounts
      .sort((a, b) => b.pledge_count - a.pledge_count)
      .slice(0, 5);

    // Calculate recent activity (pledges in last 7 days)
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);

    const recentPledges = allPledges.filter(
      pledge => new Date(pledge.created_at) >= weekAgo
    );

    res.json({
      metrics: {
        total_apartments: totalApartments,
        total_floor_plans: totalFloorPlans,
        total_active_pledges: totalPledges,
        total_students: totalStudents,
        recent_pledges_7_days: recentPledges.length
      },
      pledge_breakdown: pledgesByStatus,
      popular_apartments: popularApartments,
      recent_activity: {
        new_pledges_this_week: recentPledges.length,
        average_pledges_per_day: Math.round(recentPledges.length / 7 * 10) / 10
      }
    });
  } catch (error) {
    console.error('Error fetching dashboard overview:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to fetch dashboard overview'
    });
  }
});

/**
 * GET /api/dashboard/apartments/:id/analytics
 * Get detailed analytics for a specific apartment (managers only)
 */
router.get('/apartments/:id/analytics', authenticateUser, requireRole(['manager']), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const apartment = await apartmentQueries.findByIdWithFloorPlans(id);

    if (!apartment) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Apartment not found'
      });
    }

    // Get detailed stats for each floor plan
    const floorPlanAnalytics = await Promise.all(
      apartment.floor_plans.map(async (floorPlan: any) => {
        const pledgeCount = await pledgeQueries.countActiveByFloorPlanId(floorPlan.id);
        const pledges = await pledgeQueries.findByFloorPlanId(floorPlan.id);
        const referralCodes = await referralCodeQueries.findByFloorPlanId(floorPlan.id);

        // Calculate discount information
        const unlockedTiers = floorPlan.discount_tiers
          .filter((tier: any) => pledgeCount >= tier.min_pledges)
          .sort((a: any, b: any) => b.discount_percentage - a.discount_percentage);

        const currentDiscount = unlockedTiers.length > 0 ? unlockedTiers[0] : null;

        const nextTier = floorPlan.discount_tiers
          .filter((tier: any) => pledgeCount < tier.min_pledges)
          .sort((a: any, b: any) => a.min_pledges - b.min_pledges)[0] || null;

        // Calculate pledge timeline (last 30 days)
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const recentPledges = pledges.filter(
          pledge => new Date(pledge.created_at) >= thirtyDaysAgo
        );

        // Group pledges by date for timeline
        const pledgeTimeline = recentPledges.reduce((acc: any, pledge) => {
          const date = new Date(pledge.created_at).toISOString().split('T')[0];
          acc[date] = (acc[date] || 0) + 1;
          return acc;
        }, {});

        // Calculate pledge status breakdown
        const pledgesByStatus = pledges.reduce((acc: any, pledge) => {
          acc[pledge.status] = (acc[pledge.status] || 0) + 1;
          return acc;
        }, {});

        return {
          floor_plan: {
            id: floorPlan.id,
            name: floorPlan.name,
            base_rent: floorPlan.base_rent,
            bedrooms: floorPlan.bedrooms,
            bathrooms: floorPlan.bathrooms
          },
          metrics: {
            total_pledges: pledgeCount,
            pledges_by_status: pledgesByStatus,
            recent_pledges_30_days: recentPledges.length
          },
          discount_info: {
            current_discount: currentDiscount,
            next_tier: nextTier,
            all_tiers: floorPlan.discount_tiers,
            discounted_rent: currentDiscount
              ? floorPlan.base_rent * (1 - currentDiscount.discount_percentage / 100)
              : floorPlan.base_rent
          },
          referral_codes: referralCodes.length,
          pledge_timeline: pledgeTimeline,
          progress_to_next_tier: nextTier
            ? {
                current: pledgeCount,
                target: nextTier.min_pledges,
                remaining: nextTier.min_pledges - pledgeCount,
                percentage: Math.round((pledgeCount / nextTier.min_pledges) * 100)
              }
            : null
        };
      })
    );

    // Calculate apartment-wide metrics
    const totalPledges = floorPlanAnalytics.reduce((sum, fp) => sum + fp.metrics.total_pledges, 0);
    const totalRecentPledges = floorPlanAnalytics.reduce((sum, fp) => sum + fp.metrics.recent_pledges_30_days, 0);
    const averageProgress = floorPlanAnalytics
      .filter(fp => fp.progress_to_next_tier)
      .reduce((sum, fp) => sum + fp.progress_to_next_tier!.percentage, 0) /
      floorPlanAnalytics.filter(fp => fp.progress_to_next_tier).length || 0;

    res.json({
      apartment: {
        id: apartment.id,
        name: apartment.name,
        address: apartment.address
      },
      summary: {
        total_floor_plans: apartment.floor_plans.length,
        total_pledges: totalPledges,
        recent_pledges_30_days: totalRecentPledges,
        average_progress_to_next_tier: Math.round(averageProgress)
      },
      floor_plan_analytics: floorPlanAnalytics
    });
  } catch (error) {
    console.error('Error fetching apartment analytics:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to fetch apartment analytics'
    });
  }
});

/**
 * GET /api/dashboard/pledges/recent
 * Get recent pledges with student information (managers only)
 */
router.get('/pledges/recent', authenticateUser, requireRole(['manager']), async (req: Request, res: Response) => {
  try {
    const { limit = 20, days = 7 } = req.query;

    const daysAgo = new Date();
    daysAgo.setDate(daysAgo.getDate() - parseInt(days as string));

    const allPledges = await pledgeQueries.findAll();

    const recentPledges = allPledges
      .filter(pledge => new Date(pledge.created_at) >= daysAgo)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, parseInt(limit as string));

    res.json({
      recent_pledges: recentPledges,
      summary: {
        total_recent_pledges: recentPledges.length,
        date_range: {
          from: daysAgo.toISOString(),
          to: new Date().toISOString()
        }
      }
    });
  } catch (error) {
    console.error('Error fetching recent pledges:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to fetch recent pledges'
    });
  }
});

/**
 * GET /api/dashboard/students/active
 * Get list of active students with their pledge counts (managers only)
 */
router.get('/students/active', authenticateUser, requireRole(['manager']), async (req: Request, res: Response) => {
  try {
    const allPledges = await pledgeQueries.findAll();

    // Group pledges by student
    const studentPledgeMap = allPledges.reduce((acc: any, pledge) => {
      const studentId = pledge.student.id;
      if (!acc[studentId]) {
        acc[studentId] = {
          student: pledge.student,
          pledges: []
        };
      }
      acc[studentId].pledges.push(pledge);
      return acc;
    }, {});

    // Calculate statistics for each student
    const activeStudents = Object.values(studentPledgeMap).map((studentData: any) => {
      const activePledges = studentData.pledges.filter((p: any) => p.status === 'active');
      const recentPledges = studentData.pledges.filter(
        (p: any) => new Date(p.created_at) >= new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
      );

      return {
        student: {
          id: studentData.student.id,
          full_name: studentData.student.full_name,
          email: studentData.student.email,
          created_at: studentData.student.created_at
        },
        metrics: {
          total_pledges: studentData.pledges.length,
          active_pledges: activePledges.length,
          recent_pledges_30_days: recentPledges.length
        },
        latest_pledge: studentData.pledges.sort(
          (a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        )[0]
      };
    });

    // Sort by activity (active pledges, then recent activity)
    const sortedStudents = activeStudents
      .filter(student => student.metrics.active_pledges > 0)
      .sort((a, b) => {
        if (a.metrics.active_pledges !== b.metrics.active_pledges) {
          return b.metrics.active_pledges - a.metrics.active_pledges;
        }
        return b.metrics.recent_pledges_30_days - a.metrics.recent_pledges_30_days;
      });

    res.json({
      active_students: sortedStudents,
      summary: {
        total_active_students: sortedStudents.length,
        total_active_pledges: sortedStudents.reduce((sum, s) => sum + s.metrics.active_pledges, 0)
      }
    });
  } catch (error) {
    console.error('Error fetching active students:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to fetch active students'
    });
  }
});

export default router;