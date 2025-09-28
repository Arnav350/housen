import { Router, Request, Response } from 'express';
import { authenticateUser, requireRole } from '../middleware/auth';
import { floorPlanQueries, discountTierQueries, pledgeQueries } from '../database/queries';

const router = Router();

/**
 * GET /api/floor-plans
 * Get all floor plans with apartment info and pledge stats
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const { apartment_id } = req.query;

    let floorPlans;
    if (apartment_id) {
      floorPlans = await floorPlanQueries.findByApartmentId(apartment_id as string);
    } else {
      // Get all floor plans across all apartments
      const { data, error } = await floorPlanQueries.findAll();
      if (error) throw error;
      floorPlans = data || [];
    }

    // Add pledge counts for each floor plan
    const floorPlansWithStats = await Promise.all(
      floorPlans.map(async (floorPlan) => {
        const pledgeCount = await pledgeQueries.countActiveByFloorPlanId(floorPlan.id);

        // Find current discount
        const unlockedTiers = floorPlan.discount_tiers
          .filter((tier: any) => pledgeCount >= tier.min_pledges)
          .sort((a: any, b: any) => b.discount_percentage - a.discount_percentage);

        const currentDiscount = unlockedTiers.length > 0 ? unlockedTiers[0] : null;

        return {
          ...floorPlan,
          pledge_count: pledgeCount,
          current_discount: currentDiscount,
          discounted_rent: currentDiscount
            ? floorPlan.base_rent * (1 - currentDiscount.discount_percentage / 100)
            : floorPlan.base_rent
        };
      })
    );

    res.json({
      floor_plans: floorPlansWithStats
    });
  } catch (error) {
    console.error('Error fetching floor plans:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to fetch floor plans'
    });
  }
});

/**
 * GET /api/floor-plans/:id
 * Get specific floor plan with detailed stats
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const floorPlan = await floorPlanQueries.findById(id);

    if (!floorPlan) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Floor plan not found'
      });
    }

    const pledgeCount = await pledgeQueries.countActiveByFloorPlanId(id);
    const pledges = await pledgeQueries.findByFloorPlanId(id);

    // Calculate discount information
    const unlockedTiers = floorPlan.discount_tiers
      .filter((tier: any) => pledgeCount >= tier.min_pledges)
      .sort((a: any, b: any) => b.discount_percentage - a.discount_percentage);

    const currentDiscount = unlockedTiers.length > 0 ? unlockedTiers[0] : null;

    const nextTier = floorPlan.discount_tiers
      .filter((tier: any) => pledgeCount < tier.min_pledges)
      .sort((a: any, b: any) => a.min_pledges - b.min_pledges)[0] || null;

    res.json({
      ...floorPlan,
      pledge_count: pledgeCount,
      pledges: pledges,
      current_discount: currentDiscount,
      next_tier: nextTier,
      discounted_rent: currentDiscount
        ? floorPlan.base_rent * (1 - currentDiscount.discount_percentage / 100)
        : floorPlan.base_rent,
      progress_to_next_tier: nextTier
        ? {
            current: pledgeCount,
            target: nextTier.min_pledges,
            remaining: nextTier.min_pledges - pledgeCount,
            percentage: (pledgeCount / nextTier.min_pledges) * 100
          }
        : null
    });
  } catch (error) {
    console.error('Error fetching floor plan:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to fetch floor plan details'
    });
  }
});

/**
 * POST /api/floor-plans
 * Create new floor plan (managers only)
 */
router.post('/', authenticateUser, requireRole(['manager']), async (req: Request, res: Response) => {
  try {
    const { apartment_id, name, base_rent, bedrooms, bathrooms } = req.body;

    if (!apartment_id || !name || !base_rent || !bedrooms || !bathrooms) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'All fields are required: apartment_id, name, base_rent, bedrooms, bathrooms'
      });
    }

    if (base_rent <= 0 || bedrooms < 0 || bathrooms < 0) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Invalid values: rent must be positive, bedrooms and bathrooms cannot be negative'
      });
    }

    const floorPlan = await floorPlanQueries.create({
      apartment_id,
      name: name.trim(),
      base_rent: parseFloat(base_rent),
      bedrooms: parseInt(bedrooms),
      bathrooms: parseFloat(bathrooms)
    });

    res.status(201).json({
      message: 'Floor plan created successfully',
      floor_plan: floorPlan
    });
  } catch (error) {
    console.error('Error creating floor plan:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to create floor plan'
    });
  }
});

/**
 * PUT /api/floor-plans/:id
 * Update floor plan (managers only)
 */
router.put('/:id', authenticateUser, requireRole(['manager']), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, base_rent, bedrooms, bathrooms } = req.body;

    const updateData: any = {};
    if (name) updateData.name = name.trim();
    if (base_rent) updateData.base_rent = parseFloat(base_rent);
    if (bedrooms !== undefined) updateData.bedrooms = parseInt(bedrooms);
    if (bathrooms !== undefined) updateData.bathrooms = parseFloat(bathrooms);

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'At least one field must be provided for update'
      });
    }

    // Validate values
    if (updateData.base_rent !== undefined && updateData.base_rent <= 0) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Base rent must be positive'
      });
    }

    if (updateData.bedrooms !== undefined && updateData.bedrooms < 0) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Bedrooms cannot be negative'
      });
    }

    if (updateData.bathrooms !== undefined && updateData.bathrooms < 0) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Bathrooms cannot be negative'
      });
    }

    const floorPlan = await floorPlanQueries.update(id, updateData);

    res.json({
      message: 'Floor plan updated successfully',
      floor_plan: floorPlan
    });
  } catch (error) {
    console.error('Error updating floor plan:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to update floor plan'
    });
  }
});

/**
 * DELETE /api/floor-plans/:id
 * Delete floor plan (managers only)
 */
router.delete('/:id', authenticateUser, requireRole(['manager']), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    await floorPlanQueries.delete(id);

    res.json({
      message: 'Floor plan deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting floor plan:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to delete floor plan'
    });
  }
});

/**
 * POST /api/floor-plans/:id/discount-tiers
 * Add discount tier to floor plan (managers only)
 */
router.post('/:id/discount-tiers', authenticateUser, requireRole(['manager']), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { min_pledges, discount_percentage } = req.body;

    if (!min_pledges || !discount_percentage) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'min_pledges and discount_percentage are required'
      });
    }

    if (min_pledges <= 0 || discount_percentage <= 0 || discount_percentage >= 100) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Invalid values: min_pledges must be positive, discount_percentage must be between 0 and 100'
      });
    }

    const tier = await discountTierQueries.create({
      floor_plan_id: id,
      min_pledges: parseInt(min_pledges),
      discount_percentage: parseFloat(discount_percentage)
    });

    res.status(201).json({
      message: 'Discount tier created successfully',
      discount_tier: tier
    });
  } catch (error) {
    console.error('Error creating discount tier:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to create discount tier'
    });
  }
});

export default router;