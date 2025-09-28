// Shared type definitions for the frontend application

export interface Student {
  id: string;
  supabase_user_id: string;
  email: string;
  full_name: string;
  role: 'student' | 'manager';
  created_at: string;
}

export interface Apartment {
  id: string;
  name: string;
  address: string;
  created_at: string;
  floor_plans?: FloorPlan[];
}

export interface FloorPlan {
  id: string;
  apartment_id: string;
  name: string;
  base_rent: number;
  bedrooms: number;
  bathrooms: number;
  created_at: string;
  pledge_count?: number;
  current_discount?: DiscountTier;
  next_tier?: DiscountTier;
  discounted_rent?: number;
  discount_tiers?: DiscountTier[];
  apartment?: Apartment;
  pledges?: Pledge[];
}

export interface DiscountTier {
  id: string;
  floor_plan_id: string;
  min_pledges: number;
  discount_percentage: number;
}

export interface Pledge {
  id: string;
  student_id: string;
  floor_plan_id: string;
  status: 'active' | 'cancelled' | 'converted';
  created_at: string;
  student?: Student;
  floor_plan?: FloorPlan;
}

export interface ReferralCode {
  id: string;
  floor_plan_id: string;
  code: string;
  tier_id: string;
  generated_at: string;
  floor_plan?: FloorPlan;
  discount_tier?: DiscountTier;
}

// API Response types
export interface ApiResponse<T> {
  data: T;
  error?: string;
  message?: string;
}

// Form types
export interface LoginFormData {
  email: string;
  password: string;
}

export interface SignupFormData {
  email: string;
  password: string;
  confirmPassword: string;
  fullName: string;
}

export interface PledgeFormData {
  floor_plan_id: string;
}