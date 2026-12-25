# Asterion Nexus

A component-based mobile web application for Asterion Global, an international engineering consultancy. It supports document management with versioning and approval, procedure exception requests, specialist booking, and inspection recording with evidence.

Module: Mobile Web Component Development (CP70055E), University of West London.
Coursework 2: Software Implementation.

## Live links

- Frontend (Vercel): https://asterion-nexus-eosin.vercel.app/
- Backend API (Render): https://asterion-nexus-api-cod0.onrender.com
- Health check: https://asterion-nexus-api-cod0.onrender.com/api/health

Note: the backend runs on a free Render plan and sleeps after inactivity. The first request can take 30 to 60 seconds.

## Tech stack

- Frontend: React (Vite), Axios
- Backend: Node.js, Express
- Database: PostgreSQL (Neon), Prisma ORM
- Authentication: JWT, bcrypt
- File upload: Multer
- Hosting: Vercel, Render, Neon

## Features

- Login with role-based access control (admin, engineer, steward, reviewer, manager, specialist, client)
- Document upload, search and immutable versioning
- Review workflow (approve, reject, request changes)
- Procedure exception requests and manager decisions
- Specialist search and booking with qualification validity and overlap checks
- Inspection records tied to an approved procedure version, with evidence upload
- Audit log of important actions

## Business rules enforced in the backend

- Only approved procedure versions can be used for inspections.
- Document versions are never edited, a new version is created instead.
- A reviewer cannot review a version they created, and a version can only be reviewed once.
- A specialist booking is rejected if any qualification expires before the booking ends.
- Overlapping bookings for the same specialist are rejected (checked inside a transaction).
- Every inspection records the engineer and the exact procedure version used.
- Important actions are written to the AuditLog table.

## Project structure

```
asterion-nexus/
  client/   React frontend (pages: Login, Documents, Reviews, Booking, Exceptions, Inspections)
  server/
    prisma/   schema.prisma, migrations, seed.js
    src/
      routes/       auth, documents, reviews, exceptions, bookings, inspections, procedures
      middleware/   authenticate, authorize
      lib/          prisma client
      app.js
```

## Run locally

Requirements: Node.js, Git, a PostgreSQL database (for example a free Neon project).

1. Clone the repository and install:
git clone https://github.com/Prekshya-raskoti/asterion-nexus.git
cd asterion-nexus/server
npm install
cd ../client
npm install

2. Create `server/.env`:
DATABASE_URL="postgresql://neondb_owner:npg_ZaqMsYLwC58J@ep-cool-sky-bjfefhoa.c-3.eu-west-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
JWT_SECRET=asterion_nexus_secret_key_change_later

3. Create tables and demo data:
cd server
npx prisma migrate dev
node prisma/seed.js

4. Start the backend: `npm run dev` in `server` (port 5000).
5. Start the frontend: `npm run dev` in `client` (port 5173).

## Demo users

All demo users have the password `password123`.

| Role | Email |
|---|---|
| Admin | admin@asterion.com |
| Engineer | engineer@asterion.com |
| Knowledge Steward | steward@asterion.com |
| Reviewer | reviewer@asterion.com |
| Project Manager | manager@asterion.com |
| Specialist | specialist@asterion.com |
| Client | client@asterion.com |

## API overview

| Area | Endpoints |
|---|---|
| Auth | POST /api/auth/login |
| Documents | GET/POST /api/documents, POST /api/documents/:id/versions, GET /api/documents/:id/history |
| Reviews | GET /api/reviews/pending, POST /api/reviews/versions/:id/review |
| Exceptions | POST /api/exceptions, GET /api/exceptions/pending, PATCH /api/exceptions/:id/decision |
| Procedures | GET/POST /api/procedures |
| Bookings | GET /api/bookings/specialists, POST /api/bookings, DELETE /api/bookings/:id |
| Inspections | POST /api/inspections, POST /api/inspections/:id/evidence, GET /api/inspections/:id |

## Known limitations

- Uploaded files are stored on the server disk, which is temporary on the free Render plan. Production would use cloud storage.
- Offline synchronisation and external system integration are out of scope.
- Email notifications are simulated, not sent.
- [add any other limitation you find]

## Use of AI tools

AI tools, including ChatGPT, were used during the development of this project as a support resource. They were mainly used to clarify technical concepts, understand React and Node.js implementation approaches, troubleshoot errors, and explore possible solutions when developing different features.

The overall system design, implementation decisions, feature integration, testing, and deployment were carried out as part of my own development work. AI-generated suggestions were reviewed, adapted where appropriate, and tested before being included in the project.

## Author

Prekshya Raskoti, MSc Software Engineering, University of West London.