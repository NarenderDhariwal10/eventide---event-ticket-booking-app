# Eventide

**Make room for the moment.** Eventide is a full-stack event ticket booking app built with MongoDB, Express, React, and Node.js. Discover upcoming events, search by name, venue, category, dates, and price, reserve tickets, and manage bookings. Administrators can publish and maintain events and ticket inventory.

## Screenshots

### Event discovery

![homepage](screenshots/image1.png)
![Eventide event discovery dashboard](screenshots/image.png)

## What makes it ready for real use

- Persistent MongoDB storage; multi-document booking and cancellation changes run in MongoDB transactions.
- Inventory is decremented only when enough seats remain; concurrent requests cannot oversell an event.
- Booking totals preserve the ticket price at the time of purchase.
- Passwords are hashed, registration cannot assign admin privileges, and protected routes use expiring JWTs.
- Input is validated at API boundaries; duplicate emails and event codes return clear conflict responses.
- Responsive React SPA with accessible forms, event filters, booking controls, cancellation, and admin tools.
- Focused API integration tests exercise the core business rules against a disposable MongoDB replica set.

## Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, JavaScript, Vite, Tailwind CSS |
| API | Node.js, Express, JavaScript, Zod |
| Database | MongoDB, Mongoose |
| Authentication | bcrypt password hashing, signed JWT bearer tokens |
| Tests | Vitest, Supertest, `mongodb-memory-server` replica set |

## Run locally

### Prerequisites

- Node.js 20 or newer and npm
- Docker Desktop for the local MongoDB replica set, or a MongoDB replica set / Atlas connection string

### Install and configure

```powershell
Copy-Item .env.example .env
npm install
```

Edit `.env` and set a private `JWT_SECRET` (at least 32 random characters) and, if desired, new administrator credentials. Do not commit `.env`.

Start the local MongoDB replica set:

```powershell
docker compose up -d
```

The API uses MongoDB transactions to keep ticket inventory and booking records consistent. A replica set is required; a standalone MongoDB server is not sufficient. To use MongoDB Atlas instead, set `MONGODB_URI` to the Atlas replica-set URI and skip Docker.

### Create an administrator

The public registration endpoint always creates a regular user. To provision an admin account, set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `.env`, then run:

```powershell
npm run create-admin -w server
```

The script refuses to change the role of an existing account. Remove the admin credentials from `.env` after the one-time setup.

### Start the app

```powershell
npm run dev
```

- React app: <http://localhost:5173>
- API health: <http://localhost:4000/api/health>

The client uses `VITE_API_URL` (default `http://localhost:4000/api`). The API accepts `CLIENT_ORIGIN` as a comma-separated allowlist; for local development it defaults to the requesting origin.

### Build and test

```powershell
npm test
npm run build
```

The API integration tests start a temporary single-node MongoDB replica set, exercise real HTTP routes, and remove their test records between cases. No running local database is required for `npm test`.

## API

All JSON errors use a `message` field. Protected routes require `Authorization: Bearer <token>`. Public registration and login return a token and a safe user object; registration never accepts a role.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Create an account |
| `POST` | `/api/auth/login` | Public | Sign in |
| `GET` | `/api/events` | Public | List upcoming events |
| `GET` | `/api/events/search` | Public | Search upcoming events |
| `POST` | `/api/events` | Admin | Create an event |
| `PUT` | `/api/events/:id` | Admin | Update event details |
| `DELETE` | `/api/events/:id` | Admin | Delete an event |
| `POST` | `/api/events/:id/add-seats` | Admin | Increase available inventory |
| `POST` | `/api/events/:id/book` | User | Book one or more tickets |
| `GET` | `/api/bookings/me` | User | List the signed-in user's bookings |
| `POST` | `/api/bookings/:id/cancel` | Owner | Cancel a booking before the event starts |

Search accepts `name`, `venue`, `category`, `from`, `to`, `minPrice`, `maxPrice`, `page`, and `limit`. Ticket count must be a positive whole number. A cancellation is allowed once, by its owner, before the event begins; seats are restored in the same transaction that marks the booking cancelled.

### Event request example

```json
{
  "code": "NIGHT-001",
  "name": "Night Garden",
  "venue": "The Glasshouse",
  "category": "concert",
  "startsAt": "2027-05-22T19:30:00.000Z",
  "ticketPrice": 42.5,
  "seatsAvailable": 180,
  "description": "An evening of live music under the stars."
}
```



## Tests

The suite covers authentication response safety and duplicate accounts, admin-only event creation, unique event codes, event filtering, inventory-safe booking, invalid and excessive ticket counts, past-event rejection, booking price snapshots, cancellation ownership, and inventory restoration. Run `npm test` for the current report.

## My AI Usage

I used **GitHub Copilot through Copilot SDK in VS Code** to help plan the work, draft tests, implement parts of the API and React interface, and troubleshoot setup issues. I chose the MERN stack and reviewed the code, with particular attention to role assignment, transaction boundaries, inventory, and booking ownership. AI assistance sped up implementation; I used the integration tests and production build to verify the result.

The assessment asks for a complete, unedited AI conversation export under `prompts/`. This VS Code Copilot session does not provide an export file through the project workspace. Before submission, add the raw conversation export from the Copilot UI (or a complete verbatim transcript if export is unavailable); do not treat a prompt summary as a substitute.

## Project layout

```text
client/       React single-page app
server/       Express API, Mongoose models, and integration tests
prompts/      Raw AI conversation export for the final submission
screenshots/  Captures of the running application
docker-compose.yml  Local MongoDB replica set
```
