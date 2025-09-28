# Housen API Documentation

Complete REST API documentation for the Student Housing Group-Buying Platform.

## Base URL
```
http://localhost:5000/api
```

## Authentication
Most endpoints require authentication via JWT tokens. Include the token in the Authorization header:
```
Authorization: Bearer <your-jwt-token>
```

## Response Format
All endpoints return JSON responses with consistent structure:

**Success Response:**
```json
{
  "message": "Success message",
  "data": { ... }
}
```

**Error Response:**
```json
{
  "error": "Error Type",
  "message": "Detailed error message"
}
```

---

## Authentication Endpoints

### GET /auth/profile
Get current user's profile information.

**Headers:** `Authorization: Bearer <token>`

**Response:**
```json
{
  "user": {
    "id": "uuid",
    "email": "user@example.com"
  },
  "student": {
    "id": "uuid",
    "full_name": "John Doe",
    "role": "student",
    "created_at": "2024-01-01T00:00:00Z"
  }
}
```

### PUT /auth/profile
Update current user's profile.

**Headers:** `Authorization: Bearer <token>`

**Body:**
```json
{
  "full_name": "Updated Name"
}
```

### POST /auth/validate-token
Validate and refresh authentication token.

**Body:**
```json
{
  "access_token": "token",
  "refresh_token": "refresh_token"
}
```

---

## Apartment Endpoints

### GET /apartments
Get all apartments with basic statistics.

**Query Parameters:**
- None

**Response:**
```json
{
  "apartments": [
    {
      "id": "uuid",
      "name": "Student Plaza",
      "address": "123 University Ave",
      "created_at": "2024-01-01T00:00:00Z",
      "floor_plans": [
        {
          "id": "uuid",
          "name": "1BR Standard",
          "base_rent": 1200.00,
          "bedrooms": 1,
          "bathrooms": 1.0,
          "pledge_count": 15,
          "discount_tiers": [...]
        }
      ]
    }
  ]
}
```

### GET /apartments/:id
Get specific apartment with detailed floor plan information.

**Response:**
```json
{
  "id": "uuid",
  "name": "Student Plaza",
  "address": "123 University Ave",
  "floor_plans": [
    {
      "id": "uuid",
      "name": "1BR Standard",
      "base_rent": 1200.00,
      "bedrooms": 1,
      "bathrooms": 1.0,
      "pledge_count": 15,
      "current_discount": {
        "id": "uuid",
        "discount_percentage": 5.0,
        "min_pledges": 10
      },
      "next_tier": {
        "id": "uuid",
        "discount_percentage": 10.0,
        "min_pledges": 25
      },
      "discounted_rent": 1140.00
    }
  ]
}
```

### POST /apartments
Create new apartment (managers only).

**Headers:** `Authorization: Bearer <token>`

**Body:**
```json
{
  "name": "New Apartment Complex",
  "address": "456 College Street"
}
```

### PUT /apartments/:id
Update apartment (managers only).

**Headers:** `Authorization: Bearer <token>`

**Body:**
```json
{
  "name": "Updated Name",
  "address": "Updated Address"
}
```

### DELETE /apartments/:id
Delete apartment (managers only).

**Headers:** `Authorization: Bearer <token>`

---

## Floor Plan Endpoints

### GET /floor-plans
Get all floor plans, optionally filtered by apartment.

**Query Parameters:**
- `apartment_id` (optional): Filter by apartment ID

**Response:**
```json
{
  "floor_plans": [
    {
      "id": "uuid",
      "name": "2BR Premium",
      "base_rent": 1800.00,
      "bedrooms": 2,
      "bathrooms": 2.0,
      "apartment": {
        "id": "uuid",
        "name": "Student Plaza"
      },
      "pledge_count": 8,
      "current_discount": null,
      "discounted_rent": 1800.00
    }
  ]
}
```

### GET /floor-plans/:id
Get specific floor plan with detailed statistics.

**Response:**
```json
{
  "id": "uuid",
  "name": "2BR Premium",
  "base_rent": 1800.00,
  "bedrooms": 2,
  "bathrooms": 2.0,
  "apartment": {...},
  "pledge_count": 8,
  "pledges": [...],
  "current_discount": null,
  "next_tier": {
    "id": "uuid",
    "discount_percentage": 5.0,
    "min_pledges": 15
  },
  "progress_to_next_tier": {
    "current": 8,
    "target": 15,
    "remaining": 7,
    "percentage": 53
  }
}
```

### POST /floor-plans
Create new floor plan (managers only).

**Headers:** `Authorization: Bearer <token>`

**Body:**
```json
{
  "apartment_id": "uuid",
  "name": "Studio Deluxe",
  "base_rent": 1000.00,
  "bedrooms": 0,
  "bathrooms": 1.0
}
```

### POST /floor-plans/:id/discount-tiers
Add discount tier to floor plan (managers only).

**Headers:** `Authorization: Bearer <token>`

**Body:**
```json
{
  "min_pledges": 20,
  "discount_percentage": 7.5
}
```

---

## Pledge Endpoints

### GET /pledges
Get pledges for authenticated user (students see own, managers see all).

**Headers:** `Authorization: Bearer <token>`

**Query Parameters:**
- `floor_plan_id` (optional, managers only): Filter by floor plan

**Response:**
```json
{
  "pledges": [
    {
      "id": "uuid",
      "status": "active",
      "created_at": "2024-01-01T00:00:00Z",
      "student": {
        "id": "uuid",
        "full_name": "John Doe",
        "email": "john@example.com"
      },
      "floor_plan": {
        "id": "uuid",
        "name": "1BR Standard",
        "apartment": {...}
      }
    }
  ]
}
```

### POST /pledges
Create new pledge for authenticated user.

**Headers:** `Authorization: Bearer <token>`

**Body:**
```json
{
  "floor_plan_id": "uuid"
}
```

**Response:**
```json
{
  "message": "Pledge created successfully",
  "pledge": {...},
  "pledge_count": 16,
  "newly_unlocked_tiers": [...],
  "generated_referral_codes": [...]
}
```

### PUT /pledges/:id
Update pledge status.

**Headers:** `Authorization: Bearer <token>`

**Body:**
```json
{
  "status": "cancelled"
}
```

**Valid statuses:** `active`, `cancelled`, `converted`

### GET /pledges/floor-plan/:floorPlanId/stats
Get pledge statistics for a floor plan.

**Response:**
```json
{
  "floor_plan": {
    "id": "uuid",
    "name": "1BR Standard",
    "base_rent": 1200.00
  },
  "pledge_count": 15,
  "pledges_by_status": {
    "active": 15,
    "cancelled": 2,
    "converted": 1
  },
  "current_discount": {...},
  "next_tier": {...},
  "progress_to_next_tier": {
    "current": 15,
    "target": 25,
    "remaining": 10,
    "percentage": 60
  },
  "discounted_rent": 1140.00
}
```

---

## Referral Code Endpoints

### GET /referrals/codes/:floorPlanId
Get all referral codes for a floor plan.

**Response:**
```json
{
  "floor_plan": {
    "id": "uuid",
    "name": "1BR Standard",
    "apartment": {...}
  },
  "referral_codes": [
    {
      "id": "uuid",
      "code": "STU520241234AB",
      "generated_at": "2024-01-01T00:00:00Z",
      "discount_tier": {
        "discount_percentage": 5.0,
        "min_pledges": 10
      }
    }
  ]
}
```

### GET /referrals/validate/:code
Validate a referral code and get discount information.

**Response:**
```json
{
  "valid": true,
  "referral_code": {
    "code": "STU520241234AB",
    "generated_at": "2024-01-01T00:00:00Z"
  },
  "floor_plan": {...},
  "discount": {
    "percentage": 5.0,
    "min_pledges_required": 10,
    "current_pledge_count": 15,
    "discounted_rent": 1140.00
  },
  "message": "Referral code is valid and discount is available"
}
```

### POST /referrals/generate
Generate new referral codes for achieved discount tiers (managers only).

**Headers:** `Authorization: Bearer <token>`

**Body:**
```json
{
  "floor_plan_id": "uuid",
  "force_regenerate": false
}
```

### POST /referrals/use/:code
Use a referral code (for tracking purposes).

**Headers:** `Authorization: Bearer <token>`

**Response:**
```json
{
  "message": "Referral code is valid and ready to use",
  "discount": {
    "percentage": 5.0,
    "original_rent": 1200.00,
    "discounted_rent": 1140.00,
    "savings": 60.00
  },
  "floor_plan": {...},
  "next_steps": [
    "Contact the apartment manager to apply this discount",
    "Mention the referral code when signing the lease",
    "The discount will be applied to your monthly rent"
  ]
}
```

---

## Dashboard Analytics Endpoints (Managers Only)

### GET /dashboard/overview
Get overall dashboard metrics.

**Headers:** `Authorization: Bearer <token>`

**Response:**
```json
{
  "metrics": {
    "total_apartments": 5,
    "total_floor_plans": 23,
    "total_active_pledges": 142,
    "total_students": 89,
    "recent_pledges_7_days": 12
  },
  "pledge_breakdown": {
    "active": 142,
    "cancelled": 15,
    "converted": 8
  },
  "popular_apartments": [
    {
      "apartment": {...},
      "pledge_count": 45,
      "floor_plan_count": 6
    }
  ],
  "recent_activity": {
    "new_pledges_this_week": 12,
    "average_pledges_per_day": 1.7
  }
}
```

### GET /dashboard/apartments/:id/analytics
Get detailed analytics for a specific apartment.

**Headers:** `Authorization: Bearer <token>`

**Response:**
```json
{
  "apartment": {
    "id": "uuid",
    "name": "Student Plaza",
    "address": "123 University Ave"
  },
  "summary": {
    "total_floor_plans": 4,
    "total_pledges": 45,
    "recent_pledges_30_days": 8,
    "average_progress_to_next_tier": 67
  },
  "floor_plan_analytics": [
    {
      "floor_plan": {...},
      "metrics": {
        "total_pledges": 15,
        "pledges_by_status": {...},
        "recent_pledges_30_days": 3
      },
      "discount_info": {...},
      "referral_codes": 2,
      "pledge_timeline": {
        "2024-01-01": 1,
        "2024-01-03": 2
      },
      "progress_to_next_tier": {...}
    }
  ]
}
```

### GET /dashboard/pledges/recent
Get recent pledges with student information.

**Headers:** `Authorization: Bearer <token>`

**Query Parameters:**
- `limit` (default: 20): Number of pledges to return
- `days` (default: 7): Number of days back to look

### GET /dashboard/students/active
Get list of active students with their pledge counts.

**Headers:** `Authorization: Bearer <token>`

**Response:**
```json
{
  "active_students": [
    {
      "student": {
        "id": "uuid",
        "full_name": "John Doe",
        "email": "john@example.com",
        "created_at": "2024-01-01T00:00:00Z"
      },
      "metrics": {
        "total_pledges": 3,
        "active_pledges": 2,
        "recent_pledges_30_days": 1
      },
      "latest_pledge": {...}
    }
  ],
  "summary": {
    "total_active_students": 89,
    "total_active_pledges": 142
  }
}
```

---

## Error Codes

- `400 Bad Request`: Invalid request data
- `401 Unauthorized`: Authentication required or invalid token
- `403 Forbidden`: Insufficient permissions
- `404 Not Found`: Resource not found
- `409 Conflict`: Resource already exists
- `500 Internal Server Error`: Server error

---

## Rate Limiting

Currently no rate limiting is implemented, but it should be added for production use.

## CORS

The API accepts requests from the configured frontend origin (default: `http://localhost:3000`).