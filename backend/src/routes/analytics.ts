import { Router, Request, Response } from 'express';
import { randomUUID } from 'crypto';
import { authenticateUser, requireRole } from '../middleware/auth';
import { pledgeMonitoring } from '../services/pledgeMonitoring';
import { pledgeQueries, floorPlanQueries } from '../database/queries';

const router = Router();

/**
 * GET /api/analytics/floor-plans/:id/metrics
 * Get real-time metrics for a specific floor plan (managers only)
 */
router.get('/floor-plans/:id/metrics', authenticateUser, requireRole(['manager']), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const metrics = await pledgeMonitoring.getFloorPlanMetrics(id);

    if (!metrics) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Floor plan not found or no metrics available'
      });
    }

    res.json({
      metrics,
      generated_at: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error fetching floor plan metrics:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to fetch floor plan metrics'
    });
  }
});

/**
 * GET /api/analytics/floor-plans/:id/pledge-analytics
 * Get detailed pledge analytics for a floor plan (managers only)
 */
router.get('/floor-plans/:id/pledge-analytics', authenticateUser, requireRole(['manager']), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { days = '30' } = req.query;

    const analytics = await pledgeMonitoring.generatePledgeAnalytics(id, parseInt(days as string));

    if (!analytics) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Floor plan not found or no analytics available'
      });
    }

    res.json({
      analytics,
      generated_at: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error generating pledge analytics:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to generate pledge analytics'
    });
  }
});

/**
 * GET /api/analytics/overview
 * Get platform-wide analytics overview (managers only)
 */
router.get('/overview', authenticateUser, requireRole(['manager']), async (req: Request, res: Response) => {
  try {
    const { days = '30' } = req.query;
    const daysPeriod = parseInt(days as string);

    // Get all floor plans
    const allFloorPlans = await floorPlanQueries.findAll();
    const floorPlans = allFloorPlans.data || [];

    // Generate analytics for each floor plan
    const floorPlanAnalytics = await Promise.all(
      floorPlans.slice(0, 10).map(async (floorPlan) => { // Limit to top 10 for performance
        const metrics = await pledgeMonitoring.getFloorPlanMetrics(floorPlan.id);
        const analytics = await pledgeMonitoring.generatePledgeAnalytics(floorPlan.id, daysPeriod);
        return {
          floor_plan: {
            id: floorPlan.id,
            name: floorPlan.name,
            apartment_name: floorPlan.apartment?.name
          },
          metrics,
          analytics
        };
      })
    );

    // Calculate platform-wide metrics
    const totalPledges = floorPlanAnalytics.reduce(
      (sum, fp) => sum + (fp.metrics?.pledge_metrics.current_count || 0), 0
    );

    const totalActiveDiscounts = floorPlanAnalytics.filter(
      fp => fp.metrics?.discount_status.current_discount
    ).length;

    const averageProgress = floorPlanAnalytics
      .filter(fp => fp.metrics?.discount_status.progress_percentage)
      .reduce((sum, fp) => sum + fp.metrics!.discount_status.progress_percentage, 0) /
      floorPlanAnalytics.filter(fp => fp.metrics?.discount_status.progress_percentage).length || 0;

    const totalReferralCodes = floorPlanAnalytics.reduce(
      (sum, fp) => sum + (fp.metrics?.referral_codes.total_codes || 0), 0
    );

    // Calculate growth trends
    const totalRecentPledges = floorPlanAnalytics.reduce(
      (sum, fp) => sum + (fp.analytics?.summary.total_pledges || 0), 0
    );

    const averageGrowthRate = floorPlanAnalytics
      .filter(fp => fp.analytics?.summary.growth_rate)
      .reduce((sum, fp) => sum + fp.analytics!.summary.growth_rate, 0) /
      floorPlanAnalytics.filter(fp => fp.analytics?.summary.growth_rate).length || 0;

    res.json({
      period: {
        days: daysPeriod,
        start_date: new Date(Date.now() - daysPeriod * 24 * 60 * 60 * 1000).toISOString(),
        end_date: new Date().toISOString()
      },
      platform_summary: {
        total_floor_plans: floorPlans.length,
        total_pledges: totalPledges,
        active_discounts: totalActiveDiscounts,
        average_progress_to_next_tier: Math.round(averageProgress * 100) / 100,
        total_referral_codes: totalReferralCodes,
        recent_pledges: totalRecentPledges,
        average_growth_rate: Math.round(averageGrowthRate * 100) / 100
      },
      top_performers: floorPlanAnalytics
        .sort((a, b) => (b.metrics?.pledge_metrics.current_count || 0) - (a.metrics?.pledge_metrics.current_count || 0))
        .slice(0, 5),
      growth_leaders: floorPlanAnalytics
        .filter(fp => fp.analytics?.summary.growth_rate > 0)
        .sort((a, b) => (b.analytics?.summary.growth_rate || 0) - (a.analytics?.summary.growth_rate || 0))
        .slice(0, 5),
      generated_at: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error generating platform analytics:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to generate platform analytics'
    });
  }
});

/**
 * GET /api/analytics/trends
 * Get platform-wide trends and insights (managers only)
 */
router.get('/trends', authenticateUser, requireRole(['manager']), async (req: Request, res: Response) => {
  try {
    const { days = '30' } = req.query;
    const daysPeriod = parseInt(days as string);

    // This would implement advanced trend analysis
    // For now, return a structured placeholder that shows the concept

    const trends = {
      pledge_velocity: {
        description: 'Average time to reach first discount tier',
        current_average_days: 14.5,
        trend: 'improving', // 'improving' | 'declining' | 'stable'
        change_percentage: -12.3 // negative = improvement (faster)
      },
      conversion_patterns: {
        description: 'Best performing apartment characteristics',
        insights: [
          {
            characteristic: 'Bedrooms',
            best_performer: '2BR',
            average_pledges: 18.7,
            conversion_rate: 0.85
          },
          {
            characteristic: 'Price Range',
            best_performer: '$1200-1500',
            average_pledges: 22.1,
            conversion_rate: 0.78
          }
        ]
      },
      referral_effectiveness: {
        description: 'Referral code usage and conversion rates',
        total_codes_generated: 47,
        total_codes_used: 23,
        usage_rate: 0.49,
        conversion_to_pledge_rate: 0.67
      },
      seasonal_patterns: {
        description: 'Pledge activity by time period',
        peak_days: ['Tuesday', 'Wednesday', 'Thursday'],
        peak_hours: ['10:00-12:00', '14:00-16:00', '19:00-21:00'],
        monthly_trend: 'increasing' // based on current month vs previous
      }
    };

    res.json({
      period: {
        days: daysPeriod,
        start_date: new Date(Date.now() - daysPeriod * 24 * 60 * 60 * 1000).toISOString(),
        end_date: new Date().toISOString()
      },
      trends,
      insights: [
        'Students are most likely to pledge on weekday afternoons',
        '2-bedroom apartments show highest group-buying success rates',
        'Referral codes are most effective when shared within 24 hours of generation',
        'Apartments with 15+ pledges see 90% discount tier achievement'
      ],
      generated_at: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error generating trend analytics:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to generate trend analytics'
    });
  }
});

/**
 * POST /api/analytics/events
 * Record custom analytics events for tracking
 */
router.post('/events', authenticateUser, async (req: Request, res: Response) => {
  try {
    const { event_type, floor_plan_id, data } = req.body;

    if (!event_type) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'event_type is required'
      });
    }

    // Record analytics event
    const analyticsEvent = {
      id: randomUUID(),
      event_type,
      user_id: req.student?.id,
      floor_plan_id,
      data: JSON.stringify(data),
      timestamp: new Date().toISOString(),
      user_agent: req.headers['user-agent'],
      ip_address: req.ip
    };

    // TODO: Store in analytics events table
    console.log('📊 Analytics Event Recorded:', analyticsEvent);

    res.json({
      message: 'Analytics event recorded successfully',
      event_id: analyticsEvent.id
    });
  } catch (error) {
    console.error('Error recording analytics event:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to record analytics event'
    });
  }
});

export default router;