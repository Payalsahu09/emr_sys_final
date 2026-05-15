# Dhiraj-EMR Local Setup

## 1) Prerequisites

- Node.js 20+
- npm 10+
- PostgreSQL (local or hosted)

## 2) Install Dependencies

```bash
npm install
```

## 3) Create Environment File

Copy `.env.example` to `.env` and update values.

On PowerShell:

```powershell
Copy-Item .env.example .env
```

## 4) Generate Prisma Client

```bash
npm run db:generate
```

## 5) Push Database Schema

```bash
npm run db:push
```

## 6) Seed Initial Data

Run base seed (roles, permissions, admin user):

```bash
npm run db:seed
```

Optional: load sample dataset for testing/demo:

```bash
npm run db:seed-data
```

## 7) Run Project

```bash
npm run dev
```

Open http://localhost:3000

## Useful Commands

- `npm run lint` - run linter
- `npm run build` - production build
- `npm run start` - run production build

## Notes

- `DATABASE_URL` must point to a PostgreSQL database.
- `SESSION_PASSWORD` should be at least 32 characters in production.
- If Firebase variables are empty, Firebase messaging features will remain disabled.




Role	            Login ID (Email)	               Password
Admin	            admin@emr.local	                   Admin@123
Doctor	            doctor@emr.local	               Doctor@123
Nurse	            nurse@emr.local	                   Nurse@123
Receptionist	    receptionist@emr.local	           Receptionist@123