require("dotenv").config();

const express = require("express");
const cors = require("cors");
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");

// jose is ESM-only; load it once with a dynamic import and cache it.
let joseModule = null;
async function getJose() {
  if (!joseModule) {
    joseModule = await import("jose");
  }
  return joseModule;
}

const app = express();
const PORT = process.env.PORT || 5000;

// CORS: allow only the client origin. Authorization header is allowed.
app.use(
  cors({
    origin: (origin, callback) => {
      if (origin === process.env.CLIENT_URL) {
        callback(null, process.env.CLIENT_URL);
      } else {
        callback(null, false);
      }
    },
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);

// JSON body parsing is applied per route (see POST /bookings and
// PUT /profile-picture) so that the avatar upload can accept a larger
// base64 payload while all other routes keep the small default limit.

// JWKS cache for JWT verification (fetched from Better Auth).
// The JWKS URL comes from BETTER_AUTH_URL env variable (production URL),
// never hard-coded localhost.
let jwksCache = null;
let jwksCacheTime = 0;

async function getJwks() {
  const now = Date.now();
  if (jwksCache && now - jwksCacheTime < 300000) {
    return jwksCache;
  }
  const res = await fetch(`${process.env.BETTER_AUTH_URL}/api/auth/jwks`);
  if (!res.ok) {
    throw new Error("Failed to fetch JWKS");
  }
  jwksCache = await res.json();
  jwksCacheTime = now;
  return jwksCache;
}

// verifyToken middleware: verifies the Bearer JWT using Better Auth's JWKS.
// The "sub" claim holds the user id. Sets req.userId.
async function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing or invalid Authorization header" });
  }
  const token = authHeader.slice(7);
  try {
    const jose = await getJose();
    const { keys } = await getJwks();
    const { importJWK, jwtVerify } = jose;
    const decodedHeader = JSON.parse(Buffer.from(token.split(".")[0], "base64url").toString());
    const key = keys.find((k) => k.kid === decodedHeader.kid);
    if (!key) {
      throw new Error("No matching JWKS key");
    }
    const publicKey = await importJWK(key, key.alg || "EdDSA");
    const { payload } = await jwtVerify(token, publicKey, {
      algorithms: [key.alg || "EdDSA"],
      issuer: process.env.BETTER_AUTH_URL,
      audience: process.env.BETTER_AUTH_URL,
      requiredClaims: ["exp", "sub"],
      clockTolerance: 30,
    });
    req.userId = payload.sub;
    next();
  } catch (err) {
    console.error("Token verification failed:", err.message);
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

let client = null;
let clientPromise = null;
let db = null;
let hotels = null;
let bookings = null;
let avatars = null;

// Lazy MongoDB connection: connects on first request and reuses the same
// client/promise across serverless invocations. Does not crash if the DB
// is not connected yet; routes call ensureDb() before using collections.
async function ensureDb() {
  if (db) return;
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is not set");
  }
  if (!clientPromise) {
    clientPromise = (async () => {
      const c = new MongoClient(process.env.MONGODB_URI, {
        serverApi: ServerApiVersion.v1,
      });
      await c.connect();
      await c.db(process.env.DB_NAME || "hotel_booking").command({ ping: 1 });
      client = c;
      return c;
    })();
  }
  const c = await clientPromise;
  client = c;
  const database = c.db(process.env.DB_NAME || "hotel_booking");
  db = database;
  hotels = db.collection("hotels");
  bookings = db.collection("bookings");
  avatars = db.collection("avatars");

  // Indexes (safe to run many times).
  await bookings.createIndex({ userId: 1, createdAt: -1 });
  await bookings.createIndex(
    { userId: 1, hotelId: 1, travelDate: 1 },
    { unique: true }
  );
  await avatars.createIndex({ userId: 1 }, { unique: true });
}

// All APIs live in this single index.js file.

// GET /hotels - list all hotels, oldest first.
app.get("/hotels", async (_req, res) => {
  try {
    await ensureDb();
  } catch (err) {
    return res.status(500).json({ error: err.message || "Database unavailable" });
  }
  const all = await hotels.find({}).sort({ createdAt: 1 }).toArray();
  res.json(all.map((h) => ({ ...h, _id: h._id.toString() })));
});

// GET /hotels/:id - one hotel.
app.get("/hotels/:id", async (req, res) => {
  try {
    await ensureDb();
  } catch (err) {
    return res.status(500).json({ error: err.message || "Database unavailable" });
  }
  const id = req.params.id;
  if (!ObjectId.isValid(id)) {
    return res.status(400).json({ error: "Invalid hotel id" });
  }
  const hotel = await hotels.findOne({ _id: new ObjectId(id) });
  if (!hotel) {
    return res.status(404).json({ error: "Hotel not found" });
  }
  res.json({ ...hotel, _id: hotel._id.toString() });
});

// Health check.
app.get("/", (_req, res) => {
  res.json({ message: "Hotel Booking Server is running" });
});

// GET /me - verify token and return userId. The "sub" claim holds the user id.
app.get("/me", verifyToken, async (_req, res) => {
  res.json({ userId: _req.userId });
});

// POST /bookings - create a booking. userId comes only from req.userId (verified token).
// Any userId in the body is ignored.
app.post("/bookings", verifyToken, express.json({ limit: "100kb" }), async (req, res) => {
  try {
    await ensureDb();
  } catch (err) {
    return res.status(500).json({ error: err.message || "Database unavailable" });
  }
  const userId = req.userId;
  const { hotelId, travelDate, paymentOption } = req.body || {};

  // Validate hotelId: must be a valid ObjectId and the hotel must exist.
  if (!hotelId || typeof hotelId !== "string" || !ObjectId.isValid(hotelId)) {
    return res.status(400).json({ error: "Invalid hotel id" });
  }
  const hotel = await hotels.findOne({ _id: new ObjectId(hotelId) });
  if (!hotel) {
    return res.status(404).json({ error: "Hotel not found" });
  }

  // Validate travelDate: real YYYY-MM-DD date, not in the past.
  // Accept today and "yesterday in UTC" onward to avoid time-zone problems.
  if (
    !travelDate ||
    typeof travelDate !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(travelDate)
  ) {
    return res.status(400).json({ error: "travelDate must be YYYY-MM-DD" });
  }
  const parts = travelDate.split("-").map(Number);
  const travelObj = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  if (
    travelObj.getUTCFullYear() !== parts[0] ||
    travelObj.getUTCMonth() !== parts[1] - 1 ||
    travelObj.getUTCDate() !== parts[2]
  ) {
    return res.status(400).json({ error: "Invalid travel date" });
  }
  const todayUtc = new Date();
  todayUtc.setUTCHours(0, 0, 0, 0);
  const yesterdayUtc = new Date(todayUtc);
  yesterdayUtc.setUTCDate(todayUtc.getUTCDate() - 1);
  if (travelObj < yesterdayUtc) {
    return res.status(400).json({ error: "Travel date cannot be in the past" });
  }

  // Validate paymentOption.
  if (paymentOption !== "pay_now" && paymentOption !== "pay_later") {
    return res.status(400).json({ error: "Invalid payment option" });
  }

  const bookingDoc = {
    userId,
    hotelId: new ObjectId(hotelId),
    hotelSnapshot: {
      name: hotel.name,
      imageUrl: hotel.imageUrl,
      city: hotel.city,
      country: hotel.country,
      pricePerNight: hotel.pricePerNight,
      currency: hotel.currency,
    },
    travelDate,
    paymentOption,
    status: "confirmed",
    createdAt: new Date(),
  };

  try {
    const result = await bookings.insertOne(bookingDoc);
    const booking = {
      ...bookingDoc,
      _id: result.insertedId.toString(),
      hotelId: hotelId,
    };
    return res.status(201).json(booking);
  } catch (err) {
    if (err.code === 11000) {
      return res
        .status(409)
        .json({ error: "You already booked this hotel for that date." });
    }
    throw err;
  }
});

// GET /my-bookings - the logged-in user's bookings, newest first.
// userId comes only from req.userId (verified token).
app.get("/my-bookings", verifyToken, async (req, res) => {
  try {
    await ensureDb();
  } catch (err) {
    return res.status(500).json({ error: err.message || "Database unavailable" });
  }
  const userId = req.userId;
  const all = await bookings
    .find({ userId })
    .sort({ createdAt: -1 })
    .toArray();
  res.json(
    all.map((b) => ({
      ...b,
      _id: b._id.toString(),
      hotelId: b.hotelId.toString(),
    }))
  );
});

// DELETE /bookings/:id - delete only one of the user's own bookings.
// Filter is { _id, userId: <from token> }. 404 if nothing matches.
app.delete("/bookings/:id", verifyToken, async (req, res) => {
  try {
    await ensureDb();
  } catch (err) {
    return res.status(500).json({ error: err.message || "Database unavailable" });
  }
  const id = req.params.id;
  if (!ObjectId.isValid(id)) {
    return res.status(400).json({ error: "Invalid booking id" });
  }
  const result = await bookings.deleteOne({
    _id: new ObjectId(id),
    userId: req.userId,
  });
  if (result.deletedCount === 0) {
    return res.status(404).json({ error: "Not found" });
  }
  return res.status(200).json({ deleted: true });
});

// GET /profile-picture - return the signed-in user's avatar data URL, or null.
// userId comes only from req.userId (verified token).
app.get("/profile-picture", verifyToken, async (req, res) => {
  try {
    await ensureDb();
  } catch (err) {
    return res.status(500).json({ error: err.message || "Database unavailable" });
  }
  const userId = req.userId;
  const avatar = await avatars.findOne({ userId }, { projection: { image: 1, _id: 0 } });
  return res.status(200).json({ image: avatar ? avatar.image : null });
});

// PUT /profile-picture - save or replace the signed-in user's avatar.
// Body: { image: "data:image/jpeg;base64,..." }. userId comes only from the token.
// A larger body limit (400 KB) is set for this route only, because base64 is
// about 33% larger than the raw image. The decoded image is capped at 200 KB.
app.put(
  "/profile-picture",
  verifyToken,
  express.json({ limit: "400kb" }),
  async (req, res) => {
    try {
      await ensureDb();
    } catch (err) {
      return res.status(500).json({ error: err.message || "Database unavailable" });
    }
    const userId = req.userId;
    const { image } = req.body || {};

    if (typeof image !== "string") {
      return res.status(400).json({ error: "Image is required" });
    }

    // Allowed MIME types only: JPEG, PNG, WebP. SVG and anything else rejected.
    const match = image.match(/^data:(image\/jpeg|image\/png|image\/webp);base64,/);
    if (!match) {
      return res.status(400).json({ error: "Invalid image type. Only JPEG, PNG and WebP are allowed." });
    }

    const base64 = image.slice(match[0].length);

    // Strict base64 validation: valid characters only, length is a multiple of 4.
    if (!base64 || !/^[A-Za-z0-9+\/]+={0,2}$/.test(base64) || base64.length % 4 !== 0) {
      return res.status(400).json({ error: "Invalid base64 image data" });
    }

    let buffer;
    try {
      buffer = Buffer.from(base64, "base64");
    } catch {
      return res.status(400).json({ error: "Invalid base64 image data" });
    }

    // Decoded size must be at most 200 KB.
    const maxSize = 200 * 1024;
    if (buffer.length > maxSize) {
      return res.status(413).json({ error: "Image too large. Maximum 200 KB." });
    }

    await avatars.updateOne(
      { userId },
      {
        $set: {
          image,
          mimeType: match[1],
          sizeBytes: buffer.length,
          updatedAt: new Date(),
        },
      },
      { upsert: true }
    );

    return res.status(200).json({ saved: true });
  }
);

// 404 handler for unknown routes.
app.use((_req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Error-handling middleware. Never send stack traces to the client.
// Body-parser "entity too large" (413) returns a clean JSON error.
app.use((err, _req, res, _next) => {
  if (err.status === 413 || err.type === "entity.too.large") {
    return res.status(413).json({ error: "Request body too large." });
  }
  console.error(err.message);
  res.status(500).json({ error: "Something went wrong" });
});

// Start listening only when not on Vercel (Vercel handles the serverless
// function invocation via the exported app below).
if (process.env.VERCEL !== "1") {
  ensureDb().then(() => {
    app.listen(PORT, () => {
      console.log(`Server is running on http://localhost:${PORT}`);
    });
  });
}

// Export the Express app for Vercel serverless functions.
module.exports = app;
