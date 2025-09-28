import { Router, Request, Response } from 'express';
import { authenticateUser, requireRole } from '../middleware/auth';
import { apartmentQueries, floorPlanQueries, pledgeQueries } from '../database/queries';

const router = Router();

/**
 * GET /api/apartments
 * Get all apartments with basic info and pledge counts
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const apartments = await apartmentQueries.findAll();

    // Add pledge counts for each apartment's floor plans
    const apartmentsWithStats = await Promise.all(
      apartments.map(async (apartment) => {
        const floorPlans = await floorPlanQueries.findByApartmentId(apartment.id);

        const floorPlansWithPledges = await Promise.all(
          floorPlans.map(async (floorPlan) => {
            const pledgeCount = await pledgeQueries.countActiveByFloorPlanId(floorPlan.id);
            return {
              ...floorPlan,
              pledge_count: pledgeCount
            };
          })
        );

        return {
          ...apartment,
          floor_plans: floorPlansWithPledges
        };
      })
    );

    res.json({
      apartments: apartmentsWithStats
    });
  } catch (error) {
    console.error('Error fetching apartments:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to fetch apartments'
    });
  }
});

/**
 * GET /api/apartments/:id
 * Get specific apartment with floor plans, discount tiers, and pledge stats
 */
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const apartment = await apartmentQueries.findByIdWithFloorPlans(id);

    if (!apartment) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Apartment not found'
      });
    }

    // Add pledge counts and current discount status for each floor plan
    const floorPlansWithStats = await Promise.all(
      apartment.floor_plans.map(async (floorPlan: any) => {
        const pledgeCount = await pledgeQueries.countActiveByFloorPlanId(floorPlan.id);

        // Find the highest unlocked discount tier
        const unlockedTiers = floorPlan.discount_tiers
          .filter((tier: any) => pledgeCount >= tier.min_pledges)
          .sort((a: any, b: any) => b.discount_percentage - a.discount_percentage);

        const currentDiscount = unlockedTiers.length > 0 ? unlockedTiers[0] : null;

        // Find the next tier to unlock
        const nextTier = floorPlan.discount_tiers
          .filter((tier: any) => pledgeCount < tier.min_pledges)
          .sort((a: any, b: any) => a.min_pledges - b.min_pledges)[0] || null;

        return {
          ...floorPlan,
          pledge_count: pledgeCount,
          current_discount: currentDiscount,
          next_tier: nextTier,
          discounted_rent: currentDiscount
            ? floorPlan.base_rent * (1 - currentDiscount.discount_percentage / 100)
            : floorPlan.base_rent
        };
      })
    );

    res.json({
      ...apartment,
      floor_plans: floorPlansWithStats
    });
  } catch (error) {
    console.error('Error fetching apartment:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to fetch apartment details'
    });
  }
});

/**
 * POST /api/apartments
 * Create new apartment (managers only)
 */
router.post('/', authenticateUser, requireRole(['manager']), async (req: Request, res: Response) => {
  try {
    const { name, address } = req.body;

    if (!name || !address) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Name and address are required'
      });
    }

    const apartment = await apartmentQueries.create({
      name: name.trim(),
      address: address.trim()
    });

    res.status(201).json({
      message: 'Apartment created successfully',
      apartment
    });
  } catch (error) {
    console.error('Error creating apartment:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to create apartment'
    });
  }
});

/**
 * PUT /api/apartments/:id
 * Update apartment (managers only)
 */
router.put('/:id', authenticateUser, requireRole(['manager']), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, address } = req.body;

    if (!name && !address) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'At least one field (name or address) is required'
      });
    }

    const updateData: any = {};
    if (name) updateData.name = name.trim();
    if (address) updateData.address = address.trim();

    const apartment = await apartmentQueries.update(id, updateData);

    res.json({
      message: 'Apartment updated successfully',
      apartment
    });
  } catch (error) {
    console.error('Error updating apartment:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to update apartment'
    });
  }
});

/**
 * DELETE /api/apartments/:id
 * Delete apartment (managers only)
 */
router.delete('/:id', authenticateUser, requireRole(['manager']), async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    await apartmentQueries.delete(id);

    res.json({
      message: 'Apartment deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting apartment:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to delete apartment'
    });
  }
});

export default router;