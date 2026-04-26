# Scavenger Hunt Cybersecurity Game

A simple local full-stack implementation of the project described in the SRS and SDS.

## What is included

- **frontend/** — React + Vite client
- **backend/** — Express API
- **SQLite database** — stored in `backend/data/scavenger-hunt.db`
- **seed data** — demo user, challenges, prize config
- **README setup instructions**

## Features implemented

- User registration and login
- Demo CAPTCHA checkbox
- Password minimum length check
- Start or reset game session
- Multiple challenge types:
  - True/False
  - Multiple Choice
  - Simple cryptography
- Server-side answer validation
- Player progress tracking
- Search radius reduction after correct answers
- Final prize location reveal after all challenges
- Simulated NFC claim flow
- Winner determination using server-side timestamp
- Leaderboard view
- SQLite persistence

## Tech stack

### Frontend
- React
- TypeScript
- Vite

### Backend
- Node.js
- Express
- better-sqlite3
- bcryptjs
- uuid

## Local setup

### 1. Install dependencies
From the project root:

```bash
npm run install:all
```

Or install separately:

```bash
npm install --prefix backend
npm install --prefix frontend
```

### 2. Seed the database

```bash
npm run seed
```

This creates the SQLite database and inserts demo data.

### 3. Start the backend

```bash
npm run dev:backend
```

Backend runs at:

```text
http://localhost:4000
```

### 4. Start the frontend
Open a second terminal and run:

```bash
npm run dev:frontend
```

Frontend runs at:

```text
http://localhost:5173
```

## Demo login

```text
username: demo
password: password1234
```

## API overview

### Auth
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`

### Game
- `GET /api/challenges`
- `POST /api/game/start`
- `GET /api/game/progress`
- `POST /api/challenges/:id/submit`
- `POST /api/claim`
- `GET /api/leaderboard`

## Database tables

- `players`
- `challenge`
- `game_session`
- `player_progress`
- `nfc_claim`
- `game_config`

## Notes

- This is the **easiest practical runnable version**.
- The map is a placeholder visual instead of Google Maps.
- CAPTCHA is simulated with a checkbox.
- NFC is simulated through a claim button after prize reveal.
- Sessions are stored in backend memory, so restarting the backend logs users out.

## Best next upgrades

1. Replace demo CAPTCHA with reCAPTCHA or hCaptcha.
2. Replace fake map with Google Maps.
3. Replace in-memory sessions with JWT or database-backed sessions.
4. Add admin pages for managing challenges and game configuration.
5. Add real NFC URL handling for deployment.
6. Hash passwords with stronger production settings and add rate limiting.
