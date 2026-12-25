# Car Workshop Management System — Starter Workspace

Starter workspace for the PT Taksu Teknologi Indonesia Laravel Code Test (2 Days).

This ZIP contains:
- The approved Phase 1 planning documents.
- The monorepo directory layout.
- A PowerShell bootstrap installer that creates a real Laravel 13 backend and Next.js 16 frontend.
- JWT package installation and API route bootstrap configuration.
- Environment templates and a Postman starter collection/environment.

> Important: this is a framework starter, not a completed business application. The 14 migrations, models, 66 API endpoints, business workflows, UI pages, and automated tests still need to be implemented and verified in Phase 2/3.

## 1. Prerequisites

Use PowerShell on Windows. Ensure these commands work in the same terminal:

```powershell
php -v
composer --version
node -v
npm -v
```

Requirements:
- PHP 8.3 or newer (the previously confirmed PHP 8.4.12 is compatible with Laravel 13).
- Composer.
- Node.js 20.9 or newer for Next.js 16.
- npm / npx.
- MySQL 8 running through Laragon.
- Internet connection for Composer and npm package installation.

## 2. Extract and bootstrap

Extract this ZIP to:

```text
C:\laragon\www\car-workshop
```

Open PowerShell in that folder, then run:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\bootstrap.ps1
```

The installer creates:
- `car-workshop-api` using `laravel/laravel:^13.0`.
- `car-workshop-cms` using `create-next-app@16` with TypeScript, Tailwind CSS, ESLint, App Router, and `src/` directory.
- `php-open-source-saver/jwt-auth:^2.10`, publishes its configuration, generates the Laravel app key and JWT secret, and sets JWT TTL to 1440 minutes (24 hours).
- `lucide-react` for frontend icons.
- The planned feature-oriented folder structure.

To install only one side:

```powershell
.\bootstrap.ps1 -BackendOnly
.\bootstrap.ps1 -FrontendOnly
```

The script will not overwrite a non-empty `car-workshop-api` or `car-workshop-cms` directory. If you already have code in either folder, back it up and move it before running the installer.

## 3. Configure MySQL

Start MySQL in Laragon and create a database named:

```sql
CREATE DATABASE car_workshop CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Open `car-workshop-api/.env` and verify these values. Adjust username/password to match your Laragon MySQL configuration:

```env
APP_NAME="Car Workshop API"
APP_URL=http://car-workshop-api.test

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=car_workshop
DB_USERNAME=root
DB_PASSWORD=

JWT_TTL=1440
```

The installer does not run migrations because the database credentials and database creation must be verified first. Once migrations are implemented, run:

```powershell
cd .\car-workshop-api
php artisan migrate --seed
```

## 4. Configure Laragon virtual host

Add/configure the Laragon virtual host so that:

```text
car-workshop-api.test -> C:\laragon\www\car-workshop\car-workshop-api\public
```

Then restart/reload Laragon services and confirm the hostname resolves locally. Alternatively, during development you may run Laravel directly:

```powershell
cd .\car-workshop-api
php artisan serve --host=127.0.0.1 --port=8000
```

If you use `artisan serve`, update the frontend API base URL accordingly.

## 5. Configure SMTP (Mailtrap)

In `car-workshop-api/.env`, add the SMTP credentials supplied by your Mailtrap inbox:

```env
MAIL_MAILER=smtp
MAIL_HOST=sandbox.smtp.mailtrap.io
MAIL_PORT=2525
MAIL_USERNAME=YOUR_MAILTRAP_USERNAME
MAIL_PASSWORD=YOUR_MAILTRAP_PASSWORD
MAIL_ENCRYPTION=tls
MAIL_FROM_ADDRESS="noreply@car-workshop.test"
MAIL_FROM_NAME="Car Workshop API"
```

Do not commit `.env` or real SMTP credentials.

## 6. Frontend configuration

The installer creates `car-workshop-cms/.env.local` with:

```env
NEXT_PUBLIC_APP_NAME="Car Workshop Management System"
NEXT_PUBLIC_API_BASE_URL=http://car-workshop-api.test/api/v1
```

Start Next.js:

```powershell
cd .\car-workshop-cms
npm run dev
```

Open `http://localhost:3000`.

To initialize shadcn/ui later:

```powershell
npx shadcn@latest init
```

## 7. Run backend

```powershell
cd .\car-workshop-api
php artisan serve
```

The starter health endpoint is:

```text
GET http://car-workshop-api.test/api/v1/health
```

Or when using `artisan serve`:

```text
GET http://127.0.0.1:8000/api/v1/health
```

## 8. Documentation

The `docs/` folder contains the latest planning documents supplied for this project:
- `erd.mmd`
- `state-machine.mmd`
- `api-contract-business-rules.md`
- `endpoint-inventory.md`
- `source/Laravel Code Test (2 Days) - Taksu.docx`

`postman/collection.json` and `postman/environment.json` are starter files. The full public Postman collection must be completed after endpoints are implemented and tested.

## 9. Git

From the workspace root:

```powershell
git init
git add .
git commit -m "chore: initialize car workshop workspace"
```

The root `.gitignore` excludes backend `.env`, `vendor/`, frontend `.env.local`, `node_modules/`, and `.next/`.

## 10. Current implementation status

| Area | Status |
|---|---|
| Workspace / monorepo structure | Starter included |
| Laravel 13 installation | Created by `bootstrap.ps1` |
| Next.js 16 installation | Created by `bootstrap.ps1` |
| JWT package | Installed by `bootstrap.ps1` |
| MySQL configuration | Template included; local credentials must be confirmed |
| 14 migrations and seeders | Not implemented yet |
| Models and relationships | Not implemented yet |
| 66 REST endpoints | Spec included; implementation pending |
| Business workflows | Spec included; implementation pending |
| SMTP notifications | Configuration template included; implementation pending |
| CMS pages and API integration | Folder structure included; implementation pending |
| Automated tests | Structure included; implementation pending |
| Full Postman collection | Starter only; completion pending |

Do not treat a directory or a planned endpoint as implemented until the code and tests exist.
