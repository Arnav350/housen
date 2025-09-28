-- Migration: 001_initial_schema.sql
-- Description: Create initial database schema for Housen app
-- Created: 2024-09-25

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Students table
CREATE TABLE IF NOT EXISTS students (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  supabase_user_id UUID UNIQUE NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  role VARCHAR(20) DEFAULT 'student' CHECK (role IN ('student', 'manager')),
  created_at TIMESTAMP DEFAULT NOW()
);

-- Apartments table (buildings)
CREATE TABLE IF NOT EXISTS apartments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  address TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Floor plans table (specific unit types within apartments)
CREATE TABLE IF NOT EXISTS floor_plans (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  apartment_id UUID REFERENCES apartments(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  base_rent DECIMAL(10,2) NOT NULL,
  bedrooms INTEGER NOT NULL,
  bathrooms DECIMAL(3,1) NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Discount tiers table (thresholds for discounts per floor plan)
CREATE TABLE IF NOT EXISTS discount_tiers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  floor_plan_id UUID REFERENCES floor_plans(id) ON DELETE CASCADE,
  min_pledges INTEGER NOT NULL,
  discount_percentage DECIMAL(5,2) NOT NULL
);

-- Student pledges table (students pledge to specific floor plans)
CREATE TABLE IF NOT EXISTS pledges (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID REFERENCES students(id) ON DELETE CASCADE,
  floor_plan_id UUID REFERENCES floor_plans(id) ON DELETE CASCADE,
  status VARCHAR(20) DEFAULT 'active',
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(student_id, floor_plan_id)
);

-- Referral codes table (generated when discount thresholds are met)
CREATE TABLE IF NOT EXISTS referral_codes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  floor_plan_id UUID REFERENCES floor_plans(id) ON DELETE CASCADE,
  code VARCHAR(50) UNIQUE NOT NULL,
  tier_id UUID REFERENCES discount_tiers(id) ON DELETE CASCADE,
  generated_at TIMESTAMP DEFAULT NOW()
);

-- Create migration tracking table
CREATE TABLE IF NOT EXISTS schema_migrations (
  version VARCHAR(255) PRIMARY KEY,
  applied_at TIMESTAMP DEFAULT NOW()
);

-- Record this migration
INSERT INTO schema_migrations (version) VALUES ('001_initial_schema')
ON CONFLICT (version) DO NOTHING;