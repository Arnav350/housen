# Supabase Authentication Setup Guide

This guide walks through setting up Supabase authentication for the Housen app.

## Step 1: Create Supabase Project

### 1.1 Initial Setup
1. Go to [supabase.com](https://supabase.com)
2. Click "Start your project" or "New Project"
3. Sign up/login with GitHub (recommended)
4. Create a new organization if needed

### 1.2 Project Configuration
Fill in the project details:
- **Organization**: Choose your organization
- **Project Name**: `housen-app`
- **Database Password**: Create a strong password (save this!)
- **Region**: Choose the region closest to your users
- **Pricing Plan**: Start with Free tier

Click "Create new project" and wait 2-3 minutes for initialization.

## Step 2: Enable Email/Password Authentication

### 2.1 Navigate to Authentication Settings
1. In your Supabase dashboard, go to **Authentication** → **Settings**
2. Under "Auth Providers", find **Email**
3. Ensure "Enable email confirmations" is **ON** (default)

### 2.2 Configure Email Settings
Under **SMTP Settings**:
- For development: Leave as default (Supabase will use their SMTP)
- For production: Configure your own SMTP provider (optional)

**Default settings work fine for development and testing.**

## Step 3: Set Up Email Confirmation and Password Reset

### 3.1 Email Templates
1. Go to **Authentication** → **Email Templates**
2. Review and customize these templates if needed:
   - **Confirm signup**: Sent when users register
   - **Reset password**: Sent when users request password reset
   - **Magic link**: For passwordless login (optional)

### 3.2 Site URL Configuration
1. Go to **Authentication** → **Settings**
2. Under **Site URL**, set:
   - Development: `http://localhost:19006` (Expo dev server)
   - Production: Your deployed frontend URL
3. Under **Redirect URLs**, add:
   - `http://localhost:19006/**` (for development)
   - `https://your-app-domain.com/**` (for production)

## Step 4: Run Database Schema

### 4.1 Create Database Tables
1. Go to **SQL Editor** in your Supabase dashboard
2. Click "New query"
3. Copy the entire contents from `backend/src/database/schema.sql`
4. Paste into the SQL editor
5. Click **RUN** to execute

You should see output confirming all tables were created successfully.

### 4.2 Verify Tables Created
1. Go to **Table Editor**
2. You should see these tables:
   - `students`
   - `apartments`
   - `floor_plans`
   - `discount_tiers`
   - `pledges`
   - `referral_codes`
   - `schema_migrations`

## Step 5: Configure Row Level Security Policies

### 5.1 Verify RLS is Enabled
1. Go to **Table Editor**
2. For each table, click the table name
3. Go to **Settings** tab
4. Ensure "Enable Row Level Security" is **ON**

### 5.2 Verify Policies Exist
1. Go to **Authentication** → **Policies**
2. You should see policies for each table
3. Key policies to verify:
   - Students can only view/update their own records
   - Public read access for apartments and floor plans
   - Managers can manage all apartment data

## Step 6: Get API Credentials

### 6.1 Copy Project URL and Keys
1. Go to **Settings** → **API**
2. Copy these values (you'll need them for environment variables):
   - **Project URL** (starts with `https://`)
   - **anon public** key (for frontend)
   - **service_role secret** key (for backend)

### 6.2 Update Environment Variables

**Backend (.env)**:
```bash
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ0eXAiOiJKV1QiLCJhbGc...
```

**Frontend (.env)**:
```bash
EXPO_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJ0eXAiOiJKV1QiLCJhbGc...
```

## Step 7: Test Authentication Setup

### 7.1 Test Backend Connection
```bash
cd backend
npm run dev
```
You should see:
```
✅ Supabase client configured successfully
📡 Connected to: https://your-project.supabase.co
🚀 Server running on port 5000
```

### 7.2 Test Database Connection
1. Check server logs for database health status
2. If tables aren't found, run migrations:
```bash
cd backend
npm run migrate
```

### 7.3 Test Frontend Connection
```bash
cd frontend
npm start
```
- Choose "Run on web"
- App should load without errors
- Check browser console for Supabase connection confirmation

## Step 8: Optional OAuth Providers

### 8.1 Google OAuth (Optional)
If you want Google sign-in:
1. Go to **Authentication** → **Settings**
2. Under "Auth Providers", find **Google**
3. Toggle **ON**
4. Add your Google OAuth credentials:
   - Client ID
   - Client Secret
5. Add redirect URLs in Google Console

### 8.2 GitHub OAuth (Optional)
Similar process for GitHub authentication.

**Note**: OAuth providers are optional for the MVP. Email/password authentication is sufficient.

## Troubleshooting

### Common Issues

**1. Tables not found**
- Solution: Run the schema SQL in Supabase SQL Editor
- Check Table Editor to verify tables exist

**2. Authentication errors**
- Check Site URL and Redirect URLs are configured correctly
- Verify environment variables are set correctly

**3. RLS policy errors**
- Ensure RLS is enabled on all tables
- Check policy syntax in Authentication → Policies

**4. Connection errors**
- Verify Project URL and API keys are correct
- Check network connectivity

### Testing Authentication

**Manual Test in Supabase**:
1. Go to **Authentication** → **Users**
2. Click "Add user" to create a test user
3. Verify user appears in the table
4. Check that user is also created in `students` table

**Frontend Test**:
- Try registering a new user through the app
- Check that user appears in Authentication → Users
- Verify profile is created in students table

## Next Steps

Once Supabase is configured:
1. Test user registration and login
2. Proceed to backend auth integration (Phase 2.2)
3. Implement frontend auth screens (Phase 2.3)

## Security Notes

- Never commit your service role key to version control
- Use environment variables for all sensitive credentials
- The anon key is safe to use in frontend code
- Enable email confirmation for production
- Consider implementing rate limiting for auth endpoints