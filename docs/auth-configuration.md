# Authentication Configuration Reference

This document provides detailed configuration options and settings for Supabase authentication in the Housen app.

## Environment Variables

### Backend (.env)
```bash
# Required for backend
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9...

# Optional backend settings
NODE_ENV=development
PORT=5000
CORS_ORIGIN=http://localhost:19006
```

### Frontend (.env)
```bash
# Required for frontend
EXPO_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9...

# Optional frontend settings
EXPO_PUBLIC_API_URL=http://localhost:5000
```

## Supabase Dashboard Configuration

### Authentication Settings

**Basic Settings** (Authentication → Settings):
- **Site URL**: `http://localhost:19006` (development) or your production URL
- **Redirect URLs**: Add all URLs where your app might redirect users
- **JWT Expiry**: Default 1 hour (adjust as needed)
- **Refresh Token Expiry**: Default 30 days

**Security Settings**:
- **Enable email confirmations**: ✅ Recommended for production
- **Enable phone confirmations**: ❌ Not needed for MVP
- **Enable custom SMTP**: ❌ Optional, Supabase SMTP works for development

### Email Templates

**Confirm Signup Template**:
- **Subject**: `Confirm your signup`
- **Body**: Use default template or customize
- **Redirect URL**: `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=signup`

**Reset Password Template**:
- **Subject**: `Reset your password`
- **Body**: Use default template or customize
- **Redirect URL**: `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery`

### Row Level Security Policies

Our application uses these RLS policies:

**Students Table**:
```sql
-- Users can view their own profile
CREATE POLICY "Students can view own profile" ON students
  FOR SELECT USING (supabase_user_id = auth.uid());

-- Users can update their own profile
CREATE POLICY "Students can update own profile" ON students
  FOR UPDATE USING (supabase_user_id = auth.uid());
```

**Public Data**:
```sql
-- Anyone can view apartments, floor plans, and discount tiers
CREATE POLICY "Anyone can view apartments" ON apartments
  FOR SELECT USING (true);

CREATE POLICY "Anyone can view floor plans" ON floor_plans
  FOR SELECT USING (true);

CREATE POLICY "Anyone can view discount tiers" ON discount_tiers
  FOR SELECT USING (true);
```

**Pledges Management**:
```sql
-- Students can manage their own pledges
CREATE POLICY "Students can view own pledges" ON pledges
  FOR SELECT USING (
    student_id IN (
      SELECT id FROM students WHERE supabase_user_id = auth.uid()
    )
  );

-- Managers can view all pledges
CREATE POLICY "Managers can view all pledges" ON pledges
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM students
      WHERE supabase_user_id = auth.uid() AND role = 'manager'
    )
  );
```

## Testing Authentication

### Backend Test Script
Run the Supabase connection test:
```bash
cd backend
npm run test:supabase
```

Expected output:
```
🧪 Testing Supabase connection...
📡 Project URL: https://your-project.supabase.co
🔑 Service Key: Set

1. Testing database connection...
✅ Database connection successful

2. Checking table existence...
✅ Table 'students': Exists
✅ Table 'apartments': Exists
✅ Table 'floor_plans': Exists
✅ Table 'discount_tiers': Exists
✅ Table 'pledges': Exists
✅ Table 'referral_codes': Exists

3. Testing authentication service...
✅ Auth service: Working

4. Testing Row Level Security...
✅ RLS: Working (public read access confirmed)

🎉 Supabase connection test completed!
```

### Manual Testing in Supabase Dashboard

1. **Create Test User**:
   - Go to Authentication → Users
   - Click "Add user"
   - Email: `test@housen.com`
   - Password: `testpassword123`
   - Email Confirm: ✅

2. **Verify User Creation**:
   - Check Users table shows the new user
   - Go to Table Editor → students
   - Verify a student record was created automatically

3. **Test Authentication Flow**:
   - Try logging in with the test user in your app
   - Verify token is generated and valid
   - Check that user session persists

## Security Best Practices

### API Keys
- **Never commit** service role keys to version control
- **Rotate keys** regularly in production
- **Use environment variables** for all sensitive data
- **Monitor usage** in Supabase dashboard

### Authentication Flow
- **Always verify email** in production
- **Implement rate limiting** for auth endpoints
- **Use HTTPS** in production
- **Validate user input** before database operations

### Row Level Security
- **Test all policies** with different user roles
- **Use least privilege principle** - give minimum required access
- **Monitor policy performance** - complex policies can slow queries
- **Document policy logic** for team understanding

### Production Considerations
- **Set up custom SMTP** for better email deliverability
- **Configure proper redirect URLs** for your domain
- **Enable logging and monitoring**
- **Set appropriate token expiry times**
- **Consider implementing 2FA** for sensitive operations

## Troubleshooting Common Issues

### Authentication Errors

**"Invalid JWT"**:
- Check that environment variables are set correctly
- Verify the JWT hasn't expired
- Ensure the service role key is correct

**"User not found"**:
- Check if user exists in Authentication → Users
- Verify the user's profile was created in students table
- Check RLS policies aren't blocking access

**"Permission denied"**:
- Review RLS policies for the affected table
- Check if user has the correct role
- Verify policy conditions are met

### Connection Issues

**"Failed to connect to Supabase"**:
- Check Project URL is correct
- Verify network connectivity
- Check Supabase service status

**"Database not found"**:
- Ensure database was created properly
- Check if migrations have been run
- Verify table schema matches expectations

### Email Issues

**"Email not sent"**:
- Check SMTP settings in Authentication → Settings
- Verify email templates are configured
- Check spam folder for test emails
- Review Supabase logs for email errors

For additional help, check:
- Supabase documentation: https://supabase.com/docs
- Community forum: https://github.com/supabase/supabase/discussions
- Discord: https://discord.supabase.com