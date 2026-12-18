# EventPass

Event registration and QR check-in for college events.

Organisers publish an event with a seat limit. Students register and get a QR ticket. At the entrance, volunteers scan tickets with a phone or laptop camera. Every seat is counted, and every ticket can be used exactly once.

![EventPass home page](docs/screenshots/home.png)

## The problem

College fests, workshops and club events usually run on a Google Form for sign-ups and a printed list at the gate. That causes three problems:

1. **Overbooking.** The form doesn't stop at the venue's capacity.
2. **Slow, error-prone entry.** Volunteers search a printed list by name while a queue builds.
3. **Ticket sharing.** A screenshot of a "confirmation" can be shown by several people.

EventPass fixes all three: registration stops at capacity, entry is a one-second scan, and a ticket that's already been used is rejected with the time and name of the first scan.

## Features

**For students (attendees)**
- Browse and search upcoming events, filter by category, and see past events
- Event pages with a live countdown and seats-left meter
- One-click registration with a QR ticket (holographic ticket design)
- "My tickets" with upcoming and past tickets
- Save the QR code as an image, or add the event to a calendar (.ics)
- Cancel a registration before the event starts, which frees the seat

**For organisers**
- Create, edit and cancel events, with validation on both client and server
- Dashboard with totals for events, tickets issued and check-ins
- Gate scanner using the device camera, with sound and vibration feedback and a manual code entry fallback
- Clear scan results: *Entry allowed*, *Already used (with time and scanner)*, *Wrong event*, *Cancelled ticket* or *Not a valid ticket*
- Live event page that refreshes every 5 seconds: check-in rate, arrivals per 15 minutes, latest arrivals and a searchable attendee list
- Manual check-in and undo for mistakes
- Export attendees to CSV

**Engineering highlights**
- **No overbooking, even under load.** A seat is reserved with one atomic MongoDB update (`registeredCount < capacity` plus `$inc` in a single operation). Tested by firing 15 simultaneous registrations at a 5-seat event.
- **No double entry.** Check-in is one atomic update that only matches an unused ticket. Tested by scanning the same ticket from three "gates" at once.
- **Unguessable tickets.** Ticket codes are 128-bit random values. The QR contains only the code, never personal data.
- **Security basics:** bcrypt password hashing, JWT auth, role-based access, ownership checks on every organiser route, rate-limited login, Helmet headers, regex-escaped search, CSV formula-injection protection
- **Consistent errors:** every error returns `{ message }` JSON with the right status code, plus field-level validation errors
- **Accessible UI:** keyboard focus styles, labelled controls, live regions for scan results, and animations that switch off when the system asks for reduced motion

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, React Router, Tailwind CSS v4, Motion (animations), Axios, qrcode.react, html5-qrcode, Sonner (toasts) |
| Backend | Node.js, Express 5, express-validator, JSON Web Tokens, bcryptjs, Helmet, express-rate-limit |
| Database | MongoDB Atlas with Mongoose |
| Testing | Jest, Supertest, mongodb-memory-server |
| AI tool | Code0 (VS Code extension) |

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React app<br/>pages + components]
    Cam[Camera<br/>html5-qrcode]
  end
  subgraph API[Express API]
    MW[Middleware<br/>helmet, cors, auth, validation]
    C[Controllers<br/>auth, events, registrations, check-in]
    EH[Central error handler]
  end
  DB[(MongoDB Atlas<br/>users, events, registrations)]

  Cam --> UI
  UI -- "JSON over HTTPS, JWT in Authorization header" --> MW --> C --> DB
  C -. errors .-> EH
```

### Folder structure

```
eventpass/
├── client/                 React frontend (Vite)
│   └── src/
│       ├── api/            Axios instance, token handling, error helpers
│       ├── context/        AuthContext (logged-in user, login/logout)
│       ├── components/     UI kit, Ticket, EventCard, Layout, dialogs
│       ├── lib/            date formatting, categories, calendar file, scan sounds
│       └── pages/          one file per screen
├── server/                 Express API
│   ├── src/
│   │   ├── config/         environment variables, database connection
│   │   ├── models/         User, Event, Registration (Mongoose)
│   │   ├── controllers/    request handlers (business logic)
│   │   ├── routes/         URL → validation → controller
│   │   ├── middleware/     auth, validation, error handling
│   │   ├── utils/          AppError, shared helpers
│   │   └── scripts/seed.js demo data
│   ├── tests/              Jest + Supertest integration tests
│   └── server.js           entry point
└── docs/screenshots/
```

### Data model

| Collection | Key fields |
|---|---|
| **users** | name, email (unique), password (bcrypt hash, never returned), role: `attendee` or `organizer` |
| **events** | title, description, category, venue, startsAt, endsAt, capacity, registeredCount, checkedInCount, status (`published` / `cancelled`), organizer |
| **registrations** | event, user, ticketCode (unique), status (`confirmed` / `cancelled`), checkedInAt, checkedInBy. Unique index on (event, user) |

### How the two race conditions are handled

**Last seat.** Reading the count and then saving would let two requests both see "1 seat left". Instead, the seat is reserved in one operation:

```js
Event.findOneAndUpdate(
  { _id, status: 'published', capacity, registeredCount: { $lt: capacity } },
  { $inc: { registeredCount: 1 } }
)
```

MongoDB applies the condition and the increment atomically, so only one request can match for the last seat. The ticket is created afterwards. If that fails (for example, a double-click hits the unique index), the seat is released again.

**Same ticket scanned twice.** Check-in uses:

```js
Registration.findOneAndUpdate(
  { ticketCode, event, status: 'confirmed', checkedInAt: null },
  { $set: { checkedInAt: now, checkedInBy } }
)
```

Only the first scan matches `checkedInAt: null`. Later scans fall through to a lookup that explains why the ticket was refused.

### API

All endpoints are under `/api`. 🔒 = needs `Authorization: Bearer <token>`, 🎟️ = organiser of that event only.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/auth/register` | Create an account (`name`, `email`, `password`, `role`) |
| POST | `/auth/login` | Log in, returns a JWT |
| GET | `/auth/me` 🔒 | Current user |
| GET | `/events?q=&category=&when=upcoming\|past\|all&page=` | List published events |
| GET | `/events/:id` | Event details (plus your registration if logged in) |
| GET | `/events/mine` 🔒 | Organiser's events and totals |
| POST | `/events` 🔒 | Create an event (organisers) |
| PATCH | `/events/:id` 🎟️ | Edit an event |
| POST | `/events/:id/cancel` 🎟️ | Cancel an event |
| POST | `/events/:id/register` 🔒 | Register, returns a ticket |
| DELETE | `/events/:id/register` 🔒 | Cancel my registration |
| GET | `/tickets` 🔒 | My tickets (upcoming and past) |
| GET | `/tickets/:id` 🔒 | One of my tickets |
| POST | `/events/:id/check-in` 🎟️ | Scan a ticket (`ticketCode`) |
| DELETE | `/events/:id/check-in/:registrationId` 🎟️ | Undo a check-in |
| GET | `/events/:id/attendees` 🎟️ | Attendees, stats and recent check-ins |
| GET | `/events/:id/attendees/export` 🎟️ | CSV download |

Check-in responses: `200 { result: 'ADMITTED', attendee, stats }`, or an error with a `reason` of `INVALID` (404), `WRONG_EVENT` (400), `CANCELLED` (409) or `ALREADY_CHECKED_IN` (409, with who and when).

## Setup and installation

**You need:** Node.js 20 or newer, Git, and a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster (or MongoDB running locally).

```bash
git clone https://github.com/YOUR_USERNAME/eventpass.git
cd eventpass
npm run install:all
```

Create the server's environment file:

```bash
cp server/.env.example server/.env      # Windows: copy server\.env.example server\.env
```

Then open `server/.env` and set:

| Variable | Value |
|---|---|
| `MONGO_URI` | Your Atlas connection string, with your password and `/eventpass` as the database name |
| `JWT_SECRET` | Any long random string |
| `CLIENT_URL` | `http://localhost:5173` |

In Atlas, add your IP address under **Network Access**.

## Running the app

```bash
npm run seed   # optional: demo accounts, events and check-ins
npm run dev    # starts the API on :5000 and the website on :5173
```

Open **http://localhost:5173**.

| Demo account | Email | Password |
|---|---|---|
| Organiser | `organizer@eventpass.demo` | `demo1234` |
| Student | `student@eventpass.demo` | `demo1234` |

The login page also has one-click demo buttons. The seed script only replaces data belonging to `@eventpass.demo` accounts.

**Try the full flow:** log in as the student and open the ticket for the hackathon (it's "live now"). In another browser window, log in as the organiser and open **Dashboard → HackNight → Open gate scanner**. Start the camera and hold the student's QR code up to it, then scan it again to see *Already used*.

> Browsers only allow camera access on `https://` or `localhost`. To scan with a phone, deploy the app (or use the manual code box).

### Running the tests

```bash
npm test
```

The tests start a temporary in-memory MongoDB, so they never touch your Atlas data. The first run downloads a MongoDB binary (about 100 MB).

| Test file | What it covers |
|---|---|
| `auth.test.js` | Registration, hashing, duplicate emails, validation, login, protected routes |
| `events.test.js` | Organiser-only actions, validation, search and filters, ownership, capacity rules, cancellation |
| `registration.test.js` | Tickets, duplicates, **double-click race**, **15 users racing for 5 seats**, cancel and re-register, privacy of tickets |
| `checkin.test.js` | Valid scan, **double scan**, **three gates scanning at once**, fake codes, wrong event, cancelled tickets, permissions, undo, CSV safety |

## Screenshots

| Ticket | Gate scanner |
|---|---|
| ![Ticket](docs/screenshots/ticket.png) | ![Scanner](docs/screenshots/scanner.png) |

| Organiser dashboard | Live event management |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Manage event](docs/screenshots/manage-event.png) |

<img src="docs/screenshots/ticket-mobile.png" alt="Ticket on mobile" width="300" />

**Demo video:** _add your link here_

## AI development experience (Code0)

> **TODO before submitting:** fill this in from your real Code0 sessions. Keep notes in `CODE0_LOG.md` as you go.

I used the Code0 VS Code extension with GitHub Copilot as the coding agent.

### Tasks where I used Code0

| # | Task | How Code0 helped | What I verified myself | Outcome |
|---|---|---|---|---|
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |
| 4 | | | | |
| 5 | | | | |

### Reflection

_What worked well, where Code0's suggestions were wrong or needed changes, and how you checked them._

## Known limitations

- **Anyone can sign up as an organiser.** A real deployment would verify organisers (for example, by college email domain or admin approval).
- **The login token is stored in `localStorage`.** That's simple, but an `httpOnly` cookie would be safer against XSS.
- **Live updates use polling** every 5 seconds rather than WebSockets. That's fine for one event's gate, but it's not instant.
- **Seat reservation and ticket creation are two steps** rather than one database transaction. A failure between them is handled by releasing the seat, but a crash at exactly that moment could leave one seat counted with no ticket. A MongoDB transaction would remove that gap.
- **Check-in isn't limited to event hours,** so organisers can scan tickets at any time.
- **There are no email notifications** for tickets or cancellations.
- **There are no frontend unit tests.** The backend has integration tests, and the UI was tested manually.
- The camera needs `https://` or `localhost`.

## License

MIT
