# SmartSeat – Smart Event Booking & Reservation System

SmartSeat is a web-based event booking and reservation management system that allows users to browse events, temporarily reserve seats, confirm bookings, and manage their reservations.

The system is designed to prevent overbooking by managing seat availability through database transactions and row-level locking. It also supports automatic expiration of temporary seat holds and idempotent booking confirmation.

## Features

### User Authentication
- User registration and login.
- Password hashing using bcrypt.
- JWT-based authentication.
- Role-based access control for organisers and normal users.

### Event Management
- Organisers can create events.
- Users can view available events.
- Each event has a fixed seating capacity.
- Live available-seat information is displayed.

### Seat Reservation
- Users can temporarily hold one or more seats.
- Each hold expires automatically after 2 minutes.
- Expired holds release reserved seats.
- Users can confirm their active holds.

### Booking Management
- Confirm temporary holds into bookings.
- Idempotency keys prevent duplicate bookings when confirmation requests are retried.
- Users can view their bookings.
- Users can cancel their confirmed bookings.
- Cancelled bookings release reserved seats.

### Inventory and Concurrency
- PostgreSQL transactions protect seat reservation operations.
- Row-level locking helps prevent simultaneous requests from overselling seats.
- Available seats are calculated from event capacity and reservations.
- Automatic hold-expiry service releases expired reservations.

## Technologies Used

**Frontend**
- HTML5
- CSS3
- JavaScript

**Backend**
- Node.js
- Express.js
- REST API

**Database**
- PostgreSQL
- Neon Database

**Authentication and Security**
- JSON Web Tokens (JWT)
- bcrypt

**Development Tools**
- Visual Studio Code
- Git
- GitHub
- Thunder Client

## Project Structure

```text
smartseat/
│
├── client/
│   ├── index.html
│   ├── style.css
│   └── script.js
│
├── server/
│   ├── config/
│   │   └── db.js
│   ├── controllers/
│   ├── middleware/
│   ├── routes/
│   ├── services/
│   │   └── holdExpiryService.js
│   ├── tests/
│   ├── migrations/
│   ├── server.js
│   ├── package.json
│   └── .env
│
├── .gitignore
├── README.md
└── PROMPTS.md
```

## Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/yalamakuriarchana/smartseat.git
```

### 2. Open the project

```bash
cd smartseat
```

### 3. Install backend dependencies

```bash
cd server
npm install
```

### 4. Configure environment variables

Create a `.env` file inside the `server` folder.

Add the following variables:

```env
PORT=5000
DATABASE_URL=your_neon_postgresql_connection_string
JWT_SECRET=your_secure_random_secret
```

Replace the example values with your own credentials. Never upload `.env` to GitHub.

### 5. Start the backend server

```bash
npm run dev
```

The backend runs at:

```text
http://localhost:5000
```

### 6. Open the frontend

Open `client/index.html` using the VS Code Live Server extension.

The frontend communicates with the backend API at:

```text
http://localhost:5000/api
```

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a user |
| POST | `/api/auth/login` | Login |
| GET | `/api/events` | View all events |
| POST | `/api/events` | Create an event (organiser only) |
| POST | `/api/holds/:eventId` | Hold seats |
| POST | `/api/bookings/confirm/:holdId` | Confirm a booking |
| GET | `/api/bookings/my-bookings` | View personal bookings |
| DELETE | `/api/bookings/cancel/:bookingId` | Cancel a booking |

Protected endpoints require a valid JWT Bearer token.

Booking confirmation also requires an `Idempotency-Key` header.

## Booking Workflow

1. User logs into SmartSeat.
2. User browses available events.
3. User selects the number of seats.
4. The system temporarily holds the requested seats for 2 minutes.
5. The user confirms the hold before expiration.
6. The system creates a booking.
7. If the user does not confirm in time, the hold expires and seats become available again.
8. Users can view or cancel their confirmed bookings.

## Database

SmartSeat uses PostgreSQL through Neon Database.

Main database tables:

- `users`
- `events`
- `holds`
- `bookings`
- `idempotency_keys`

## Testing

The following functionality has been implemented and tested during development:

- User registration and login.
- Organiser-only event creation.
- Event listing and seat availability.
- Temporary seat holds.
- Automatic hold expiration.
- Booking confirmation.
- Idempotent confirmation requests.
- Booking cancellation.
- Seat inventory reconciliation.

Additional end-to-end and concurrent-user tests should be completed before production use.

## Future Improvements

- Live countdown timer for temporary holds.
- Improved responsive user interface.
- Organiser dashboard for event management.
- Email booking confirmation.
- Online payment integration.
- Automated testing for concurrent booking requests.

## Author

**Archana Yalamakuri**

B.Tech – Computer Science and Engineering

GitHub: https://github.com/yalamakuriarchana

## Project

SmartSeat – Smart Event Booking & Reservation System

Built as part of the Snovasys Fresher Hiring Challenge 2026.
