# Expense Tracker

A full-stack expense tracker built with Node.js, Express, MongoDB, and JWT authentication.

## Live Demo
🌐 [https://vidushi-expense-app.netlify.app](https://vidushi-expense-app.netlify.app)

## Features
- User registration and login
- JWT authentication
- Add, view, edit, search, filter, and delete income and expenses
- Financial summary with income, spending, and balance
- Per-user transaction ownership and server-side validation
- Optional device-only mode for local records when no account/API is available (data stays in that browser and does not sync)

## Tech Stack
- **Frontend:** HTML, CSS, JavaScript
- **Backend:** Node.js, Express
- **Database:** MongoDB Atlas
- **Auth:** JWT + bcrypt
- **Deployed on:** Netlify + Railway

## Run locally

1. In `expense-tracker/`, run `npm ci`.
2. Create `expense-tracker/.env` with `MONGO_URI=<your MongoDB connection string>` and `JWT_SECRET=<a long random secret>`.
3. Run `npm run dev` in `expense-tracker/` (API on port 5000).
4. Serve the repository root with a static HTTP server and open `index.html`. On `localhost` the frontend automatically calls `http://localhost:5000/api`.

The frontend is deployed from the repository root; the Express API is in `expense-tracker/`. The frontend’s production API URL is defined in both copies of `index.html` and `dashboard.html`. Deploy the API and update that URL before relying on cloud accounts. Device-only mode is an explicit browser-local fallback, not a cloud backup. Never commit `.env` or publish a JWT secret.

For cloud accounts, deploy the backend with `expense-tracker/` as the service root, `npm start` as the start command, and `/health` as the health check. Configure `MONGO_URI` and `JWT_SECRET` in the host’s secret settings, then point the frontend’s `API_BASE` at the new public `/api` URL.
