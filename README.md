# Pennywise Expense Tracker

A lightweight personal finance tracker with a static HTML/CSS/JavaScript frontend and a Node.js/Express, MongoDB, and JWT API.

## Demo and features

The frontend is published at [vidushi-expense-app.netlify.app](https://vidushi-expense-app.netlify.app). The app supports:

- Account registration/sign-in and an explicit device-only mode when cloud service is unavailable.
- Adding, editing, searching, filtering, duplicating, and deleting income and expense entries.
- Month-based income, expense, and balance summaries; category and six-month spending charts.
- Monthly per-category budgets with progress/over-budget indicators.
- Monthly recurring transaction rules with due-occurrence creation and duplicate protection; due rows materialize when the API/dashboard is accessed (no separate background scheduler is configured).
- CSV export of the currently filtered transaction list and a JSON backup containing account profile, transactions, budgets, and recurring rules.
- Password-reset emails using expiring, single-use tokens; login/register rate limits; password-confirmed account deletion.

Device-only records remain in that browser and are not synchronized with an account. Browser/device data is not a substitute for a downloaded backup.

## Local development

1. In `expense-tracker/`, run `npm ci`.
2. Create `expense-tracker/.env` with `MONGO_URI=<your MongoDB connection string>` and `JWT_SECRET=<a long random secret>`.
3. Run `npm run dev` in `expense-tracker/` (API on port 5000).
4. Serve the repository root with a static HTTP server and open `index.html`. On localhost, the frontend defaults to `http://localhost:5000/api`.
5. Run `npm test` and `npm run check` in `expense-tracker/` to execute unit tests and syntax checks.

The frontend files are kept in the repository root and duplicated in `expense-tracker/` for the API service bundle. Keep both copies synchronized when editing. The public API URL is configured in `config.js` as a URL ending in `/api`; it contains no secrets.

## Deploy the cloud API

Deploy the `expense-tracker/` directory as the Railway service root. The included `railway.json` sets `npm start` and `/health`. Configure these server secrets/environment variables:

- `MONGO_URI`: MongoDB Atlas connection string.
- `JWT_SECRET`: long random signing secret (never commit or expose it).
- `PORT`: supplied by Railway at runtime.

After deployment, set the new public API base in the root `config.js`, for example `https://your-api-domain.example/api`, and redeploy the Netlify frontend. Existing cloud accounts and sync require a working API connected to the same database; the previous Railway URL returned “Application not found,” so the API must be redeployed before cloud sign-in, budgets, recurrence, exports, or deletion can work online. Device-only mode remains available meanwhile.

## Password-reset email

To enable password reset, configure these Railway variables in addition to the API/database settings:

- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `EMAIL_FROM`.
- `APP_URL`: the frontend origin, such as `https://vidushi-expense-app.netlify.app` (no `/api` path).
- Optional `SMTP_SECURE=true` for implicit TLS (commonly port 465); leave false for STARTTLS providers (commonly port 587).

Reset links expire after 30 minutes, are single-use, and invalidate existing sessions when the password changes. The API uses an in-memory rate limiter; limits are per process and are not shared across multiple API instances.

## Data deletion

The account deletion endpoint requires the current password and removes the user's transactions, budgets, recurring rules, and account record in a MongoDB transaction. Use a MongoDB replica set/Atlas deployment with transaction support. Deletion is permanent; download a JSON backup first if a copy is needed.

Never commit `.env` or publish SMTP/JWT/database credentials.
