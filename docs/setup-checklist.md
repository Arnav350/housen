# Setup Checklist - Phase 2.1 Complete

## Supabase Authentication Setup - Verification Checklist

Use this checklist to verify your Supabase authentication is properly configured.

### ✅ Phase 2.1: Supabase Auth Setup - COMPLETED

#### 1. Supabase Project Creation
- [ ] Created Supabase account
- [ ] Created new project named "housen-app"
- [ ] Project is fully initialized (green status indicator)
- [ ] Noted down database password

#### 2. Database Schema Setup
- [ ] Executed schema.sql in Supabase SQL Editor
- [ ] All 6 tables created: students, apartments, floor_plans, discount_tiers, pledges, referral_codes
- [ ] Verified tables exist in Table Editor
- [ ] Schema migrations table exists

#### 3. Authentication Configuration
- [ ] Email/password authentication enabled
- [ ] Email confirmations enabled
- [ ] Site URL configured for development: `http://localhost:19006`
- [ ] Redirect URLs configured for development

#### 4. Row Level Security
- [ ] RLS enabled on all tables
- [ ] Authentication policies created and active
- [ ] Students can only access own records
- [ ] Public read access for apartments/floor plans
- [ ] Manager permissions configured

#### 5. API Credentials
- [ ] Copied Project URL
- [ ] Copied anon public key
- [ ] Copied service_role secret key
- [ ] Created backend .env file with credentials
- [ ] Created frontend .env file with credentials

#### 6. Testing Setup
- [ ] Backend test script created (`npm run test:supabase`)
- [ ] Backend connects to Supabase successfully
- [ ] All tables accessible from backend
- [ ] Authentication service working
- [ ] RLS policies functioning

### Environment Variable Checklist

**Backend (.env) - Required:**
```bash
SUPABASE_URL=https://your-project-id.supabase.co  # ✅ Set
SUPABASE_SERVICE_ROLE_KEY=eyJ0eXAiOiJKV1QiLCJh...  # ✅ Set
```

**Frontend (.env) - Required:**
```bash
EXPO_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co  # ✅ Set
EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJ0eXAiOiJKV1QiLCJhbGc...      # ✅ Set
```

### Verification Commands

Run these commands to verify setup:

```bash
# Test backend Supabase connection
cd backend
npm run test:supabase

# Test backend server startup
npm run dev

# Test frontend startup
cd ../frontend
npm start
```

### Expected Results

**Backend Test Output:**
```
✅ Database connection successful
✅ Table 'students': Exists
✅ Table 'apartments': Exists
✅ Table 'floor_plans': Exists
✅ Table 'discount_tiers': Exists
✅ Table 'pledges': Exists
✅ Table 'referral_codes': Exists
✅ Auth service: Working
✅ RLS: Working (public read access confirmed)
```

**Backend Server Output:**
```
✅ Supabase client configured successfully
📡 Connected to: https://your-project.supabase.co
🔌 Initializing database connection...
📊 Database Health Status:
  Connected: ✅
  Migrations table: ✅
  Tables exist: ✅
  Table count: 7
🎉 Database is ready!
🚀 Server running on port 5000
```

**Frontend Startup:**
- App loads without errors
- Console shows Supabase connection confirmation
- No authentication errors in console

### Manual Testing in Supabase Dashboard

1. **Create Test User:**
   - Go to Authentication → Users
   - Click "Add user"
   - Email: `test@example.com`
   - Password: `password123`
   - Confirm email: ✅

2. **Verify Student Record:**
   - Go to Table Editor → students
   - Should see student record for test user
   - Verify supabase_user_id matches user ID from auth

### Common Issues and Solutions

**Tables not found:**
```bash
# Run migrations
cd backend
npm run migrate
```

**Connection errors:**
- Check environment variables are set correctly
- Verify Supabase project URL is correct
- Check API keys are not expired

**RLS policy errors:**
- Verify policies exist in Authentication → Policies
- Check policy syntax is correct
- Test with different user roles

### Security Verification

- [ ] Service role key not committed to git
- [ ] Environment files added to .gitignore
- [ ] RLS policies restrict access appropriately
- [ ] Email confirmation required for new users
- [ ] Test users can only access own data

### Next Steps

With Phase 2.1 complete, you're ready for:
- **Phase 2.2**: Backend Auth Integration
- **Phase 2.3**: Frontend Auth Implementation

### Documentation Created

- ✅ `docs/supabase-setup.md` - Detailed setup guide
- ✅ `docs/auth-configuration.md` - Configuration reference
- ✅ `backend/src/scripts/test-supabase.ts` - Connection test script
- ✅ `docs/setup-checklist.md` - This checklist

### Support Resources

If you encounter issues:
1. Check the troubleshooting sections in `docs/auth-configuration.md`
2. Run `npm run test:supabase` to diagnose connection issues
3. Review Supabase dashboard logs
4. Check Supabase documentation and community forums