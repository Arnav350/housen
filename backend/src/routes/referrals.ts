import { Router, Request, Response } from 'express';
import { authenticateUser, requireRole } from '../middleware/auth';
import { referralCodeQueries, floorPlanQueries, discountTierQueries, pledgeQueries } from '../database/queries';

const router = Router();

/**
 * GET /api/referrals/codes/:floorPlanId
 * Get all referral codes for a floor plan
 */
router.get('/codes/:floorPlanId', async (req: Request, res: Response) => {
  try {
    const { floorPlanId } = req.params;

    const floorPlan = await floorPlanQueries.findById(floorPlanId);
    if (!floorPlan) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Floor plan not found'
      });
    }

    const referralCodes = await referralCodeQueries.findByFloorPlanId(floorPlanId);

    res.json({
      floor_plan: {
        id: floorPlan.id,
        name: floorPlan.name,
        apartment: floorPlan.apartment
      },
      referral_codes: referralCodes
    });
  } catch (error) {
    console.error('Error fetching referral codes:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to fetch referral codes'
    });
  }
});

/**
 * GET /api/referrals/validate/:code
 * Validate a referral code and get discount information
 */
router.get('/validate/:code', async (req: Request, res: Response) => {
  try {
    const { code } = req.params;

    const referralCode = await referralCodeQueries.findByCode(code);

    if (!referralCode) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Referral code not found or invalid',
        valid: false
      });
    }

    // Check if the discount tier is still valid (enough pledges)
    const currentPledgeCount = await pledgeQueries.countActiveByFloorPlanId(
      referralCode.floor_plan_id
    );

    const isValid = currentPledgeCount >= referralCode.discount_tier.min_pledges;

    res.json({
      valid: isValid,
      referral_code: {
        code: referralCode.code,
        generated_at: referralCode.generated_at
      },
      floor_plan: referralCode.floor_plan,
      discount: {
        percentage: referralCode.discount_tier.discount_percentage,
        min_pledges_required: referralCode.discount_tier.min_pledges,
        current_pledge_count: currentPledgeCount,
        discounted_rent: referralCode.floor_plan.base_rent *
          (1 - referralCode.discount_tier.discount_percentage / 100)
      },
      message: isValid
        ? 'Referral code is valid and discount is available'
        : 'Referral code exists but discount threshold is no longer met'
    });
  } catch (error) {
    console.error('Error validating referral code:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to validate referral code'
    });
  }
});

/**
 * POST /api/referrals/generate
 * Generate new referral codes for achieved discount tiers (managers only)
 */
router.post('/generate', authenticateUser, requireRole(['manager']), async (req: Request, res: Response) => {
  try {
    const { floor_plan_id, force_regenerate = false } = req.body;

    if (!floor_plan_id) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'floor_plan_id is required'
      });
    }

    const floorPlan = await floorPlanQueries.findById(floor_plan_id);
    if (!floorPlan) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Floor plan not found'
      });
    }

    const currentPledgeCount = await pledgeQueries.countActiveByFloorPlanId(floor_plan_id);
    const discountTiers = await discountTierQueries.findByFloorPlanId(floor_plan_id);

    // Find tiers that have been achieved
    const achievedTiers = discountTiers.filter(
      tier => currentPledgeCount >= tier.min_pledges
    );

    if (achievedTiers.length === 0) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'No discount tiers have been achieved yet',
        current_pledge_count: currentPledgeCount,
        discount_tiers: discountTiers
      });
    }

    // Check for existing referral codes
    const existingCodes = await referralCodeQueries.findByFloorPlanId(floor_plan_id);
    const existingTierIds = existingCodes.map(code => code.tier_id);

    let generatedCodes = [];

    for (const tier of achievedTiers) {
      // Skip if code already exists and not force regenerating
      if (existingTierIds.includes(tier.id) && !force_regenerate) {
        continue;
      }

      const code = generateReferralCode(floorPlan.name, tier.discount_percentage);

      try {
        const referralCode = await referralCodeQueries.create({
          floor_plan_id,
          code,
          tier_id: tier.id
        });
        generatedCodes.push({
          ...referralCode,
          discount_tier: tier
        });
      } catch (error: any) {
        // If code already exists, try with a different random suffix
        if (error.code === '23505') { // unique constraint violation
          const retryCode = generateReferralCode(floorPlan.name, tier.discount_percentage);
          const referralCode = await referralCodeQueries.create({
            floor_plan_id,
            code: retryCode,
            tier_id: tier.id
          });
          generatedCodes.push({
            ...referralCode,
            discount_tier: tier
          });
        } else {
          throw error;
        }
      }
    }

    res.json({
      message: `Generated ${generatedCodes.length} referral codes`,
      floor_plan: {
        id: floorPlan.id,
        name: floorPlan.name
      },
      current_pledge_count: currentPledgeCount,
      generated_codes: generatedCodes,
      existing_codes: existingCodes.filter(code =>
        achievedTiers.some(tier => tier.id === code.tier_id)
      )
    });
  } catch (error) {
    console.error('Error generating referral codes:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to generate referral codes'
    });
  }
});

/**
 * POST /api/referrals/use/:code
 * Use a referral code (for tracking purposes, authenticated users only)
 */
router.post('/use/:code', authenticateUser, async (req: Request, res: Response) => {
  try {
    const { code } = req.params;

    if (!req.student) {
      return res.status(404).json({
        error: 'Profile Not Found',
        message: 'Student profile not found'
      });
    }

    const referralCode = await referralCodeQueries.findByCode(code);

    if (!referralCode) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Referral code not found'
      });
    }

    // Verify the discount is still valid
    const currentPledgeCount = await pledgeQueries.countActiveByFloorPlanId(
      referralCode.floor_plan_id
    );

    if (currentPledgeCount < referralCode.discount_tier.min_pledges) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Discount is no longer available - not enough pledges'
      });
    }

    // Log the usage (you might want to create a referral_usage table for this)
    // For now, just return the discount information

    res.json({
      message: 'Referral code is valid and ready to use',
      discount: {
        percentage: referralCode.discount_tier.discount_percentage,
        original_rent: referralCode.floor_plan.base_rent,
        discounted_rent: referralCode.floor_plan.base_rent *
          (1 - referralCode.discount_tier.discount_percentage / 100),
        savings: referralCode.floor_plan.base_rent *
          (referralCode.discount_tier.discount_percentage / 100)
      },
      floor_plan: referralCode.floor_plan,
      next_steps: [
        'Contact the apartment manager to apply this discount',
        'Mention the referral code when signing the lease',
        'The discount will be applied to your monthly rent'
      ]
    });
  } catch (error) {
    console.error('Error using referral code:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to process referral code'
    });
  }
});

/**
 * DELETE /api/referrals/:id
 * Delete a referral code (managers only)
 */
router.delete('/:id', authenticateUser, requireRole(['manager']), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    // Note: We don't have a delete method in referralCodeQueries yet
    // Let's add it to the queries file or handle it here with direct Supabase call
    const { error } = await referralCodeQueries.delete(id);

    if (error) throw error;

    res.json({
      message: 'Referral code deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting referral code:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to delete referral code'
    });
  }
});

/**
 * Helper function to generate unique referral codes
 */
function generateReferralCode(floorPlanName: string, discountPercentage: number): string {
  // Create a readable but unique code
  const prefix = floorPlanName
    .replace(/[^a-zA-Z0-9]/g, '')
    .substring(0, 3)
    .toUpperCase();

  const discount = Math.round(discountPercentage);
  const timestamp = Date.now().toString().slice(-4);
  const random = Math.random().toString(36).substring(2, 4).toUpperCase();

  return `${prefix}${discount}${timestamp}${random}`;
}

export default router;