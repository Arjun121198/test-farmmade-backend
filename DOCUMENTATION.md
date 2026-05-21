# 🥚 FarmMade - Egg Traceability Platform

## Backend API Documentation

---

## Table of Contents

1. [Overview](#overview)
2. [Tech Stack](#tech-stack)
3. [Getting Started](#getting-started)
4. [Project Structure](#project-structure)
5. [Environment Variables](#environment-variables)
6. [Database Collections](#database-collections)
7. [Authentication & Authorization](#authentication--authorization)
8. [Account Creation Flows](#account-creation-flows)
9. [API Endpoints](#api-endpoints)
10. [User ID Format](#user-id-format)
11. [Password Strategy](#password-strategy)

---

## Overview

The Egg Traceability Platform tracks eggs across their entire lifecycle — from farms to customers. Every stage (inward receiving, grading, packing) is logged and traceable.

### Operational Flow

```
Farm → Inward → Grade In → Grade Out → Packing → Customer
```

---

## Tech Stack

| Component | Technology |
|-----------|-----------|
| Runtime | Node.js |
| Framework | NestJS 11 |
| Database | MongoDB (Mongoose ODM) |
| Auth | JWT + Passport |
| API Docs | Swagger (OpenAPI) |
| Validation | class-validator + class-transformer |
| Password Hashing | bcrypt (12 rounds) |

---

## Getting Started

### Prerequisites

- Node.js >= 18
- MongoDB (local or Atlas)

### Installation

```bash
cd farmmade-backend
npm install
```

### Configuration

Create a `.env` file in the project root:

```env
MONGODB_URI=mongodb://localhost:27017/farmmade
JWT_SECRET=your_super_secret_key_here
JWT_EXPIRATION=24h
PORT=3000
```

### Running

```bash
# Development (with hot reload)
npm run start:dev

# Production build
npm run build
npm run start:prod
```

### First Startup

On first startup, the system seeds a **Super Admin** account:
- **User ID:** `FM-SA-001`
- **Email:** `admin@farmmade.com`
- **Password:** `Admin@12345678`

> ⚠️ Change the default credentials in production immediately.

---

## Project Structure

```
src/
├── main.ts                            # Bootstrap, Swagger, pipes
├── app.module.ts                      # Root module
├── common/                            # Guards, decorators, filters, utils
│   ├── enums/role.enum.ts
│   ├── enums/egg-type.enum.ts         # EggType enum (white_egg, brown_egg, free_range, cage_free, organic)
│   ├── enums/shipment-status.enum.ts  # ShipmentStatus enum (dispatched, delivered)
│   ├── constants/index.ts
│   ├── decorators/roles.decorator.ts
│   ├── guards/jwt-auth.guard.ts
│   ├── guards/roles.guard.ts
│   ├── filters/http-exception.filter.ts
│   └── utils/password.util.ts, user-id.util.ts
│
├── auth/                              # JWT login
├── users/                             # User account management
├── facilities/                        # Facility CRUD + auto user account
├── farms/                             # Farm CRUD + auto user account
├── customers/                         # Customer CRUD + auto user account
│
├── inward/                            # Inward role account creation
├── grade-in/                          # Grade In role account creation
├── grade-out/                         # Grade Out role account creation
├── packing/                           # Packing role account creation
│
├── farm-shipment/                     # Farm shipment details (FARM role)
├── traceability/                      # Full lifecycle tracking
└── seed/                              # Super admin seeding
```

---

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `MONGODB_URI` | MongoDB connection string | `mongodb://localhost:27017/farmmade` |
| `JWT_SECRET` | Secret key for JWT signing | **Required** |
| `JWT_EXPIRATION` | Token expiration time | `24h` |
| `PORT` | Server port | `3000` |

---

## Database Collections

### `users`

All user login accounts. Login with `userId` + `password`.

| Field | Type | Description |
|-------|------|-------------|
| `userId` | String | **Login identifier** (e.g., `FM-INW-F001-001`) |
| `email` | String | Optional (only Super Admin) |
| `password` | String | bcrypt hashed |
| `role` | Enum | Role assignment |
| `facilityId` | String | Linked facility |
| `facilityCode` | String | Facility code prefix |
| `entityId` | String | Links to Facility/Farm/Customer/RoleAccount ObjectId |
| `mustResetPassword` | Boolean | Force password change on first login |
| `isActive` | Boolean | Account activation status |

### `facilities`

| Field | Type | Description |
|-------|------|-------------|
| `name` | String | Facility name |
| `code` | String | Auto-generated (e.g., `F001`) |
| `isActive` | Boolean | Status |

### `farms`

| Field | Type | Description |
|-------|------|-------------|
| `name` | String | Farm name |
| `location` | String | Farm location |
| `eggType` | Enum | Type of egg (see Egg Types below) |
| `distanceFromStation` | String | Distance from nearest station |
| `contactPerson` | String | Contact person |
| `code` | String | Auto-generated (e.g., `FARM001`) |

#### Egg Types

| Value | Label |
|-------|-------|
| `white_egg` | White Egg |
| `brown_egg` | Brown Egg |
| `free_range` | Free Range |
| `cage_free` | Cage Free |
| `organic` | Organic |

### `customers`

| Field | Type | Description |
|-------|------|-------------|
| `location` | String | Customer location |
| `name` | String | Customer name |
| `code` | String | Auto-generated (e.g., `CUST001`) |

### `inward_accounts`

| Field | Type | Description |
|-------|------|-------------|
| `facilityId` | ObjectId | Linked Facility |
| `code` | String | Auto-generated (e.g., `INW001`) |
| `userId` | String | Generated login userId |

### `grade_in_accounts`

| Field | Type | Description |
|-------|------|-------------|
| `facilityId` | ObjectId | Linked Facility |
| `code` | String | Auto-generated (e.g., `GIN001`) |
| `userId` | String | Generated login userId |

### `grade_out_accounts`

| Field | Type | Description |
|-------|------|-------------|
| `facilityId` | ObjectId | Linked Facility |
| `code` | String | Auto-generated (e.g., `GOUT001`) |
| `userId` | String | Generated login userId |

### `packing_accounts`

| Field | Type | Description |
|-------|------|-------------|
| `facilityId` | ObjectId | Linked Facility |
| `code` | String | Auto-generated (e.g., `PACK001`) |
| `userId` | String | Generated login userId |

### `farm_shipment_details`

| Field | Type | Description |
|-------|------|-------------|
| `title` | String | Shipment title |
| `date` | Date | Shipment date |
| `farmId` | ObjectId | Auto-set from logged-in farm |
| `flockName` | String | Flock name |
| `toFacilityId` | ObjectId | Destination facility |
| `goodEgg` | Number | Good eggs count |
| `tableEgg` | Number | Table eggs count |
| `secondTableEgg` | Number | 2nd table eggs count |
| `jumboEgg` | Number | Jumbo eggs count |
| `crackEgg` | Number | Crack eggs count |
| `dirtyEgg` | Number | Dirty eggs count |
| `pulletEgg` | Number | Pullet eggs count |
| `totalEggs` | Number | Auto-calculated sum of all 7 egg types |
| `status` | Enum | `dispatched` or `delivered` (default `dispatched`) |
| `manualDcNo` | String | Manual DC number |
| `vehicleNo` | String | Vehicle number |
| `driverName` | String | Driver name |
| `supervisorName` | String | Supervisor name |

### `traceability_records`

| Field | Type | Description |
|-------|------|-------------|
| `batchId` | String | Unique batch identifier |
| `farmId` | ObjectId | Reference to Farm |
| `facilityId` | ObjectId | Reference to Facility |
| `customerId` | ObjectId | Reference to Customer |
| `stages` | Array | Array of stage objects |
| `status` | Enum | `in_progress`, `completed`, `dispatched` |
| `totalQuantity` | Number | Total eggs in batch |

---

## Authentication & Authorization

### Login

`POST /api/auth/login` with `userId` + `password` → returns JWT token.

Include token as `Authorization: Bearer <token>` on subsequent requests.

### Login Examples

| Role | Login userId |
|------|-------------|
| Super Admin | `FM-SA-001` |
| Facility | `FM-FAC-001` |
| Farm | `FM-FARM-001` |
| Customer | `FM-CUST-001` |
| Inward | `FM-INW-F001-001` |
| Grade In | `FM-GIN-F001-001` |
| Grade Out | `FM-GOUT-F001-001` |
| Packing | `FM-PACK-F001-001` |

### JWT Payload

```json
{
  "sub": "mongo_object_id",
  "role": "farm",
  "userId": "FM-FARM-001",
  "facilityId": "facility_object_id",
  "entityId": "farm_or_facility_or_customer_object_id"
}
```

### Roles

| Role | Code | Access |
|------|------|--------|
| Super Admin | `super_admin` | Full system |
| Facility | `facility` | Facility-level |
| Farm | `farm` | Farm-level + farm shipments |
| Customer | `customer` | Customer-level |
| Inward | `inward` | Inward operations |
| Grade In | `grade_in` | Grade In operations |
| Grade Out | `grade_out` | Grade Out operations |
| Packing | `packing` | Packing operations |

---

## Account Creation Flows

### Entity Accounts (auto-created with entity)

| Endpoint | Creates | User Account |
|----------|---------|-------------|
| `POST /api/facilities` | Facility + `FM-FAC-XXX` | Auto |
| `POST /api/farms` | Farm + `FM-FARM-XXX` | Auto |
| `POST /api/customers` | Customer + `FM-CUST-XXX` | Auto |

### Operational Role Accounts (Super Admin selects facility)

| Endpoint | Collection | User Account |
|----------|-----------|-------------|
| `POST /api/inward` | `inward_accounts` | `FM-INW-FXXX-XXX` |
| `POST /api/grade-in` | `grade_in_accounts` | `FM-GIN-FXXX-XXX` |
| `POST /api/grade-out` | `grade_out_accounts` | `FM-GOUT-FXXX-XXX` |
| `POST /api/packing` | `packing_accounts` | `FM-PACK-FXXX-XXX` |

All require only `{ "facilityId": "<facility_object_id>" }` in the body.

---

## API Endpoints

All endpoints prefixed with `/api`.

### Authentication

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/auth/login` | No | Login with userId + password |

### Users (Super Admin)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/users` | List all users |
| `GET` | `/api/users/by-role?role=` | Filter by role |
| `GET` | `/api/users/by-facility/:facilityId` | Filter by facility |
| `GET` | `/api/users/:id` | Get user by ID |
| `PATCH` | `/api/users/:id/deactivate` | Deactivate user |
| `PATCH` | `/api/users/:id/activate` | Activate user |

### Facilities (Super Admin)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/facilities` | Create + auto account (Super Admin only) |
| `GET` | `/api/facilities` | List all (Super Admin, Farm) |
| `GET` | `/api/facilities/:id` | Get by ID |
| `PATCH` | `/api/facilities/:id` | Update |
| `PATCH` | `/api/facilities/:id/deactivate` | Deactivate |

### Farms (Super Admin)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/farms` | Create + auto account (requires `name`, `location`, `eggType`) |
| `GET` | `/api/farms` | List all |
| `GET` | `/api/farms/:id` | Get by ID |
| `PATCH` | `/api/farms/:id` | Update |
| `PATCH` | `/api/farms/:id/deactivate` | Deactivate |

#### Create Farm Request Body

```json
{
  "name": "Green Valley Farm",
  "location": "Coimbatore, Tamil Nadu",
  "eggType": "white_egg",
  "distanceFromStation": "15 km",
  "contactPerson": "John Doe"
}
```

### Customers (Super Admin)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/customers` | Create + auto account |
| `GET` | `/api/customers` | List all |
| `GET` | `/api/customers/:id` | Get by ID |
| `PATCH` | `/api/customers/:id` | Update |
| `PATCH` | `/api/customers/:id/deactivate` | Deactivate |

### Inward Accounts (Super Admin)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/inward` | Create account (needs `facilityId`) |
| `GET` | `/api/inward` | List all |
| `GET` | `/api/inward/by-facility?facilityId=` | Filter by facility |
| `GET` | `/api/inward/:id` | Get by ID |
| `PATCH` | `/api/inward/:id/deactivate` | Deactivate |

### Grade In Accounts (Super Admin)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/grade-in` | Create account (needs `facilityId`) |
| `GET` | `/api/grade-in` | List all |
| `GET` | `/api/grade-in/by-facility?facilityId=` | Filter by facility |
| `GET` | `/api/grade-in/:id` | Get by ID |
| `PATCH` | `/api/grade-in/:id/deactivate` | Deactivate |

### Grade Out Accounts (Super Admin)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/grade-out` | Create account (needs `facilityId`) |
| `GET` | `/api/grade-out` | List all |
| `GET` | `/api/grade-out/by-facility?facilityId=` | Filter by facility |
| `GET` | `/api/grade-out/:id` | Get by ID |
| `PATCH` | `/api/grade-out/:id/deactivate` | Deactivate |

### Packing Accounts (Super Admin)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/packing` | Create account (needs `facilityId`) |
| `GET` | `/api/packing` | List all |
| `GET` | `/api/packing/by-facility?facilityId=` | Filter by facility |
| `GET` | `/api/packing/:id` | Get by ID |
| `PATCH` | `/api/packing/:id/deactivate` | Deactivate |

### Farm Shipments (Farm role only)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/farm-shipments` | Create shipment |
| `GET` | `/api/farm-shipments` | List own shipments |
| `GET` | `/api/farm-shipments/:id` | Get by ID |
| `PATCH` | `/api/farm-shipments/:id` | Update shipment |
| `DELETE` | `/api/farm-shipments/:id` | Delete shipment |

> `farmId` is auto-set from the logged-in farm user's `entityId`. Ownership enforced on all operations.

### Traceability (Super Admin + Ops)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/traceability` | Create record (Super Admin) |
| `PATCH` | `/api/traceability/:batchId/stage` | Add stage (All Ops) |
| `PATCH` | `/api/traceability/:batchId/status?status=` | Update status (Super Admin) |
| `GET` | `/api/traceability` | List all (Super Admin) |
| `GET` | `/api/traceability/by-status?status=` | Filter by status |
| `GET` | `/api/traceability/batch/:batchId` | Get by batch ID |
| `GET` | `/api/traceability/:id` | Get by ID |

---

## User ID Format

```
FM-{PREFIX}-{SEQUENCE}                    (entity accounts)
FM-{PREFIX}-{FACILITY_CODE}-{SEQUENCE}    (operational roles)
```

| Role | Prefix | Example |
|------|--------|---------|
| Super Admin | SA | `FM-SA-001` |
| Facility | FAC | `FM-FAC-001` |
| Farm | FARM | `FM-FARM-001` |
| Customer | CUST | `FM-CUST-001` |
| Inward | INW | `FM-INW-F001-001` |
| Grade In | GIN | `FM-GIN-F001-001` |
| Grade Out | GOUT | `FM-GOUT-F001-001` |
| Packing | PACK | `FM-PACK-F001-001` |

---

## Password Strategy

- **Auto-generated** on account creation (14 characters)
- Contains: uppercase, lowercase, numbers, symbols
- **Hashed** with bcrypt (12 rounds)
- Plain-text password shown **once** on creation response
- `mustResetPassword: true` for new accounts

---

## Swagger API Docs

```
http://localhost:3000/api/docs
```
