-- Migration: 003_rls_policies.sql
-- Description: Set up Row Level Security policies
-- Created: 2024-09-25

-- Enable RLS on all tables
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE apartments ENABLE ROW LEVEL SECURITY;
ALTER TABLE floor_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE discount_tiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE pledges ENABLE ROW LEVEL SECURITY;
ALTER TABLE referral_codes ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist (for rerunning migration)
DROP POLICY IF EXISTS "Students can view own profile" ON students;
DROP POLICY IF EXISTS "Students can update own profile" ON students;
DROP POLICY IF EXISTS "Anyone can view apartments" ON apartments;
DROP POLICY IF EXISTS "Anyone can view floor plans" ON floor_plans;
DROP POLICY IF EXISTS "Anyone can view discount tiers" ON discount_tiers;
DROP POLICY IF EXISTS "Students can view own pledges" ON pledges;
DROP POLICY IF EXISTS "Students can create own pledges" ON pledges;
DROP POLICY IF EXISTS "Students can update own pledges" ON pledges;
DROP POLICY IF EXISTS "Managers can view all pledges" ON pledges;
DROP POLICY IF EXISTS "Anyone can view referral codes" ON referral_codes;
DROP POLICY IF EXISTS "Managers can manage apartments" ON apartments;
DROP POLICY IF EXISTS "Managers can manage floor plans" ON floor_plans;
DROP POLICY IF EXISTS "Managers can manage discount tiers" ON discount_tiers;
DROP POLICY IF EXISTS "Managers can manage referral codes" ON referral_codes;

-- Students can only read/update their own records
CREATE POLICY "Students can view own profile" ON students
  FOR SELECT USING (supabase_user_id = auth.uid());

CREATE POLICY "Students can update own profile" ON students
  FOR UPDATE USING (supabase_user_id = auth.uid());

-- Public read access for apartments and floor plans
CREATE POLICY "Anyone can view apartments" ON apartments
  FOR SELECT USING (true);

CREATE POLICY "Anyone can view floor plans" ON floor_plans
  FOR SELECT USING (true);

CREATE POLICY "Anyone can view discount tiers" ON discount_tiers
  FOR SELECT USING (true);

-- Pledges: students can manage their own, managers can view all
CREATE POLICY "Students can view own pledges" ON pledges
  FOR SELECT USING (
    student_id IN (
      SELECT id FROM students WHERE supabase_user_id = auth.uid()
    )
  );

CREATE POLICY "Students can create own pledges" ON pledges
  FOR INSERT WITH CHECK (
    student_id IN (
      SELECT id FROM students WHERE supabase_user_id = auth.uid()
    )
  );

CREATE POLICY "Students can update own pledges" ON pledges
  FOR UPDATE USING (
    student_id IN (
      SELECT id FROM students WHERE supabase_user_id = auth.uid()
    )
  );

CREATE POLICY "Managers can view all pledges" ON pledges
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM students
      WHERE supabase_user_id = auth.uid() AND role = 'manager'
    )
  );

-- Referral codes: public read access
CREATE POLICY "Anyone can view referral codes" ON referral_codes
  FOR SELECT USING (true);

-- Manager policies for apartment management
CREATE POLICY "Managers can manage apartments" ON apartments
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM students
      WHERE supabase_user_id = auth.uid() AND role = 'manager'
    )
  );

CREATE POLICY "Managers can manage floor plans" ON floor_plans
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM students
      WHERE supabase_user_id = auth.uid() AND role = 'manager'
    )
  );

CREATE POLICY "Managers can manage discount tiers" ON discount_tiers
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM students
      WHERE supabase_user_id = auth.uid() AND role = 'manager'
    )
  );

CREATE POLICY "Managers can manage referral codes" ON referral_codes
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM students
      WHERE supabase_user_id = auth.uid() AND role = 'manager'
    )
  );

-- Record this migration
INSERT INTO schema_migrations (version) VALUES ('003_rls_policies')
ON CONFLICT (version) DO NOTHING;