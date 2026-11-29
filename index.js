require("dotenv").config();

const express = require("express");
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 5000;

// CORS: allow only the client origin. Authorization header is allowed.
app.use(
  cors({
    origin: process.env.CLIENT_URL,
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Parse JSON bodies with a 1 MB limit.
app.use(express.json({ limit: "1mb" }));

// TODO: MongoDB connection goes here (Phase 1 Part 2).
// Collections: hotels, bookings, avatars.

// TODO: API routes go here (Phase 2 onwards).
// All APIs live in this single index.js file.

// TODO: 404 handler and error-handling middleware (Phase 1 Part 3).
