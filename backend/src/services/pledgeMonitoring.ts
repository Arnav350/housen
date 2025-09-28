import { supabase } from '../config/supabase';
import { floorPlanQueries, pledgeQueries, discountTierQueries, referralCodeQueries } from '../database/queries';

export interface PledgeEvent {
  type: 'pledge_created' | 'pledge_cancelled' | 'threshold_reached' | 'discount_unlocked';
  floor_plan_id: string;
  student_id?: string;
  pledge_count: number;
  discount_tier?: any;
  timestamp: Date;
}

export interface ThresholdAlert {
  floor_plan_id: string;
  floor_plan_name: string;
  apartment_name: string;
  old_count: number;
  new_count: number;
  threshold_reached: number;
  discount_percentage: number;
  referral_codes_generated: string[];
}

/**
 * Real-time pledge monitoring service
 * Handles threshold checking, referral code generation, and analytics
 */
export class PledgeMonitoringService {
  private static instance: PledgeMonitoringService;
  private eventHandlers: Map<string, Function[]> = new Map();

  static getInstance(): PledgeMonitoringService {
    if (!PledgeMonitoringService.instance) {
      PledgeMonitoringService.instance = new PledgeMonitoringService();
    }
    return PledgeMonitoringService.instance;
  }

  /**
   * Monitor pledge creation and check for threshold achievements
   */
  async onPledgeCreated(pledgeData: { student_id: string; floor_plan_id: string }): Promise<ThresholdAlert[]> {
    try {
      const alerts: ThresholdAlert[] = [];
      const { student_id, floor_plan_id } = pledgeData;

      // Get current pledge count
      const currentCount = await pledgeQueries.countActiveByFloorPlanId(floor_plan_id);
      const previousCount = currentCount - 1;

      // Get floor plan with apartment info
      const floorPlan = await floorPlanQueries.findById(floor_plan_id);
      if (!floorPlan) return alerts;

      // Get discount tiers for this floor plan
      const discountTiers = await discountTierQueries.findByFloorPlanId(floor_plan_id);

      // Check if any new thresholds were reached
      const newlyReachedTiers = discountTiers.filter(
        tier => previousCount < tier.min_pledges && currentCount >= tier.min_pledges
      );

      // Process each newly reached tier
      for (const tier of newlyReachedTiers) {
        // Generate referral codes for this tier
        const referralCodes = await this.generateReferralCodesForTier(floor_plan_id, tier);

        // Create threshold alert
        const alert: ThresholdAlert = {
          floor_plan_id,
          floor_plan_name: floorPlan.name,
          apartment_name: floorPlan.apartment?.name || 'Unknown',
          old_count: previousCount,
          new_count: currentCount,
          threshold_reached: tier.min_pledges,
          discount_percentage: tier.discount_percentage,
          referral_codes_generated: referralCodes.map(code => code.code)
        };

        alerts.push(alert);

        // Emit threshold reached event
        await this.emitEvent({
          type: 'threshold_reached',
          floor_plan_id,
          pledge_count: currentCount,
          discount_tier: tier,
          timestamp: new Date()
        });
      }

      // Emit pledge created event
      await this.emitEvent({
        type: 'pledge_created',
        floor_plan_id,
        student_id,
        pledge_count: currentCount,
        timestamp: new Date()
      });

      return alerts;
    } catch (error) {
      console.error('Error in onPledgeCreated:', error);
      return [];
    }
  }

  /**
   * Monitor pledge cancellation and update metrics
   */
  async onPledgeCancelled(pledgeData: { student_id: string; floor_plan_id: string }): Promise<void> {
    try {
      const { student_id, floor_plan_id } = pledgeData;
      const currentCount = await pledgeQueries.countActiveByFloorPlanId(floor_plan_id);

      // Emit pledge cancelled event
      await this.emitEvent({
        type: 'pledge_cancelled',
        floor_plan_id,
        student_id,
        pledge_count: currentCount,
        timestamp: new Date()
      });

      // TODO: Check if we need to deactivate referral codes that are no longer valid
      await this.checkDiscountValidation(floor_plan_id, currentCount);
    } catch (error) {
      console.error('Error in onPledgeCancelled:', error);
    }
  }

  /**
   * Generate referral codes for a newly reached discount tier
   */
  private async generateReferralCodesForTier(floor_plan_id: string, tier: any): Promise<any[]> {
    try {
      const floorPlan = await floorPlanQueries.findById(floor_plan_id);
      if (!floorPlan) return [];

      // Check if referral code already exists for this tier
      const existingCodes = await referralCodeQueries.findByFloorPlanId(floor_plan_id);
      const hasCodeForTier = existingCodes.some(code => code.tier_id === tier.id);

      if (hasCodeForTier) {
        return existingCodes.filter(code => code.tier_id === tier.id);
      }

      // Generate new referral code
      const code = this.generateUniqueReferralCode(floorPlan.name, tier.discount_percentage);

      const referralCode = await referralCodeQueries.create({
        floor_plan_id,
        code,
        tier_id: tier.id
      });

      return [referralCode];
    } catch (error) {
      console.error('Error generating referral codes:', error);
      return [];
    }
  }

  /**
   * Check if discount tiers are still valid after pledge cancellation
   */
  private async checkDiscountValidation(floor_plan_id: string, current_count: number): Promise<void> {
    try {
      // Get all discount tiers for this floor plan
      const discountTiers = await discountTierQueries.findByFloorPlanId(floor_plan_id);

      // Find tiers that are no longer valid
      const invalidTiers = discountTiers.filter(tier => current_count < tier.min_pledges);

      if (invalidTiers.length > 0) {
        console.log(`⚠️ ${invalidTiers.length} discount tiers are no longer valid for floor plan ${floor_plan_id}`);
        // Note: We might want to mark referral codes as inactive rather than delete them
        // This preserves historical data while preventing new usage
      }
    } catch (error) {
      console.error('Error checking discount validation:', error);
    }
  }

  /**
   * Generate analytics for pledge trends and patterns
   */
  async generatePledgeAnalytics(floor_plan_id: string, days: number = 30): Promise<any> {
    try {
      const pledges = await pledgeQueries.findByFloorPlanId(floor_plan_id);
      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      // Filter pledges within date range
      const recentPledges = pledges.filter(
        pledge => new Date(pledge.created_at) >= startDate && new Date(pledge.created_at) <= endDate
      );

      // Group pledges by date
      const pledgesByDate: { [key: string]: number } = {};
      recentPledges.forEach(pledge => {
        const date = new Date(pledge.created_at).toISOString().split('T')[0];
        pledgesByDate[date] = (pledgesByDate[date] || 0) + 1;
      });

      // Calculate daily statistics
      const dailyStats = Object.entries(pledgesByDate).map(([date, count]) => ({
        date,
        pledges: count,
        cumulative: recentPledges.filter(p => new Date(p.created_at).toISOString().split('T')[0] <= date).length
      }));

      // Calculate trend analysis
      const totalPledges = recentPledges.length;
      const averagePerDay = totalPledges / days;
      const previousPeriodPledges = pledges.filter(
        pledge => {
          const pledgeDate = new Date(pledge.created_at);
          const previousStart = new Date(startDate);
          previousStart.setDate(previousStart.getDate() - days);
          return pledgeDate >= previousStart && pledgeDate < startDate;
        }
      ).length;

      const growthRate = previousPeriodPledges > 0
        ? ((totalPledges - previousPeriodPledges) / previousPeriodPledges) * 100
        : 0;

      return {
        period: {
          start_date: startDate.toISOString(),
          end_date: endDate.toISOString(),
          days
        },
        summary: {
          total_pledges: totalPledges,
          average_per_day: Math.round(averagePerDay * 100) / 100,
          growth_rate: Math.round(growthRate * 100) / 100,
          previous_period_pledges: previousPeriodPledges
        },
        daily_breakdown: dailyStats,
        status_breakdown: recentPledges.reduce((acc: any, pledge) => {
          acc[pledge.status] = (acc[pledge.status] || 0) + 1;
          return acc;
        }, {})
      };
    } catch (error) {
      console.error('Error generating pledge analytics:', error);
      return null;
    }
  }

  /**
   * Get real-time floor plan metrics
   */
  async getFloorPlanMetrics(floor_plan_id: string): Promise<any> {
    try {
      const floorPlan = await floorPlanQueries.findById(floor_plan_id);
      if (!floorPlan) return null;

      const currentPledgeCount = await pledgeQueries.countActiveByFloorPlanId(floor_plan_id);
      const allPledges = await pledgeQueries.findByFloorPlanId(floor_plan_id);
      const discountTiers = await discountTierQueries.findByFloorPlanId(floor_plan_id);
      const referralCodes = await referralCodeQueries.findByFloorPlanId(floor_plan_id);

      // Find current and next discount tiers
      const unlockedTiers = discountTiers
        .filter(tier => currentPledgeCount >= tier.min_pledges)
        .sort((a, b) => b.discount_percentage - a.discount_percentage);

      const currentDiscount = unlockedTiers.length > 0 ? unlockedTiers[0] : null;

      const nextTier = discountTiers
        .filter(tier => currentPledgeCount < tier.min_pledges)
        .sort((a, b) => a.min_pledges - b.min_pledges)[0] || null;

      // Calculate progress and projections
      const progress = nextTier
        ? (currentPledgeCount / nextTier.min_pledges) * 100
        : 100;

      const recentPledges = allPledges.filter(
        pledge => new Date(pledge.created_at) >= new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
      );

      const weeklyGrowthRate = recentPledges.length / 7;
      const estimatedDaysToNextTier = nextTier && weeklyGrowthRate > 0
        ? Math.ceil((nextTier.min_pledges - currentPledgeCount) / weeklyGrowthRate)
        : null;

      return {
        floor_plan: {
          id: floorPlan.id,
          name: floorPlan.name,
          apartment_name: floorPlan.apartment?.name,
          base_rent: floorPlan.base_rent
        },
        pledge_metrics: {
          current_count: currentPledgeCount,
          total_count: allPledges.length,
          weekly_growth_rate: Math.round(weeklyGrowthRate * 100) / 100,
          recent_pledges_7_days: recentPledges.length
        },
        discount_status: {
          current_discount: currentDiscount,
          next_tier: nextTier,
          progress_percentage: Math.round(progress * 100) / 100,
          estimated_days_to_next_tier: estimatedDaysToNextTier,
          discounted_rent: currentDiscount
            ? floorPlan.base_rent * (1 - currentDiscount.discount_percentage / 100)
            : floorPlan.base_rent
        },
        referral_codes: {
          total_codes: referralCodes.length,
          active_codes: referralCodes.filter(code =>
            discountTiers.some(tier =>
              tier.id === code.tier_id && currentPledgeCount >= tier.min_pledges
            )
          ).length
        },
        updated_at: new Date().toISOString()
      };
    } catch (error) {
      console.error('Error getting floor plan metrics:', error);
      return null;
    }
  }

  /**
   * Event emission system for real-time updates
   */
  private async emitEvent(event: PledgeEvent): Promise<void> {
    try {
      // Emit to registered handlers
      const handlers = this.eventHandlers.get(event.type) || [];
      handlers.forEach(handler => {
        try {
          handler(event);
        } catch (error) {
          console.error(`Error in event handler for ${event.type}:`, error);
        }
      });

      // Log event for debugging
      console.log(`📊 Pledge Event: ${event.type}`, {
        floor_plan_id: event.floor_plan_id,
        pledge_count: event.pledge_count,
        timestamp: event.timestamp
      });

      // TODO: Implement WebSocket broadcasting for real-time dashboard updates
      // TODO: Implement email/SMS notifications for threshold achievements
    } catch (error) {
      console.error('Error emitting event:', error);
    }
  }

  /**
   * Register event handler
   */
  addEventListener(eventType: string, handler: Function): void {
    if (!this.eventHandlers.has(eventType)) {
      this.eventHandlers.set(eventType, []);
    }
    this.eventHandlers.get(eventType)!.push(handler);
  }

  /**
   * Generate unique referral code
   */
  private generateUniqueReferralCode(floorPlanName: string, discountPercentage: number): string {
    const prefix = floorPlanName
      .replace(/[^a-zA-Z0-9]/g, '')
      .substring(0, 3)
      .toUpperCase();

    const discount = Math.round(discountPercentage);
    const timestamp = Date.now().toString().slice(-4);
    const random = Math.random().toString(36).substring(2, 4).toUpperCase();

    return `${prefix}${discount}${timestamp}${random}`;
  }
}

export const pledgeMonitoring = PledgeMonitoringService.getInstance();