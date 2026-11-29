require("dotenv").config();

const express = require("express");
const cors = require("cors");
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");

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
  })
);

// Parse JSON bodies with a 1 MB limit.
app.use(express.json({ limit: "1mb" }));

let db;
let hotels;
let bookings;
let avatars;

async function connectDatabase() {
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.DB_NAME || "hotel_booking";

  if (!uri) {
    console.error("MONGODB_URI is not set in .env");
    process.exit(1);
  }

  const client = new MongoClient(uri, {
    serverApi: ServerApiVersion.v1,
  });

  try {
    await client.connect();
    await client.db(dbName).command({ ping: 1 });
    db = client.db(dbName);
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

    console.log("MongoDB connected");
  } catch (err) {
    // Log a clear error without the URI or password.
    console.error("Failed to connect to MongoDB:", err.message);
    process.exit(1);
  }
}

// All APIs live in this single index.js file.

// GET /hotels - list all hotels, oldest first.
app.get("/hotels", async (_req, res) => {
  const all = await hotels.find({}).sort({ createdAt: 1 }).toArray();
  res.json(all.map((h) => ({ ...h, _id: h._id.toString() })));
});

// GET /hotels/:id - one hotel.
app.get("/hotels/:id", async (req, res) => {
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

// 404 handler for unknown routes.
app.use((_req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Error-handling middleware. Never send stack traces to the client.
app.use((err, _req, res, _next) => {
  console.error(err.message);
  res.status(500).json({ error: "Something went wrong" });
});

// Start the server only after the database is connected.
connectDatabase().then(() => {
  app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
  });
});
