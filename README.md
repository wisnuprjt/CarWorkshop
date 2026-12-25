# Car Workshop Management System

<table>
  <tr>
    <td width="33%" align="center"><a href="docs/screenshots/admin-jobs.png"><img src="docs/screenshots/admin-jobs.png" alt="Admin portal: Job Management"></a><br><sub>Admin: Job Management</sub></td>
    <td width="33%" align="center"><a href="docs/screenshots/owner-dashboard.png"><img src="docs/screenshots/owner-dashboard.png" alt="Car owner portal: My Garage dashboard"></a><br><sub>Car owner: My Garage</sub></td>
    <td width="33%" align="center"><a href="docs/screenshots/mechanic-jobs.png"><img src="docs/screenshots/mechanic-jobs.png" alt="Mechanic portal: My Jobs"></a><br><sub>Mechanic: My Jobs</sub></td>
  </tr>
</table>

A workshop management system built for the PT Taksu Teknologi Indonesia Laravel code test. A Laravel 13 REST API runs the workflow: the admin writes a diagnosis and service proposal, the car owner approves it, mechanics carry out the jobs, and the owner inspects the result, with rework until they are satisfied, after which an invoice is issued. A Next.js 16 app provides separate portals for admins, car owners and mechanics.

```
car-workshop-api/   Laravel 13 API (PHP 8.4, MySQL 8, JWT)
car-workshop-cms/   Next.js 16 app (React 19, TypeScript, Tailwind 4)
docs/               ERD, state machine, API contract and business rules, endpoint inventory
postman/            Postman collection and local environment
```

## Requirements

- PHP 8.3+ (developed on 8.4.12) and Composer
- MySQL 8 (developed on 8.0.30 via Laragon)
- Node.js 20.9+ and npm

## Running locally

### 1. API

```bash
cd car-workshop-api
composer install
cp .env.example .env
php artisan key:generate
php artisan jwt:secret
```

Create an empty database and point `.env` at it (`DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`):

```sql
CREATE DATABASE car_workshop CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

```bash
php artisan migrate --seed
php artisan serve            # http://127.0.0.1:8000, health check: /api/v1/health
```

Email notifications use SMTP. Put Mailtrap (or any SMTP) credentials in `MAIL_USERNAME` / `MAIL_PASSWORD`. If they are empty, notifications are skipped and a warning is written to `storage/logs/laravel.log`; the workflow itself is unaffected.

### 2. Web app

```bash
cd car-workshop-cms
npm install
cp .env.example .env.local   # API_BASE_URL=http://127.0.0.1:8000/api/v1
npm run dev                  # http://localhost:3000
```

### 3. Sign in

The seeder creates these accounts, all with the password `Password123!`:

| Role | Email |
|---|---|
| Admin | `admin@car-workshop.test` |
| Car owner | `owner@car-workshop.test` |
| Car owner | `owner2@car-workshop.test` |
| Mechanic | `mechanic1@car-workshop.test` |
| Mechanic | `mechanic2@car-workshop.test` |

The seeder also creates one repair order at each stage of the workflow, so every screen has data:

| Code | Vehicle | Owner | Status |
|---|---|---|---|
| RO-2026-00001 | Toyota Avanza, DK 1234 AB | owner | pending diagnosis |
| RO-2026-00002 | Honda Brio, DK 5678 CD | owner2 | awaiting approval |
| RO-2026-00003 | Suzuki Ertiga, DK 9012 EF | owner | completed, after one rework round, with invoice |
| RO-2026-00004 | Mitsubishi Xpander, DK 3456 GH | owner2 | rework required, open complaint |
| RO-2026-00005 | Honda Jazz, DK 7890 IJ | owner | in progress (mechanic1 started, mechanic2 assigned) |
| RO-2026-00006 | Toyota Rush, DK 2468 KL | owner | ready for inspection |

Repair orders 00003 to 00006 are produced by calling the real services (`DemoWorkflowSeeder`), not by inserting rows, so they have consistent jobs, histories and invoices. The seeders can be re-run safely; existing records are skipped.

## Workflow

1. **Intake**: the admin selects or registers the car owner and the vehicle, then opens a repair order (`pending_diagnosis`).
2. **Proposal**: the admin records the diagnosis, adds services from the catalog and submits the proposal. Prices are copied onto the repair items when they are added, so later catalog changes do not alter a proposal. The owner is emailed.
3. **Decision**: the owner approves or rejects. Approval creates one regular job per repair item.
4. **Work**: the admin assigns one or more mechanics to each job and can revoke an assignment. A job is done when every non-revoked assignment is done. The repair order moves to `in_progress` when the first mechanic starts, and to `ready_for_inspection` when all jobs are done.
5. **Inspection**: the owner reviews every complaint awaiting re-inspection and may add new ones. The API decides the result: any unresolved or new complaint means `not_satisfied`, which sends the order to `rework_required`. The admin then creates rework jobs for the complaints and the cycle repeats.
6. **Completion**: a satisfied inspection completes the order and issues the invoice from the repair item snapshots.

The admin can cancel a repair order until the first mechanic starts work.

```mermaid
stateDiagram-v2
    direction LR

    [*] --> PendingDiagnosis

    state "Pending Diagnosis" as PendingDiagnosis
    state "Awaiting Approval" as AwaitingApproval
    state "Approved" as Approved
    state "Rejected" as Rejected
    state "In Progress" as InProgress
    state "Ready for Inspection" as ReadyForInspection
    state "Rework Required" as ReworkRequired
    state "Completed" as Completed
    state "Cancelled" as Cancelled

    PendingDiagnosis --> AwaitingApproval: Admin submits valid proposal

    AwaitingApproval --> Approved: Owner approves proposal and system creates regular Jobs
    AwaitingApproval --> Rejected: Owner rejects proposal

    Approved --> InProgress: First assigned mechanic starts regular work

    InProgress --> ReadyForInspection: All Jobs done and no open or rework-in-progress complaints

    ReadyForInspection --> Completed: Owner satisfied, all complaints resolved, system issues invoice

    ReadyForInspection --> ReworkRequired: New complaint or unresolved complaint review

    ReworkRequired --> InProgress: First assigned rework mechanic starts work

    PendingDiagnosis --> Cancelled: Admin cancels
    AwaitingApproval --> Cancelled: Admin cancels before work starts
    Approved --> Cancelled: Admin cancels before any mechanic starts

    Completed --> [*]
    Rejected --> [*]
    Cancelled --> [*]
```

Complaints move `open → rework_in_progress` (rework job created) `→ awaiting_reinspection` (rework done) `→ resolved` (owner confirms). A complaint the owner marks unresolved stays `awaiting_reinspection` until the admin creates another rework job for it.

## Architecture

### API

- **Request flow**: FormRequest (validation) → controller → service → Eloquent, with responses shaped by API Resources. Controllers do not contain business logic.
- **Who and when**: policies decide *who* may act (role, ownership, own assignment). Services decide *when* (current state). A wrong role returns 403; a valid actor in the wrong state returns 409 with the reason.
- **Consistency**: every state change runs in a database transaction and locks rows in one fixed order (repair order → job → assignment) to avoid deadlocks. Each repair order and job status change is recorded in an append-only history table.
- **Money**: decimal columns, with all arithmetic done in integer cents (`App\Support\Money`). Totals are always computed on the server.
- **Authentication**: JWT (`php-open-source-saver/jwt-auth`), 24-hour TTL. The role is read from the database on every request, not from the token, so deactivating a user or changing a role takes effect immediately. Logout blacklists the token.
- **Ownership**: owners and mechanics only see their own records. Another owner's repair order returns 404, not 403, so its existence is not revealed.
- **Email**: proposal submitted (owner), proposal approved or rejected (admins), mechanic assigned (mechanic), ready for inspection (owner), inspection not satisfied (owner and admins), invoice issued (owner). Emails are sent after the transaction commits.

### Web app

- **No token in the browser**: the browser never holds the JWT. Next.js route handlers act as a backend-for-frontend: login stores the token in an `HttpOnly`, `SameSite=Lax` cookie, and `/api/backend/*` forwards requests to Laravel with the bearer token.
- **Route protection**: `src/proxy.ts` redirects requests without a session cookie to `/login` before rendering. Each portal layout then confirms the user and role with Laravel (`RoleGate`) and redirects anyone with the wrong role.
- **Sign-out**: sign-out revokes the token in Laravel, clears the cookie and performs a full page load, so no cached page of the previous user can be reached with the Back button. Other open tabs follow a sign-out.
- **Portals**:
  - Admin: master data, a vehicle intake wizard, repair orders and proposals, job assignment and rework, invoices.
  - Owner: vehicles, proposal approval, inspections, invoices.
  - Mechanic: assigned jobs with start and complete.

## Database

14 tables: 13 domain tables plus `users`. Laravel's own queue tables are not shown. The framework queue table is renamed to `queue_jobs` because `jobs` is a domain table.

```mermaid
erDiagram
    direction LR

    %% ==========================================
    %% 1. USERS
    %% ==========================================

    USERS {
        bigint id PK
        varchar name
        varchar email UK
        varchar password
        varchar role
        boolean is_active
        timestamp email_verified_at
        timestamp created_at
        timestamp updated_at
    }

    %% ==========================================
    %% 2. VEHICLES
    %% ==========================================

    VEHICLES {
        bigint id PK
        bigint owner_id FK
        varchar license_plate UK
        varchar brand
        varchar model
        smallint production_year
        varchar color
        timestamp created_at
        timestamp updated_at
    }

    %% ==========================================
    %% 3. SERVICES
    %% ==========================================

    SERVICES {
        bigint id PK
        varchar name UK
        text description
        decimal price
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    %% ==========================================
    %% 4. REPAIR_ORDERS
    %% ==========================================

    REPAIR_ORDERS {
        bigint id PK
        varchar code UK
        bigint vehicle_id FK
        bigint created_by_id FK
        varchar status
        text diagnosis
        timestamp received_at
        timestamp proposal_submitted_at
        timestamp approved_at
        timestamp rejected_at
        timestamp completed_at
        timestamp cancelled_at
        timestamp created_at
        timestamp updated_at
    }

    %% ==========================================
    %% 5. REPAIR_ITEMS
    %% ==========================================

    REPAIR_ITEMS {
        bigint id PK
        bigint repair_order_id FK
        bigint service_id FK
        varchar service_name_snapshot
        text description_snapshot
        decimal unit_price_snapshot
        integer quantity
        decimal subtotal
        text notes
        timestamp created_at
        timestamp updated_at
    }

    %% ==========================================
    %% 6. JOBS
    %% ==========================================

    JOBS {
        bigint id PK
        bigint repair_order_id FK
        bigint repair_item_id FK
        bigint complaint_id FK
        bigint created_by_id FK
        varchar job_code UK
        varchar job_type
        varchar title
        text description
        varchar status
        timestamp started_at
        timestamp completed_at
        timestamp created_at
        timestamp updated_at
    }

    %% ==========================================
    %% 7. JOB_ASSIGNMENTS
    %% ==========================================

    JOB_ASSIGNMENTS {
        bigint id PK
        bigint job_id FK
        bigint mechanic_id FK
        bigint assigned_by_id FK
        smallint assignment_round
        varchar status
        timestamp assigned_at
        timestamp started_at
        timestamp completed_at
        timestamp revoked_at
        bigint revoked_by_id FK
        text revocation_reason
        timestamp created_at
        timestamp updated_at
    }

    %% ==========================================
    %% 8. INSPECTIONS
    %% ==========================================

    INSPECTIONS {
        bigint id PK
        bigint repair_order_id FK
        bigint inspected_by_id FK
        varchar result
        text notes
        timestamp inspected_at
        timestamp created_at
        timestamp updated_at
    }

    %% ==========================================
    %% 9. COMPLAINTS
    %% ==========================================

    COMPLAINTS {
        bigint id PK
        bigint repair_order_id FK
        bigint reported_by_id FK
        varchar complaint_code UK
        text description
        varchar status
        timestamp resolved_at
        timestamp created_at
        timestamp updated_at
    }

    %% ==========================================
    %% 10. COMPLAINT_INSPECTION_REVIEWS
    %% ==========================================

    COMPLAINT_INSPECTION_REVIEWS {
        bigint id PK
        bigint complaint_id FK
        bigint inspection_id FK
        bigint reviewed_by_id FK
        varchar result
        text notes
        timestamp reviewed_at
        timestamp created_at
        timestamp updated_at
    }

    %% ==========================================
    %% 11. INVOICES
    %% ==========================================

    INVOICES {
        bigint id PK
        bigint repair_order_id FK,UK
        varchar invoice_number UK
        decimal subtotal
        decimal total
        varchar status
        timestamp issued_at
        timestamp created_at
        timestamp updated_at
    }

    %% ==========================================
    %% 12. INVOICE_ITEMS
    %% ==========================================

    INVOICE_ITEMS {
        bigint id PK
        bigint invoice_id FK
        bigint repair_item_id FK,UK
        varchar description_snapshot
        integer quantity
        decimal unit_price
        decimal line_total
        timestamp created_at
        timestamp updated_at
    }

    %% ==========================================
    %% 13. REPAIR_ORDER_STATUS_HISTORIES
    %% ==========================================

    REPAIR_ORDER_STATUS_HISTORIES {
        bigint id PK
        bigint repair_order_id FK
        bigint changed_by_id FK
        varchar from_status
        varchar to_status
        text notes
        timestamp changed_at
        timestamp created_at
    }

    %% ==========================================
    %% 14. JOB_STATUS_HISTORIES
    %% ==========================================

    JOB_STATUS_HISTORIES {
        bigint id PK
        bigint job_id FK
        bigint changed_by_id FK
        varchar from_status
        varchar to_status
        text notes
        timestamp changed_at
        timestamp created_at
    }

    %% ==========================================
    %% RELATIONSHIPS
    %% ==========================================

    %% User and Vehicle
    USERS ||--o{ VEHICLES : owns

    %% User and Repair Order
    USERS ||--o{ REPAIR_ORDERS : creates
    VEHICLES ||--o{ REPAIR_ORDERS : receives

    %% Repair Order and Repair Items
    REPAIR_ORDERS ||--o{ REPAIR_ITEMS : contains
    SERVICES ||--o{ REPAIR_ITEMS : references

    %% Repair Order and Jobs
    REPAIR_ORDERS ||--o{ JOBS : contains

    REPAIR_ITEMS o|--o| JOBS : generates_regular_job

    COMPLAINTS o|--o{ JOBS : generates_rework_jobs

    USERS ||--o{ JOBS : creates_job

    %% Job and Mechanic Assignments
    JOBS ||--o{ JOB_ASSIGNMENTS : has_assignments
    USERS ||--o{ JOB_ASSIGNMENTS : assigned_as_mechanic
    USERS ||--o{ JOB_ASSIGNMENTS : assigned_by_admin
    USERS o|--o{ JOB_ASSIGNMENTS : revokes_assignment

    %% Repair Order and Inspections
    REPAIR_ORDERS ||--o{ INSPECTIONS : has_inspections
    USERS ||--o{ INSPECTIONS : performs_inspection

    %% Complaint and Inspection Reviews
    COMPLAINTS ||--o{ COMPLAINT_INSPECTION_REVIEWS : has_reviews
    INSPECTIONS ||--o{ COMPLAINT_INSPECTION_REVIEWS : evaluates_complaints

    %% User and Complaint
    USERS ||--o{ COMPLAINTS : reports

    %% User and Complaint Reviews
    USERS ||--o{ COMPLAINT_INSPECTION_REVIEWS : reviews

    %% Repair Order and Invoice
    REPAIR_ORDERS ||--o| INVOICES : generates

    %% Invoice and Invoice Items
    INVOICES ||--|{ INVOICE_ITEMS : contains
    REPAIR_ITEMS ||--o| INVOICE_ITEMS : billed_as

    %% Repair Order Status History
    REPAIR_ORDERS ||--o{ REPAIR_ORDER_STATUS_HISTORIES : tracks
    USERS o|--o{ REPAIR_ORDER_STATUS_HISTORIES : changes

    %% Job Status History
    JOBS ||--o{ JOB_STATUS_HISTORIES : tracks
    USERS o|--o{ JOB_STATUS_HISTORIES : changes


    %% ==========================================
    %% JOB SOURCE RULES
    %% Regular Job: repair_item_id NOT NULL, complaint_id NULL
    %% Rework Job: repair_item_id NULL, complaint_id NOT NULL
    %% The relationships below describe these conditional Job subsets.

    %% ADDITIONAL DATABASE CONSTRAINTS
    %% ==========================================

    %% JOB_ASSIGNMENTS
    %% UNIQUE (job_id, mechanic_id, assignment_round)

    %% COMPLAINT_INSPECTION_REVIEWS
    %% UNIQUE (complaint_id, inspection_id)

    %% JOBS
    %% Regular: repair_item_id NOT NULL, complaint_id NULL
    %% Rework: repair_item_id NULL, complaint_id NOT NULL

    %% REWORK INTEGRITY
    %% jobs.repair_order_id must match complaints.repair_order_id

    %% REGULAR JOB INTEGRITY
    %% jobs.repair_order_id must match repair_items.repair_order_id

    %% INVOICES
    %% UNIQUE (repair_order_id)
    %% API V1 invoice status: issued

    %% INVOICE_ITEMS
    %% UNIQUE (repair_item_id)
```

Two composite foreign keys keep data from crossing repair orders. A job's repair item, or its complaint for rework jobs, must belong to the job's own repair order. A check constraint on `jobs` enforces that a regular job has a repair item and a rework job has a complaint.

## API

Base URL: `http://127.0.0.1:8000/api/v1`. There are 66 endpoints, all documented in [`docs/endpoint-inventory.md`](docs/endpoint-inventory.md), with the business rules in [`docs/api-contract-business-rules.md`](docs/api-contract-business-rules.md).

Every response uses the same envelope:

```json
{ "success": true, "message": "Repair Order retrieved successfully.", "data": { }, "meta": { "current_page": 1, "per_page": 10, "total": 42, "last_page": 5 } }
```

```json
{ "success": false, "message": "Invalid state transition", "errors": { "status": ["Only a Repair Order ready for inspection can be inspected."] } }
```

| Status | Meaning |
|---|---|
| 401 | Missing, expired or revoked token |
| 403 | Authenticated, but the role may not use this endpoint |
| 404 | Not found, or belongs to another owner or mechanic |
| 409 | Valid request, but not allowed in the current state |
| 422 | Validation failed; `errors` holds the messages per field |
| 429 | Too many login attempts (5 per minute) |

### Postman

Import `postman/collection.json` and `postman/environment.json`, select the **Car Workshop · Local** environment, then run the collection top to bottom with the Collection Runner. It signs in as each role, creates its own master data and takes a new repair order through proposal, approval, assignment, a not-satisfied inspection, rework, a satisfied inspection and the invoice. It then covers the cancel and reject paths and each error status. Every one of the 66 endpoints is called, and each request checks its status code and the key fields of the response.

Public link (collection and **Car Workshop · Local** environment): https://documenter.getpostman.com/view/61057195/2sBYPzVqqg

Use **Run in Postman** on that page to import both, or import the files from `postman/` in this repository.

Run it against freshly seeded data. Because of the login rate limit, wait a minute between full runs.

## Tests

```bash
cd car-workshop-api
php artisan test        # uses in-memory SQLite, no MySQL needed
```

The feature tests cover authentication and token revocation, role and ownership checks, the error envelope, master data, the full repair order workflow including rework, proposal decisions, assignment start/complete/revoke, invoices and money arithmetic.

The web app has no automated UI tests; `npm run lint` and `npm run build` are the checks there.

## Known limitations

- Emails are sent synchronously after commit. A failed send is logged and not retried; there is no queue worker to run.
- Timestamps are stored and returned in UTC (ISO 8601). The web app displays them in the browser's time zone.
- Seeded repair orders have sequential codes (`RO-2026-00001`); orders created in the app get a random suffix (`RO-2026-8YGIIUIGSA`).
- Accounts are created by the admin only. There is no self-registration or password reset.
- List endpoints return at most 100 items per page. The mechanic portal shows the latest 100 jobs.
