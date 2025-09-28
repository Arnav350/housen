-- Migration: 002_indexes.sql
-- Description: Add database indexes for performance
-- Created: 2024-09-25

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_students_supabase_user_id ON students(supabase_user_id);
CREATE INDEX IF NOT EXISTS idx_students_email ON students(email);
CREATE INDEX IF NOT EXISTS idx_floor_plans_apartment_id ON floor_plans(apartment_id);
CREATE INDEX IF NOT EXISTS idx_pledges_student_id ON pledges(student_id);
CREATE INDEX IF NOT EXISTS idx_pledges_floor_plan_id ON pledges(floor_plan_id);
CREATE INDEX IF NOT EXISTS idx_pledges_status ON pledges(status);
CREATE INDEX IF NOT EXISTS idx_discount_tiers_floor_plan_id ON discount_tiers(floor_plan_id);
CREATE INDEX IF NOT EXISTS idx_referral_codes_floor_plan_id ON referral_codes(floor_plan_id);
CREATE INDEX IF NOT EXISTS idx_referral_codes_code ON referral_codes(code);

-- Record this migration
INSERT INTO schema_migrations (version) VALUES ('002_indexes')
ON CONFLICT (version) DO NOTHING;