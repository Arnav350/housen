# Database Setup Instructions

## Supabase Setup (Recommended for Production)

### 1. Create Supabase Project
1. Go to [supabase.com](https://supabase.com)
2. Sign up/login and click "New Project"
3. Fill in project details:
   - Organization: Choose or create
   - Project Name: `housen-app`
   - Database Password: Create a strong password
   - Region: Choose closest to your users
4. Click "Create new project" and wait for initialization

### 2. Run Database Schema
1. Navigate to the SQL Editor in your Supabase dashboard
2. Copy the contents of `schema.sql`
3. Paste into a new SQL query
4. Click "RUN" to execute the schema

### 3. Get API Credentials
1. Go to Settings > API in your Supabase dashboard
2. Copy the following values:
   - Project URL
   - `anon` `public` key (for frontend)
   - `service_role` `secret` key (for backend)

### 4. Update Environment Variables
1. Copy `backend/.env.example` to `backend/.env`
2. Fill in your Supabase credentials:
   ```
   SUPABASE_URL=https://your-project-id.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here
   ```

## Local PostgreSQL Setup (Alternative for Development)

### 1. Install PostgreSQL
- **Windows**: Download from [postgresql.org](https://www.postgresql.org/download/windows/)
- **macOS**: `brew install postgresql`
- **Linux**: `sudo apt-get install postgresql postgresql-contrib`

### 2. Create Database
```bash
# Connect to PostgreSQL
psql -U postgres

# Create database
CREATE DATABASE housen_db;

# Connect to the database
\c housen_db;

# Run the schema (copy contents of schema.sql)
```

### 3. Update Environment Variables for Local Setup
```
SUPABASE_URL=postgresql://username:password@localhost:5432/housen_db
SUPABASE_SERVICE_ROLE_KEY=not_used_for_local
```

## Verification

### Test Database Connection
Run the following command from the backend directory:
```bash
npm run dev
```

You should see:
```
✅ Supabase client configured successfully
📡 Connected to: https://your-project.supabase.co
🚀 Server running on port 5000
```

### Verify Tables Created
In Supabase dashboard or your PostgreSQL client:
```sql
-- Check if all tables exist
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public';

-- Should show: students, apartments, floor_plans, discount_tiers, pledges, referral_codes
```

## Next Steps

After completing database setup:
1. Test the connection by running the backend server
2. Verify all tables and indexes were created successfully
3. Test RLS policies are working (optional)
4. Proceed to frontend setup