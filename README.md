# Finance Dashboard Backend

A RESTful backend API for managing financial records with role-based access control, built with Node.js, Express, PostgreSQL, and Prisma.

## Tech Stack

- **Runtime:** Node.js
- **Framework:** Express.js
- **Database:** PostgreSQL
- **ORM:** Prisma
- **Auth:** JWT (JSON Web Tokens)
- **Validation:** express-validator

## Project Structure

```
├── prisma/
│   ├── schema.prisma      # database schema
│   └── seed.js            # seed script for demo data
├── src/
│   ├── middleware/
│   │   ├── auth.js        # JWT authentication middleware
│   │   ├── rbac.js        # role-based access control
│   │   └── validate.js    # request validation handler
│   ├── routes/
│   │   ├── auth.js        # register and login
│   │   ├── users.js       # user management (admin)
│   │   ├── records.js     # financial records CRUD
│   │   └── dashboard.js   # analytics and summaries
│   ├── utils/
│   │   └── prisma.js      # prisma client instance
│   ├── app.js             # express app setup
│   └── server.js          # entry point
├── .env.example
└── README.md
```

## Setup

### Prerequisites

- Node.js (v18 or later)
- PostgreSQL running locally (or a remote instance)

### Installation

1. Clone the repository and install dependencies:

```bash
git clone <repo-url>
cd assignment
npm install
```

2. Create a `.env` file from the example:

```bash
cp .env.example .env
```

3. Update `DATABASE_URL` in `.env` with your PostgreSQL connection string:

```
DATABASE_URL="postgresql://postgres:yourpassword@localhost:5432/finance_db?schema=public"
```

4. Run database migrations:

```bash
npx prisma migrate dev --name init
```

5. Generate the Prisma client:

```bash
npx prisma generate
```

6. Seed the database with sample data:

```bash
npm run seed
```

7. Start the server:

```bash
npm start
# or for development with auto-reload:
npm run dev
```

The server runs on `http://localhost:3000` by default.

## Roles and Permissions

| Action                | ADMIN | ANALYST | VIEWER |
|-----------------------|-------|---------|--------|
| View records          | Yes   | Yes     | Yes    |
| View dashboard        | Yes   | Yes     | Yes    |
| Create records        | Yes   | No      | No     |
| Update records        | Yes   | No      | No     |
| Delete records        | Yes   | No      | No     |
| Manage users          | Yes   | No      | No     |
| Change user roles     | Yes   | No      | No     |

## API Endpoints

### Authentication

| Method | Endpoint             | Description        | Auth Required |
|--------|---------------------|--------------------|---------------|
| POST   | `/api/auth/register` | Register new user  | No            |
| POST   | `/api/auth/login`    | Login              | No            |

**Register body:**
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "password123"
}
```

**Login body:**
```json
{
  "email": "admin@example.com",
  "password": "password123"
}
```

Both return a JWT token in the response. Include it in subsequent requests as:
```
Authorization: Bearer <token>
```

### Users (Admin only)

| Method | Endpoint                | Description            |
|--------|------------------------|------------------------|
| GET    | `/api/users`           | List all users         |
| GET    | `/api/users/me`        | Get current user       |
| GET    | `/api/users/:id`       | Get user by ID         |
| PUT    | `/api/users/:id/role`  | Change user role       |
| PATCH  | `/api/users/:id/status`| Activate/deactivate    |

**Change role body:**
```json
{ "role": "ANALYST" }
```

**Toggle status body:**
```json
{ "isActive": false }
```

### Financial Records

| Method | Endpoint            | Description         | Access  |
|--------|--------------------|--------------------|---------|
| GET    | `/api/records`     | List records        | All     |
| GET    | `/api/records/:id` | Get single record   | All     |
| POST   | `/api/records`     | Create record       | Admin   |
| PUT    | `/api/records/:id` | Update record       | Admin   |
| DELETE | `/api/records/:id` | Soft delete record  | Admin   |

**Query parameters for GET `/api/records`:**
- `page` - page number (default: 1)
- `limit` - records per page (default: 20, max: 100)
- `type` - filter by INCOME or EXPENSE
- `category` - filter by category (case-insensitive search)
- `startDate` - filter records from this date (ISO 8601)
- `endDate` - filter records up to this date (ISO 8601)

Example: `GET /api/records?type=EXPENSE&category=rent&page=1&limit=10`

**Create record body:**
```json
{
  "amount": 5000,
  "type": "EXPENSE",
  "category": "Rent",
  "date": "2025-03-01",
  "description": "March office rent"
}
```

### Dashboard

| Method | Endpoint                          | Description              | Access |
|--------|----------------------------------|--------------------------|--------|
| GET    | `/api/dashboard/summary`         | Income, expense, balance | All    |
| GET    | `/api/dashboard/category-breakdown` | Totals by category     | All    |
| GET    | `/api/dashboard/monthly-trends`  | Monthly income vs expense| All    |
| GET    | `/api/dashboard/recent`          | Last 10 transactions     | All    |

**Monthly trends query params:**
- `year` - year to get trends for (default: current year)

### Health Check

| Method | Endpoint       | Description   |
|--------|---------------|---------------|
| GET    | `/api/health`  | Server status |

## Sample Login Credentials

After running the seed script:

| Role    | Email                 | Password    |
|---------|-----------------------|-------------|
| Admin   | admin@example.com     | password123 |
| Analyst | analyst@example.com   | password123 |
| Viewer  | viewer@example.com    | password123 |

## Assumptions and Design Decisions

- New users are assigned the VIEWER role by default. Admins can promote them later.
- Deleting a record is a soft delete (sets `isDeleted` flag) so data is not permanently lost.
- Admins cannot change their own role or deactivate themselves to prevent accidental lockout.
- All authenticated users can view records and dashboard data, but only admins can create/edit/delete records and manage users.
- Passwords are hashed with bcrypt before storing.
- JWT tokens expire after 24 hours.
- The dashboard summary endpoints compute aggregates on the fly from the database. For a production system with large datasets, these would benefit from materialized views or caching.

## Error Handling

The API returns consistent error responses:

```json
{
  "error": "Description of what went wrong"
}
```

For validation errors:
```json
{
  "error": "Validation failed",
  "details": [
    { "field": "email", "message": "Valid email is required" }
  ]
}
```

HTTP status codes used:
- `200` - Success
- `201` - Created
- `400` - Bad request / validation error
- `401` - Unauthorized (no or invalid token)
- `403` - Forbidden (insufficient permissions)
- `404` - Not found
- `409` - Conflict (e.g., duplicate email)
- `500` - Internal server error
