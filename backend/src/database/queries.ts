import { supabase } from '../config/supabase';

/**
 * Database query helper functions
 * Provides reusable database operations with proper error handling
 */

// Student queries
export const studentQueries = {
  /**
   * Create a new student record
   */
  async create(data: {
    supabase_user_id: string;
    email: string;
    full_name: string;
    role?: 'student' | 'manager';
  }) {
    const { data: student, error } = await supabase
      .from('students')
      .insert({
        supabase_user_id: data.supabase_user_id,
        email: data.email,
        full_name: data.full_name,
        role: data.role || 'student'
      })
      .select()
      .single();

    if (error) throw error;
    return student;
  },

  /**
   * Find student by Supabase user ID
   */
  async findBySupabaseUserId(supabaseUserId: string) {
    const { data, error } = await supabase
      .from('students')
      .select('*')
      .eq('supabase_user_id', supabaseUserId)
      .single();

    if (error && error.code !== 'PGRST116') throw error; // PGRST116 = not found
    return data;
  },

  /**
   * Find student by email
   */
  async findByEmail(email: string) {
    const { data, error } = await supabase
      .from('students')
      .select('*')
      .eq('email', email)
      .single();

    if (error && error.code !== 'PGRST116') throw error;
    return data;
  },

  /**
   * Update student profile
   */
  async update(id: string, data: Partial<{
    full_name: string;
    role: 'student' | 'manager';
  }>) {
    const { data: student, error } = await supabase
      .from('students')
      .update(data)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return student;
  }
};

// Apartment queries
export const apartmentQueries = {
  /**
   * Create a new apartment
   */
  async create(data: { name: string; address: string }) {
    const { data: apartment, error } = await supabase
      .from('apartments')
      .insert(data)
      .select()
      .single();

    if (error) throw error;
    return apartment;
  },

  /**
   * Get all apartments
   */
  async findAll() {
    const { data, error } = await supabase
      .from('apartments')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  /**
   * Get apartment by ID with floor plans
   */
  async findByIdWithFloorPlans(id: string) {
    const { data, error } = await supabase
      .from('apartments')
      .select(`
        *,
        floor_plans (
          *,
          discount_tiers (*)
        )
      `)
      .eq('id', id)
      .single();

    if (error) throw error;
    return data;
  },

  /**
   * Update apartment
   */
  async update(id: string, data: Partial<{ name: string; address: string }>) {
    const { data: apartment, error } = await supabase
      .from('apartments')
      .update(data)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return apartment;
  },

  /**
   * Delete apartment
   */
  async delete(id: string) {
    const { error } = await supabase
      .from('apartments')
      .delete()
      .eq('id', id);

    if (error) throw error;
  }
};

// Floor plan queries
export const floorPlanQueries = {
  /**
   * Create a new floor plan
   */
  async create(data: {
    apartment_id: string;
    name: string;
    base_rent: number;
    bedrooms: number;
    bathrooms: number;
  }) {
    const { data: floorPlan, error } = await supabase
      .from('floor_plans')
      .insert(data)
      .select()
      .single();

    if (error) throw error;
    return floorPlan;
  },

  /**
   * Get all floor plans
   */
  async findAll() {
    const { data, error } = await supabase
      .from('floor_plans')
      .select(`
        *,
        discount_tiers (*),
        apartment:apartments (*)
      `)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  /**
   * Get floor plans by apartment ID
   */
  async findByApartmentId(apartmentId: string) {
    const { data, error } = await supabase
      .from('floor_plans')
      .select(`
        *,
        discount_tiers (*),
        apartment:apartments (*)
      `)
      .eq('apartment_id', apartmentId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  /**
   * Get floor plan by ID
   */
  async findById(id: string) {
    const { data, error } = await supabase
      .from('floor_plans')
      .select(`
        *,
        discount_tiers (*),
        apartment:apartments (*)
      `)
      .eq('id', id)
      .single();

    if (error) throw error;
    return data;
  },

  /**
   * Update floor plan
   */
  async update(id: string, data: Partial<{
    name: string;
    base_rent: number;
    bedrooms: number;
    bathrooms: number;
  }>) {
    const { data: floorPlan, error } = await supabase
      .from('floor_plans')
      .update(data)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return floorPlan;
  },

  /**
   * Delete floor plan
   */
  async delete(id: string) {
    const { error } = await supabase
      .from('floor_plans')
      .delete()
      .eq('id', id);

    if (error) throw error;
  }
};

// Pledge queries
export const pledgeQueries = {
  /**
   * Create a new pledge
   */
  async create(data: {
    student_id: string;
    floor_plan_id: string;
    status?: string;
  }) {
    const { data: pledge, error } = await supabase
      .from('pledges')
      .insert({
        student_id: data.student_id,
        floor_plan_id: data.floor_plan_id,
        status: data.status || 'active'
      })
      .select()
      .single();

    if (error) throw error;
    return pledge;
  },

  /**
   * Get all pledges (for managers)
   */
  async findAll() {
    const { data, error } = await supabase
      .from('pledges')
      .select(`
        *,
        student:students (*),
        floor_plan:floor_plans (
          *,
          apartment:apartments (*)
        )
      `)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  /**
   * Get pledges by student ID
   */
  async findByStudentId(studentId: string) {
    const { data, error } = await supabase
      .from('pledges')
      .select(`
        *,
        floor_plan:floor_plans (
          *,
          apartment:apartments (*)
        )
      `)
      .eq('student_id', studentId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  /**
   * Get pledges by floor plan ID
   */
  async findByFloorPlanId(floorPlanId: string) {
    const { data, error } = await supabase
      .from('pledges')
      .select(`
        *,
        student:students (*)
      `)
      .eq('floor_plan_id', floorPlanId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  /**
   * Count active pledges for a floor plan
   */
  async countActiveByFloorPlanId(floorPlanId: string): Promise<number> {
    const { count, error } = await supabase
      .from('pledges')
      .select('*', { count: 'exact', head: true })
      .eq('floor_plan_id', floorPlanId)
      .eq('status', 'active');

    if (error) throw error;
    return count || 0;
  },

  /**
   * Update pledge status
   */
  async updateStatus(id: string, status: string) {
    const { data: pledge, error } = await supabase
      .from('pledges')
      .update({ status })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return pledge;
  },

  /**
   * Delete pledge
   */
  async delete(id: string) {
    const { error } = await supabase
      .from('pledges')
      .delete()
      .eq('id', id);

    if (error) throw error;
  }
};

// Discount tier queries
export const discountTierQueries = {
  /**
   * Create a new discount tier
   */
  async create(data: {
    floor_plan_id: string;
    min_pledges: number;
    discount_percentage: number;
  }) {
    const { data: tier, error } = await supabase
      .from('discount_tiers')
      .insert(data)
      .select()
      .single();

    if (error) throw error;
    return tier;
  },

  /**
   * Get discount tiers by floor plan ID
   */
  async findByFloorPlanId(floorPlanId: string) {
    const { data, error } = await supabase
      .from('discount_tiers')
      .select('*')
      .eq('floor_plan_id', floorPlanId)
      .order('min_pledges', { ascending: true });

    if (error) throw error;
    return data || [];
  },

  /**
   * Update discount tier
   */
  async update(id: string, data: Partial<{
    min_pledges: number;
    discount_percentage: number;
  }>) {
    const { data: tier, error } = await supabase
      .from('discount_tiers')
      .update(data)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return tier;
  },

  /**
   * Delete discount tier
   */
  async delete(id: string) {
    const { error } = await supabase
      .from('discount_tiers')
      .delete()
      .eq('id', id);

    if (error) throw error;
  }
};

// Referral code queries
export const referralCodeQueries = {
  /**
   * Create a new referral code
   */
  async create(data: {
    floor_plan_id: string;
    code: string;
    tier_id: string;
  }) {
    const { data: referralCode, error } = await supabase
      .from('referral_codes')
      .insert(data)
      .select()
      .single();

    if (error) throw error;
    return referralCode;
  },

  /**
   * Find referral code by code string
   */
  async findByCode(code: string) {
    const { data, error } = await supabase
      .from('referral_codes')
      .select(`
        *,
        floor_plan:floor_plans (*),
        discount_tier:discount_tiers (*)
      `)
      .eq('code', code)
      .single();

    if (error && error.code !== 'PGRST116') throw error;
    return data;
  },

  /**
   * Get referral codes by floor plan ID
   */
  async findByFloorPlanId(floorPlanId: string) {
    const { data, error } = await supabase
      .from('referral_codes')
      .select(`
        *,
        discount_tier:discount_tiers (*)
      `)
      .eq('floor_plan_id', floorPlanId)
      .order('generated_at', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  /**
   * Delete referral code
   */
  async delete(id: string) {
    const { error } = await supabase
      .from('referral_codes')
      .delete()
      .eq('id', id);

    if (error) throw error;
  }
};

/**
 * Generic query helper for custom SQL
 */
export const customQuery = {
  /**
   * Execute raw SQL query
   */
  async execute(sql: string, params?: any[]) {
    const { data, error } = await supabase.rpc('exec_sql', {
      sql,
      params: params || []
    });

    if (error) throw error;
    return data;
  }
};