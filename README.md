# Housen - Student Housing Group-Buying Platform 🏠

A comprehensive full-stack platform that enables students to group together and unlock tiered discounts on apartment rentals, while providing property managers with powerful analytics and management tools.

## 🚀 Project Overview

**Housen** revolutionizes student housing by implementing a group-buying model where students can pledge interest in apartments and unlock progressive discounts based on group size. The platform features:

- **Student App**: Browse apartments, pledge interest, track discount progress, share referral codes
- **Manager Dashboard**: Complete property management suite with analytics, student monitoring, and referral tracking
- **Real-time Monitoring**: Automated threshold detection, notification system, and analytics
- **Group Discounts**: Tiered discount system that rewards larger groups with better pricing

## 📋 Table of Contents

- [Features](#-features)
- [Technology Stack](#-technology-stack)
- [Architecture](#-architecture)
- [Getting Started](#-getting-started)
- [API Documentation](#-api-documentation)
- [Deployment](#-deployment)
- [Project Structure](#-project-structure)
- [Development](#-development)

## ✨ Features

### 🎓 Student Features
- **Apartment Discovery**: Browse and search available housing options
- **Group Pledging**: Join housing groups to unlock discount tiers
- **Progress Tracking**: Real-time visualization of discount tier progress
- **Referral System**: Share codes to help friends get discounts
- **Pledge Management**: Track and manage all housing pledges
- **Profile Management**: Comprehensive account and preference settings

### 👨‍💼 Manager Features
- **Comprehensive Dashboard**: Overview of all properties with key metrics
- **Property Management**: Full CRUD operations for apartments and floor plans
- **Discount Configuration**: Set up and manage tiered discount systems
- **Student Analytics**: Monitor student activity, engagement, and trends
- **Referral Tracking**: Generate, validate, and track referral code usage
- **Real-time Notifications**: Automated alerts for threshold achievements

### 🔧 Advanced Features
- **Role-Based Access**: Dynamic navigation based on user permissions
- **Real-time Updates**: Live progress tracking and threshold monitoring
- **Automated Notifications**: Email/SMS alerts for important events
- **Advanced Analytics**: Trend analysis, conversion tracking, growth metrics
- **Responsive Design**: Works seamlessly on web and mobile devices

## 🛠 Technology Stack

### Frontend
- **React Native Web + Expo**: Cross-platform development framework
- **TypeScript**: Type-safe development with enhanced IDE support
- **React Navigation**: Advanced routing with role-based access control
- **React Hook Form**: Efficient form management with validation
- **Expo Vector Icons**: Comprehensive icon library

### Backend
- **Node.js + Express**: High-performance server framework
- **TypeScript**: Full-stack type safety
- **Supabase**: PostgreSQL database with real-time capabilities
- **JWT Authentication**: Secure token-based authentication
- **Role-Based Access Control**: Fine-grained permission system

### Database
- **PostgreSQL (Supabase)**: Robust relational database with real-time features
- **Row Level Security**: Database-level security policies
- **Automated Migrations**: Version-controlled schema management

## 🏗 Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Frontend (React Native Web)             │
├─────────────────────────────────────────────────────────────┤
│  Student Interface          │    Manager Dashboard          │
│  ├─ Home & Search          │    ├─ Analytics Dashboard     │
│  ├─ Apartment List         │    ├─ Property Management     │
│  ├─ Pledge Management      │    ├─ Student Monitoring      │
│  └─ Profile & Settings     │    └─ Referral Management     │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    Backend API (Node.js + Express)          │
├─────────────────────────────────────────────────────────────┤
│  ├─ Authentication & Authorization                          │
│  ├─ Apartment & Floor Plan Management                       │
│  ├─ Pledge Processing & Monitoring                          │
│  ├─ Real-time Analytics & Notifications                     │
│  └─ Referral Code Generation & Validation                   │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                Database (PostgreSQL + Supabase)             │
├─────────────────────────────────────────────────────────────┤
│  ├─ Students & Authentication                               │
│  ├─ Apartments & Floor Plans                                │
│  ├─ Pledges & Discount Tiers                                │
│  └─ Referral Codes & Analytics                              │
└─────────────────────────────────────────────────────────────┘
```

## 🚀 Getting Started

### Prerequisites

- **Node.js 18+**
- **npm or yarn**
- **Supabase account** (for database and authentication)

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/your-username/housen.git
   cd housen
   ```

2. **Set up the backend**
   ```bash
   cd backend
   npm install
   cp .env.example .env
   # Edit .env with your Supabase credentials
   ```

3. **Set up the frontend**
   ```bash
   cd ../frontend
   npm install
   cp .env.example .env
   # Edit .env with your Supabase credentials
   ```

4. **Database setup**
   ```bash
   cd ../backend
   npm run migrate
   npm run seed # Optional: Add sample data
   ```

5. **Start development servers**
   ```bash
   # Backend (Terminal 1)
   cd backend
   npm run dev

   # Frontend (Terminal 2)
   cd frontend
   npm run web
   ```

### Environment Variables

#### Backend (.env)
```bash
# Supabase Configuration
SUPABASE_URL=your_supabase_project_url
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# Server Configuration
PORT=5000
NODE_ENV=development
CORS_ORIGIN=http://localhost:3000

# Notification Services (Optional)
SENDGRID_API_KEY=your_sendgrid_key
TWILIO_ACCOUNT_SID=your_twilio_sid
TWILIO_AUTH_TOKEN=your_twilio_token
```

#### Frontend (.env)
```bash
# Supabase Configuration
EXPO_PUBLIC_SUPABASE_URL=your_supabase_project_url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your_anon_key

# API Configuration
EXPO_PUBLIC_API_URL=http://localhost:5000
```

## 📚 API Documentation

### Core Endpoints

#### Authentication
- `POST /api/auth/profile` - Get user profile
- `PUT /api/auth/profile` - Update user profile
- `POST /api/auth/validate` - Validate auth token

#### Apartments
- `GET /api/apartments` - List all apartments
- `GET /api/apartments/:id` - Get apartment details
- `POST /api/apartments` - Create apartment (managers only)
- `PUT /api/apartments/:id` - Update apartment (managers only)
- `DELETE /api/apartments/:id` - Delete apartment (managers only)

#### Floor Plans
- `GET /api/floor-plans` - List floor plans
- `POST /api/floor-plans` - Create floor plan (managers only)
- `POST /api/floor-plans/:id/discount-tiers` - Add discount tier

#### Pledges
- `GET /api/pledges` - Get user pledges
- `POST /api/pledges` - Create new pledge
- `PUT /api/pledges/:id` - Update pledge status
- `DELETE /api/pledges/:id` - Cancel pledge

#### Analytics
- `GET /api/analytics/overview` - Platform-wide analytics
- `GET /api/analytics/floor-plans/:id/metrics` - Floor plan metrics
- `GET /api/analytics/trends` - Trend analysis

#### Referrals
- `GET /api/referrals/validate/:code` - Validate referral code
- `POST /api/referrals/generate` - Generate referral codes
- `POST /api/referrals/use/:code` - Use referral code

### Real-time Features

The platform includes real-time monitoring for:
- **Pledge threshold achievements**
- **Discount tier unlocking**
- **Referral code generation**
- **Analytics updates**

## 🚢 Deployment

### Backend Deployment (Railway/Heroku)

1. **Prepare for deployment**
   ```bash
   cd backend
   npm run build
   ```

2. **Deploy to Railway**
   ```bash
   railway login
   railway init
   railway up
   ```

3. **Set environment variables**
   ```bash
   railway variables set SUPABASE_URL=your_url
   railway variables set SUPABASE_SERVICE_ROLE_KEY=your_key
   ```

### Frontend Deployment (Vercel/Netlify)

1. **Build for production**
   ```bash
   cd frontend
   npm run build:web
   ```

2. **Deploy to Vercel**
   ```bash
   vercel login
   vercel --prod
   ```

### Database Migration

```bash
# Run migrations on production database
npm run migrate:prod

# Seed production data (if needed)
npm run seed:prod
```

## 📁 Project Structure

```
housen/
├── frontend/                 # React Native Web app
│   ├── src/
│   │   ├── components/       # Reusable UI components
│   │   ├── screens/          # App screens (main & manager)
│   │   ├── navigation/       # Navigation configuration
│   │   ├── services/         # API integration & auth
│   │   └── utils/            # Helper functions
│   ├── app.json              # Expo configuration
│   ├── package.json
│   └── tsconfig.json
├── backend/                  # Node.js + Express API
│   ├── src/
│   │   ├── routes/           # API route definitions
│   │   ├── middleware/       # Auth & validation middleware
│   │   ├── services/         # Business logic services
│   │   ├── database/         # Database schema & queries
│   │   └── config/           # Configuration files
│   ├── package.json
│   └── tsconfig.json
├── docs/                     # Documentation
└── README.md                 # This file
```

## 🔧 Development

### Key Commands

```bash
# Backend
npm run dev          # Start development server
npm run build        # Build for production
npm run test         # Run tests
npm run migrate      # Run database migrations
npm run seed         # Seed database with sample data

# Frontend
npm run web          # Start web development server
npm run build:web    # Build web version
npm run android      # Start Android development
npm run ios          # Start iOS development
```

### Development Workflow

1. **Feature Development**
   - Create feature branch
   - Implement backend API endpoints
   - Create frontend screens/components
   - Add comprehensive error handling
   - Write tests

2. **Testing**
   - Unit tests for business logic
   - Integration tests for API endpoints
   - E2E tests for critical user flows
   - Manual testing on multiple devices

3. **Code Quality**
   - TypeScript for type safety
   - ESLint for code quality
   - Prettier for code formatting
   - Husky for git hooks

## 🔒 Security Features

- **JWT Authentication** with secure token management
- **Role-Based Access Control** for fine-grained permissions
- **Row Level Security** in database for data isolation
- **Input Validation** on all API endpoints
- **CORS Configuration** for secure cross-origin requests
- **Environment Variables** for sensitive configuration

## 📊 Analytics & Monitoring

The platform includes comprehensive analytics:

- **Real-time Metrics**: Live pledge counts, progress tracking
- **Trend Analysis**: Growth patterns, conversion rates
- **User Behavior**: Engagement metrics, activity patterns
- **Performance Monitoring**: API response times, error rates
- **Business Intelligence**: Revenue potential, ROI analysis

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- **Supabase** for providing an excellent backend-as-a-service platform
- **Expo** for React Native Web development tools
- **React Navigation** for sophisticated routing capabilities
- **React Hook Form** for efficient form management

---

**Built with ❤️ for students seeking affordable housing solutions**

For questions, support, or feature requests, please open an issue or contact the development team.