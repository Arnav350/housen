# External Setup Guide

This file describes all the external services and configurations needed outside of the codebase to deploy the student housing group-buying platform.

## Supabase Setup

### 1. Create Supabase Project
- Go to [supabase.com](https://supabase.com)
- Sign up/login and create a new project
- Choose a project name (e.g., "housen-app")
- Select a database password and region
- Wait for project initialization

### 2. Database Configuration
- Navigate to the SQL Editor in Supabase dashboard
- Run the database schema from `development-plan.md` to create tables:
  - students
  - apartments
  - floor_plans
  - discount_tiers
  - pledges
  - referral_codes

### 3. Authentication Setup
- Go to Authentication > Settings in Supabase dashboard
- Enable email/password authentication
- Configure email templates (optional for MVP)
- Set up redirect URLs for your domains:
  - Development: `http://localhost:3000`
  - Production: `https://your-netlify-domain.netlify.app`

### 4. Row Level Security (RLS)
- Enable RLS on all tables
- Create policies for:
  - Students can only read/update their own records
  - Managers can read all data for their properties
  - Public read access for apartments and floor plans

### 5. API Keys
- Copy your project URL and anon key from Settings > API
- Copy your service role key (keep this secret)
- These will be used in environment variables

## Hosting Setup

### Frontend Hosting - Netlify

#### 1. Prepare Repository
- Push your code to GitHub/GitLab
- Ensure your frontend build command is configured in package.json:
  ```json
  "scripts": {
    "build": "expo build:web"
  }
  ```

#### 2. Netlify Deployment
- Go to [netlify.com](https://netlify.com) and sign up/login
- Click "New site from Git"
- Connect your GitHub/GitLab account
- Select your repository
- Configure build settings:
  - Build command: `npm run build`
  - Publish directory: `web-build` (or wherever Expo outputs)
  - Node version: 18 or latest LTS

#### 3. Environment Variables
- In Netlify dashboard, go to Site settings > Environment variables
- Add the following variables:
  ```
  REACT_APP_SUPABASE_URL=your_supabase_project_url
  REACT_APP_SUPABASE_ANON_KEY=your_supabase_anon_key
  ```

#### 4. Custom Domain (Optional)
- Go to Domain settings in Netlify
- Add your custom domain if you have one
- Update Supabase redirect URLs to include your custom domain

### Backend Hosting - Render

#### 1. Prepare Backend
- Ensure your backend has a start script in package.json:
  ```json
  "scripts": {
    "start": "node server.js",
    "dev": "nodemon server.js"
  }
  ```
- Make sure your server listens on `process.env.PORT`

#### 2. Render Deployment
- Go to [render.com](https://render.com) and sign up/login
- Click "New +" and select "Web Service"
- Connect your GitHub/GitLab account
- Select your repository
- Configure service:
  - Name: `housen-api`
  - Environment: `Node`
  - Build command: `npm install`
  - Start command: `npm start`

#### 3. Environment Variables
- In Render dashboard, go to Environment tab
- Add the following variables:
  ```
  NODE_ENV=production
  PORT=10000
  SUPABASE_URL=your_supabase_project_url
  SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
  ```

#### 4. Custom Domain (Optional)
- Go to Settings > Custom Domains in Render
- Add your API subdomain (e.g., api.yourdomain.com)

### Database Hosting - Supabase (Already Configured)

#### 1. Production Database
- Your Supabase project already includes a PostgreSQL database
- No additional setup needed for database hosting
- Database is automatically backed up by Supabase

#### 2. Connection Pooling
- Supabase provides connection pooling by default
- Use the "Connection pooling" URL for high-traffic applications
- Found in Settings > Database > Connection pooling

## Environment Variables Summary

### Frontend (.env)
```
REACT_APP_SUPABASE_URL=https://your-project.supabase.co
REACT_APP_SUPABASE_ANON_KEY=your_anon_key_here
REACT_APP_API_URL=https://your-render-app.onrender.com
```

### Backend (.env)
```
NODE_ENV=production
PORT=10000
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
CORS_ORIGIN=https://your-netlify-site.netlify.app
```

## Post-Deployment Checklist

### 1. Test Authentication
- Sign up a new user
- Verify email confirmation works
- Test login/logout functionality

### 2. Test API Endpoints
- Test all CRUD operations
- Verify authentication middleware works
- Check CORS configuration

### 3. Test Database
- Verify all tables exist
- Test RLS policies
- Check foreign key constraints

### 4. Test Frontend
- Verify all pages load
- Test responsive design
- Check API integration

### 5. Performance Testing
- Test with sample data
- Check API response times
- Monitor database performance

## Monitoring & Maintenance

### Supabase Dashboard
- Monitor database usage
- Check authentication metrics
- Review logs for errors

### Netlify Dashboard
- Monitor build deployments
- Check site analytics
- Review function logs (if using)

### Render Dashboard
- Monitor service health
- Check deployment logs
- Review resource usage

## Costs (Approximate)

### Supabase (Free Tier)
- Up to 50,000 monthly active users
- 500MB database storage
- 2GB bandwidth

### Netlify (Free Tier)
- 100GB bandwidth
- 300 build minutes
- Custom domains

### Render (Free Tier)
- 750 hours/month
- Automatic sleep after 15 min inactivity
- Custom domains

## Scaling Considerations

### When You Outgrow Free Tiers
- **Supabase Pro**: $25/month - More storage, bandwidth, and advanced features
- **Netlify Pro**: $19/month - More build minutes and advanced deployment features
- **Render Starter**: $7/month - Always-on services and more resources

### Performance Optimization
- Implement database indexing
- Add CDN for static assets
- Consider database read replicas
- Implement caching strategies