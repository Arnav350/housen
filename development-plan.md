# Student Housing Group-Buying Platform - Complete Development Plan

## Project Overview

Building a full-stack student housing group-buying platform where students can
pledge interest in apartments, unlock tiered discounts based on group size, and
apartments can track student engagement through a dedicated dashboard.

## Technology Stack

- **Frontend**: React Native Web + Expo (cross-platform)
- **Backend**: Node.js + Express
- **Database**: PostgreSQL (Supabase for easy setup)
- **Authentication**: Supabase Auth

## Project Structure

```
housen/
├── frontend/                 # React Native Web + Expo app
│   ├── src/
│   │   ├── components/       # Reusable UI components
│   │   ├── screens/          # App screens
│   │   ├── services/         # API calls, auth
│   │   ├── utils/            # Helper functions
│   │   └── types/            # TypeScript type definitions
│   ├── app.json              # Expo configuration
│   ├── package.json
│   └── tsconfig.json
├── backend/                  # Node.js + Express API
│   ├── src/
│   │   ├── controllers/      # Route handlers
│   │   ├── middleware/       # Auth, validation middleware
│   │   ├── models/           # Database models
│   │   ├── routes/           # API route definitions
│   │   ├── services/         # Business logic
│   │   └── utils/            # Helper functions
│   ├── package.json
│   └── server.js
├── shared/                   # Shared types and utilities
└── docs/                     # Documentation
```

## Development Steps

### Phase 1: Project Setup and Configuration

#### 1.1 Initialize Project Structure

- Create root directory structure
- Initialize Git repository
- Set up `.gitignore` files for Node.js and React Native

#### 1.2 Backend Setup

- Initialize Node.js project with Express
- Install dependencies: `express`, `cors`, `dotenv`, `@supabase/supabase-js`
- Install dev dependencies: `nodemon`, `@types/node`, `typescript`
- Configure TypeScript
- Set up basic Express server with CORS
- Configure Supabase client with project URL and service key

#### 1.3 Database Setup

- Design database schema (students, apartments, floor_plans, pledges,
  referral_codes)
- Set up Supabase project or local PostgreSQL
- Create database migration scripts
- Set up connection pooling and query helpers

#### 1.4 Frontend Setup

- Initialize Expo React Native Web project
- Install dependencies: `expo`, `@expo/vector-icons`, `react-navigation`,
  `@supabase/supabase-js`, `react-hook-form`
- Configure TypeScript for React Native
- Set up navigation structure
- Configure Supabase client with project URL and anon key

### Phase 2: Supabase Authentication System

#### 2.1 Supabase Auth Setup

- Create Supabase project and configure authentication
- Enable email/password authentication
- Set up email confirmation and password reset
- Configure authentication policies and RLS (Row Level Security)
- Set up OAuth providers if needed (Google, GitHub, etc.)

#### 2.2 Backend Auth Integration

- Install Supabase client: `@supabase/supabase-js`
- Create middleware to verify Supabase JWT tokens
- Set up user session management
- Create protected route middleware
- Implement role-based access control using Supabase user metadata

#### 2.3 Frontend Auth Implementation

- Install Supabase client for React Native
- Create login/signup screens with Supabase auth methods
- Implement Supabase session management
- Set up protected routes with auth context
- Create user profile management screens
- Handle authentication state changes
- Implement password reset and email verification flows

### Phase 3: Core Data Models and API

#### 3.1 Database Schema Implementation

```sql
-- Students table
CREATE TABLE students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supabase_user_id UUID UNIQUE NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  role VARCHAR(20) DEFAULT 'student' CHECK (role IN ('student', 'manager')),
  created_at TIMESTAMP DEFAULT NOW()
);

-- Apartments table
CREATE TABLE apartments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  address TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Floor plans table
CREATE TABLE floor_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  apartment_id UUID REFERENCES apartments(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL, -- e.g., '1BR Standard', '2BR Premium'
  base_rent DECIMAL(10,2) NOT NULL,
  bedrooms INTEGER NOT NULL,
  bathrooms DECIMAL(3,1) NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Discount tiers table
CREATE TABLE discount_tiers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  floor_plan_id UUID REFERENCES floor_plans(id) ON DELETE CASCADE,
  min_pledges INTEGER NOT NULL,
  discount_percentage DECIMAL(5,2) NOT NULL
);

-- Student pledges table
CREATE TABLE pledges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID REFERENCES students(id) ON DELETE CASCADE,
  floor_plan_id UUID REFERENCES floor_plans(id) ON DELETE CASCADE,
  status VARCHAR(20) DEFAULT 'active',
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(student_id, floor_plan_id)
);

-- Referral codes table
CREATE TABLE referral_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  floor_plan_id UUID REFERENCES floor_plans(id) ON DELETE CASCADE,
  code VARCHAR(50) UNIQUE NOT NULL,
  tier_id UUID REFERENCES discount_tiers(id) ON DELETE CASCADE,
  generated_at TIMESTAMP DEFAULT NOW()
);


```

#### 3.2 API Endpoints Design

- **Authentication Routes**: `/api/auth/profile` (user profile management,
  Supabase handles login/register)
- **Apartment Routes**: `/api/apartments` (GET, POST), `/api/apartments/:id`
  (GET, PUT, DELETE)
- **Floor Plan Routes**: `/api/floor-plans` (GET, POST), `/api/floor-plans/:id`
  (GET, PUT, DELETE)
- **Pledge Routes**: `/api/pledges` (GET, POST), `/api/pledges/:id` (PUT,
  DELETE)
- **Dashboard Routes**: `/api/dashboard/apartments/:id/stats`,
  `/api/dashboard/pledges`
- **Referral Routes**: `/api/referrals/generate`,
  `/api/referrals/validate/:code`

#### 3.3 Backend Controllers Implementation

- **Auth controller**: User profile synchronization with Supabase auth
- **Student controller**: Profile management, account settings
- **Apartment controller**: CRUD operations, search/filter
- **Floor Plan controller**: CRUD operations for floor plans within apartments
- **Pledge controller**: Create, update, cancel pledges
- **Referral controller**: Generate codes, validate, track usage
- **Dashboard controller**: Apartment metrics, pledge analytics

### Phase 4: Frontend Core Features

#### 4.1 Student App Screens

- **Home Screen**: Featured apartments, search functionality
- **Apartment List**: Filterable list with progress bars
- **Apartment Detail**: Full apartment info, pledge button, progress
  visualization
- **Pledge Management**: User's active pledges, referral codes
- **Profile**: User settings

#### 4.2 UI Components

- **ProgressBar**: Visual representation of pledge progress toward discounts
- **ApartmentCard**: Apartment listing with key info and progress
- **PledgeButton**: Interactive button showing pledge status
- **DiscountBadge**: Visual indicator of available/unlocked discounts
- **ReferralCode**: Shareable referral code component

#### 4.3 State Management

- React Context for authentication state (Supabase session management)
- Local state for apartment data, pledges, user preferences
- AsyncStorage for offline data persistence

### Phase 5: Business Logic Implementation

#### 5.1 Pledge Management System

```javascript
// Pledge creation logic
const createPledge = async (studentId, apartmentId, preferences) => {
  // Validate student eligibility
  // Check for existing pledges
  // Create new pledge record
  // Check if new threshold is reached
  // Generate referral codes if threshold met
};
```

#### 5.2 Threshold Monitoring

```javascript
// Real-time threshold checking
const checkThresholds = async apartmentId => {
  // Count active pledges for apartment
  // Compare against discount tiers
  // Generate referral codes for reached tiers
  // Update apartment progress metrics
};
```

#### 5.3 Referral Code System

```javascript
// Referral code generation
const generateReferralCode = (apartmentId, tierId) => {
  // Create unique, memorable code
  // Set expiration date
  // Link to specific discount tier
  // Track usage limits
};
```

### Phase 6: Apartment Dashboard

#### 6.1 Dashboard Features

- **Property Overview**: List of managed apartments with key metrics
- **Pledge Analytics**: Charts showing pledge progression over time
- **Threshold Management**: Set and modify discount tiers
- **Student Communication**: Message pledged students
- **Referral Tracking**: Monitor referral code usage and conversions

#### 6.2 Dashboard Components

- **MetricsCards**: Key performance indicators
- **PledgeChart**: Visual representation of pledge data
- **TierManager**: Interface for setting discount thresholds
- **StudentTable**: List of pledged students with contact info

## File Generation Order

1. **Setup Files**: `package.json`, `tsconfig.json`, `.env.example`,
   `.gitignore`
2. **Database**: Schema files, migration scripts, connection setup
3. **Backend Core**: Server setup, middleware, basic routes
4. **Authentication**: Auth middleware, user routes, Firebase integration
5. **Data Models**: Database models, type definitions
6. **API Controllers**: All CRUD operations and business logic
7. **Frontend Setup**: Expo configuration, navigation setup
8. **UI Components**: Reusable components library
9. **Screens**: All app screens with navigation
10. **Services**: API integration, authentication services
11. **Business Logic**: Pledge management, threshold checking, referral
    generation
12. **Dashboard**: Apartment management interface

## Naming Conventions

### Database

- Tables: `snake_case` (students, apartment_pledges)
- Columns: `snake_case` (created_at, student_id)
- Primary Keys: `id` (UUID)
- Foreign Keys: `{table}_id` (student_id, apartment_id)

### Backend (Node.js)

- Files: `kebab-case` (student-controller.js, pledge-service.js)
- Functions: `camelCase` (createPledge, checkThresholds)
- Classes: `PascalCase` (StudentController, PledgeService)
- Constants: `UPPER_SNAKE_CASE` (API_BASE_URL, MAX_PLEDGES)

### Frontend (React Native)

- Components: `PascalCase` (ApartmentCard, ProgressBar)
- Files: `PascalCase` (ApartmentCard.tsx, HomeScreen.tsx)
- Props/State: `camelCase` (apartmentData, isLoading)
- Screens: `{Name}Screen` (HomeScreen, ProfileScreen)

### API Routes

- RESTful naming: `/api/resource` or `/api/resource/:id`
- Nested resources: `/api/apartments/:apartmentId/pledges`
- Actions: `/api/resource/:id/action` (`/api/pledges/:id/cancel`)

This comprehensive plan provides the complete roadmap for building the student
housing group-buying platform, with detailed technical specifications,
implementation steps, and coding standards to ensure consistent development
across all components.
