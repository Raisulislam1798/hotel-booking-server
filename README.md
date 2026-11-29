# Hotel Booking Server

Express.js backend for the Hotel Booking website. All APIs live in a single `index.js` file (CommonJS). Data and images stored in MongoDB Atlas. JWT verification via Better Auth JWKS.

## Tech stack
- Node.js, Express.js (CommonJS, single `index.js`)
- MongoDB Atlas (native `mongodb` driver)
- `jose` for JWT verification
- `cors` for CORS (origin restricted to `CLIENT_URL`)

## Environment variables
Copy `.env.example` to `.env` and fill in real values (never commit `.env`):

| Variable | Meaning |
|---|---|
| `MONGODB_URI` | MongoDB Atlas connection string |
| `DB_NAME` | Database name (e.g. `hotel_booking`) |
| `PORT` | Server port (default `5000`) |
| `CLIENT_URL` | Client origin for CORS (no trailing slash) |
| `BETTER_AUTH_URL` | Live Better Auth base URL (for JWKS, issuer, audience) |

## How to run locally
```
npm install
# Copy .env.example to .env and add real values
cp .env.example .env
npm run dev
```
Server runs on `http://localhost:5000`.

## API endpoints
- `GET /` — health check
- `GET /hotels` — list hotels
- `GET /hotels/:id` — one hotel
- `GET /me` — verified user id (auth required)
- `POST /bookings` — create booking (auth required)
- `GET /my-bookings` — user's bookings (auth required)
- `DELETE /bookings/:id` — delete own booking (auth required)
- `GET /profile-picture` — user's avatar (auth required)
- `PUT /profile-picture` — save user's avatar (auth required)

## Deploy
Deploy on Vercel as a separate project. Set all environment variables above in Vercel. The server exports the Express app (`module.exports = app`) for Vercel serverless functions; `app.listen` only runs locally (`process.env.VERCEL !== "1"`).

## Live links
- Server: `<to-be-filled-after-deploy>`