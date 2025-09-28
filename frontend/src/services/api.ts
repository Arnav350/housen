import { supabase } from './supabase';
import {
  Apartment,
  FloorPlan,
  DiscountTier,
  Pledge,
  ReferralCode,
  Student
} from '../types';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000/api';

// Re-export types for convenience
export type {
  Apartment,
  FloorPlan,
  DiscountTier,
  Pledge,
  ReferralCode,
  Student
};

// API helper function to get auth headers
async function getAuthHeaders() {
  const { data: { session } } = await supabase.auth.getSession();

  if (!session?.access_token) {
    throw new Error('No authentication token available');
  }

  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${session.access_token}`
  };
}

// Generic API call function
async function apiCall(endpoint: string, options: RequestInit = {}) {
  const url = `${API_BASE_URL}${endpoint}`;

  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      }
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || `HTTP ${response.status}: ${response.statusText}`);
    }

    return data;
  } catch (error) {
    console.error(`API call failed for ${endpoint}:`, error);
    throw error;
  }
}

// Authenticated API call
async function authenticatedApiCall(endpoint: string, options: RequestInit = {}) {
  const headers = await getAuthHeaders();

  return apiCall(endpoint, {
    ...options,
    headers: {
      ...headers,
      ...options.headers
    }
  });
}

// Apartment API
export const apartmentApi = {
  // Get all apartments
  async getAll(): Promise<{ apartments: Apartment[] }> {
    return apiCall('/apartments');
  },

  // Get apartment by ID
  async getById(id: string): Promise<Apartment> {
    return apiCall(`/apartments/${id}`);
  },

  // Create apartment (managers only)
  async create(data: { name: string; address: string }): Promise<{ apartment: Apartment }> {
    return authenticatedApiCall('/apartments', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  // Update apartment (managers only)
  async update(id: string, data: Partial<{ name: string; address: string }>): Promise<{ apartment: Apartment }> {
    return authenticatedApiCall(`/apartments/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  },

  // Delete apartment (managers only)
  async delete(id: string): Promise<void> {
    return authenticatedApiCall(`/apartments/${id}`, {
      method: 'DELETE'
    });
  }
};

// Floor Plan API
export const floorPlanApi = {
  // Get all floor plans
  async getAll(apartmentId?: string): Promise<{ floor_plans: FloorPlan[] }> {
    const query = apartmentId ? `?apartment_id=${apartmentId}` : '';
    return apiCall(`/floor-plans${query}`);
  },

  // Get floor plan by ID
  async getById(id: string): Promise<FloorPlan> {
    return apiCall(`/floor-plans/${id}`);
  },

  // Create floor plan (managers only)
  async create(data: {
    apartment_id: string;
    name: string;
    base_rent: number;
    bedrooms: number;
    bathrooms: number;
  }): Promise<{ floor_plan: FloorPlan }> {
    return authenticatedApiCall('/floor-plans', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  // Add discount tier (managers only)
  async addDiscountTier(floorPlanId: string, data: {
    min_pledges: number;
    discount_percentage: number;
  }): Promise<{ discount_tier: DiscountTier }> {
    return authenticatedApiCall(`/floor-plans/${floorPlanId}/discount-tiers`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }
};

// Pledge API
export const pledgeApi = {
  // Get user's pledges
  async getMy(): Promise<{ pledges: Pledge[] }> {
    return authenticatedApiCall('/pledges');
  },

  // Get pledges for floor plan
  async getByFloorPlan(floorPlanId: string): Promise<{ pledges: Pledge[] }> {
    return authenticatedApiCall(`/pledges?floor_plan_id=${floorPlanId}`);
  },

  // Create pledge
  async create(floorPlanId: string): Promise<{
    pledge: Pledge;
    pledge_count: number;
    newly_unlocked_tiers: DiscountTier[];
    generated_referral_codes: ReferralCode[];
  }> {
    return authenticatedApiCall('/pledges', {
      method: 'POST',
      body: JSON.stringify({ floor_plan_id: floorPlanId })
    });
  },

  // Update pledge status
  async updateStatus(pledgeId: string, status: string): Promise<{ pledge: Pledge }> {
    return authenticatedApiCall(`/pledges/${pledgeId}`, {
      method: 'PUT',
      body: JSON.stringify({ status })
    });
  },

  // Delete pledge
  async delete(pledgeId: string): Promise<void> {
    return authenticatedApiCall(`/pledges/${pledgeId}`, {
      method: 'DELETE'
    });
  },

  // Get floor plan stats
  async getFloorPlanStats(floorPlanId: string): Promise<{
    floor_plan: any;
    pledge_count: number;
    pledges_by_status: any;
    current_discount: DiscountTier | null;
    next_tier: DiscountTier | null;
    progress_to_next_tier: any;
    discounted_rent: number;
  }> {
    return apiCall(`/pledges/floor-plan/${floorPlanId}/stats`);
  }
};

// Referral API
export const referralApi = {
  // Get referral codes for floor plan
  async getByFloorPlan(floorPlanId: string): Promise<{
    floor_plan: any;
    referral_codes: ReferralCode[];
  }> {
    return apiCall(`/referrals/codes/${floorPlanId}`);
  },

  // Validate referral code
  async validate(code: string): Promise<{
    valid: boolean;
    referral_code?: any;
    floor_plan?: FloorPlan;
    discount?: any;
    message: string;
  }> {
    return apiCall(`/referrals/validate/${code}`);
  },

  // Use referral code
  async use(code: string): Promise<{
    discount: any;
    floor_plan: FloorPlan;
    next_steps: string[];
  }> {
    return authenticatedApiCall(`/referrals/use/${code}`, {
      method: 'POST'
    });
  }
};

// Dashboard API (managers only)
export const dashboardApi = {
  // Get overview metrics
  async getOverview(): Promise<{
    metrics: any;
    pledge_breakdown: any;
    popular_apartments: any[];
    recent_activity: any;
  }> {
    return authenticatedApiCall('/dashboard/overview');
  },

  // Get apartment analytics
  async getApartmentAnalytics(apartmentId: string): Promise<{
    apartment: any;
    summary: any;
    floor_plan_analytics: any[];
  }> {
    return authenticatedApiCall(`/dashboard/apartments/${apartmentId}/analytics`);
  },

  // Get recent pledges
  async getRecentPledges(limit = 20, days = 7): Promise<{
    recent_pledges: Pledge[];
    summary: any;
  }> {
    return authenticatedApiCall(`/dashboard/pledges/recent?limit=${limit}&days=${days}`);
  },

  // Get active students
  async getActiveStudents(): Promise<{
    active_students: any[];
    summary: any;
  }> {
    return authenticatedApiCall('/dashboard/students/active');
  }
};

export default {
  apartmentApi,
  floorPlanApi,
  pledgeApi,
  referralApi,
  dashboardApi
};