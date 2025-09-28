-- Housen Database Schema
-- Student Housing Group-Buying Platform

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Students table
CREATE TABLE students (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  supabase_user_id UUID UNIQUE NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  role VARCHAR(20) DEFAULT 'student' CHECK (role IN ('student', 'manager')),
  created_at TIMESTAMP DEFAULT NOW()
);

-- Apartments table (buildings)
CREATE TABLE apartments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  address TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Floor plans table (specific unit types within apartments)
CREATE TABLE floor_plans (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  apartment_id UUID REFERENCES apartments(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL, -- e.g., '1BR Standard', '2BR Premium'
  base_rent DECIMAL(10,2) NOT NULL,
  bedrooms INTEGER NOT NULL,
  bathrooms DECIMAL(3,1) NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Discount tiers table (thresholds for discounts per floor plan)
CREATE TABLE discount_tiers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  floor_plan_id UUID REFERENCES floor_plans(id) ON DELETE CASCADE,
  min_pledges INTEGER NOT NULL,
  discount_percentage DECIMAL(5,2) NOT NULL
);

-- Student pledges table (students pledge to specific floor plans)
CREATE TABLE pledges (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID REFERENCES students(id) ON DELETE CASCADE,
  floor_plan_id UUID REFERENCES floor_plans(id) ON DELETE CASCADE,
  status VARCHAR(20) DEFAULT 'active',
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(student_id, floor_plan_id)
);

-- Referral codes table (generated when discount thresholds are met)
CREATE TABLE referral_codes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  floor_plan_id UUID REFERENCES floor_plans(id) ON DELETE CASCADE,
  code VARCHAR(50) UNIQUE NOT NULL,
  tier_id UUID REFERENCES discount_tiers(id) ON DELETE CASCADE,
  generated_at TIMESTAMP DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_students_supabase_user_id ON students(supabase_user_id);
CREATE INDEX idx_students_email ON students(email);
CREATE INDEX idx_floor_plans_apartment_id ON floor_plans(apartment_id);
CREATE INDEX idx_pledges_student_id ON pledges(student_id);
CREATE INDEX idx_pledges_floor_plan_id ON pledges(floor_plan_id);
CREATE INDEX idx_pledges_status ON pledges(status);
CREATE INDEX idx_discount_tiers_floor_plan_id ON discount_tiers(floor_plan_id);
CREATE INDEX idx_referral_codes_floor_plan_id ON referral_codes(floor_plan_id);
CREATE INDEX idx_referral_codes_code ON referral_codes(code);

-- Row Level Security (RLS) Policies
-- Enable RLS on all tables
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE apartments ENABLE ROW LEVEL SECURITY;
ALTER TABLE floor_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE discount_tiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE pledges ENABLE ROW LEVEL SECURITY;
ALTER TABLE referral_codes ENABLE ROW LEVEL SECURITY;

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