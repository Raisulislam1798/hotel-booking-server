require("dotenv").config();

const { MongoClient, ServerApiVersion } = require("mongodb");

const hotels = [
  {
    name: "Bayview Haven",
    city: "Malé",
    country: "Maldives",
    imageUrl: "https://images.unsplash.com/photo-1638277000768-005d326db4b2",
    rating: 4.9,
    pricePerNight: 320,
    currency: "USD",
    roomsCount: 40,
    description:
      "A quiet island retreat with overwater suites and clear blue lagoons. Wake up to the sound of gentle waves and spend your days snorkeling right outside your room. Perfect for travelers who want calm, privacy, and ocean views.",
    roomFeatures: [
      "Wi-Fi",
      "Air conditioning",
      "Mini bar",
      "Private balcony",
      "Ocean view",
      "Room service",
    ],
    benefits: [
      "Infinity pool",
      "Spa and wellness center",
      "Free airport transfer",
      "Breakfast included",
      "Beach access",
      "24-hour reception",
    ],
  },
  {
    name: "Mountain Retreat Lodge",
    city: "Cappadocia",
    country: "Turkey",
    imageUrl: "https://images.unsplash.com/photo-1611892440504-42a792e24d32",
    rating: 4.5,
    pricePerNight: 120,
    currency: "USD",
    roomsCount: 60,
    description:
      "A cozy lodge carved into the volcanic rock of Cappadocia. Enjoy hot air balloon views at sunrise and warm stone interiors that keep you comfortable in every season. A great base for exploring the valleys and cave churches.",
    roomFeatures: [
      "Wi-Fi",
      "Heating",
      "Fireplace",
      "Private bathroom",
      "Desk",
      "Tea and coffee maker",
    ],
    benefits: [
      "Hot air balloon tours",
      "Restaurant",
      "Free parking",
      "Guided hikes",
      "Lounge with fireplace",
      "Tour desk",
    ],
  },
  {
    name: "Sakura Garden Inn",
    city: "Kyoto",
    country: "Japan",
    imageUrl: "https://images.unsplash.com/photo-1650637472771-16fedc3c6668",
    rating: 4.7,
    pricePerNight: 180,
    currency: "USD",
    roomsCount: 50,
    description:
      "A peaceful inn tucked beside a traditional Japanese garden in Kyoto. The rooms blend tatami mats with modern comfort, and cherry blossoms bloom right outside in spring. Ideal for travelers seeking calm and culture.",
    roomFeatures: [
      "Wi-Fi",
      "Air conditioning",
      "Mini fridge",
      "Safety box",
      "Green tea set",
      "Private bath",
    ],
    benefits: [
      "Garden access",
      "Tea ceremony room",
      "Free Wi-Fi throughout",
      "Laundry service",
      "Bicycle rental",
      "Multilingual staff",
    ],
  },
  {
    name: "Golden Sands Resort",
    city: "Dubai",
    country: "UAE",
    imageUrl: "https://images.unsplash.com/photo-1590924439021-85cdab4bca41",
    rating: 4.6,
    pricePerNight: 250,
    currency: "USD",
    roomsCount: 70,
    description:
      "A modern resort on the Dubai coastline with direct beach access. Spacious rooms, a large pool, and quick connections to the city's malls and attractions. A comfortable stay for both leisure and business travelers.",
    roomFeatures: [
      "Wi-Fi",
      "Air conditioning",
      "Flat-screen TV",
      "Mini bar",
      "Safe",
      "Balcony",
    ],
    benefits: [
      "Rooftop pool",
      "Fitness center",
      "Spa",
      "Free parking",
      "Beach service",
      "Airport shuttle",
    ],
  },
  {
    name: "Riverlight Homestay",
    city: "Dhaka",
    country: "Bangladesh",
    imageUrl: "https://images.unsplash.com/photo-1552858725-2758b5fb1286",
    rating: 4.2,
    pricePerNight: 65,
    currency: "USD",
    roomsCount: 30,
    description:
      "A friendly homestay near the Buriganga River in Dhaka. Clean, simple rooms with warm hospitality from a local family. A good, affordable option for travelers exploring the capital and its riverside markets.",
    roomFeatures: [
      "Wi-Fi",
      "Fan",
      "Private bathroom",
      "Desk",
      "Closet",
      "Drinking water",
    ],
    benefits: [
      "Home-cooked meals",
      "Free parking",
      "Laundry service",
      "Travel assistance",
      "Rooftop seating",
      "24-hour security",
    ],
  },
  {
    name: "Lotus Temple Stay",
    city: "Bangkok",
    country: "Thailand",
    imageUrl: "https://images.unsplash.com/photo-1752047954449-af0169cb2450",
    rating: 4.4,
    pricePerNight: 90,
    currency: "USD",
    roomsCount: 45,
    description:
      "A charming stay near Bangkok's famous temples and riverside. Bright rooms with Thai-style decor and easy access to skytrain stations. A convenient base for shopping, street food, and temple visits.",
    roomFeatures: [
      "Wi-Fi",
      "Air conditioning",
      "Mini fridge",
      "Safe",
      "Shower",
      "Writing desk",
    ],
    benefits: [
      "Rooftop pool",
      "Massage service",
      "Tuk-tuk service",
      "Free Wi-Fi in lobby",
      "Tour booking",
      "Late checkout on request",
    ],
  },
  {
    name: "Chateau Loire Guesthouse",
    city: "Amboise",
    country: "France",
    imageUrl: "https://images.unsplash.com/photo-1650765931002-9c669a97974f",
    rating: 4.8,
    pricePerNight: 210,
    currency: "USD",
    roomsCount: 35,
    description:
      "A restored guesthouse in France's Loire Valley, close to historic châteaux and vineyards. Elegant rooms, a flower garden, and a quiet street lined with cafés. A romantic choice for couples and wine lovers.",
    roomFeatures: [
      "Wi-Fi",
      "Heating",
      "Private bathroom",
      "Hairdryer",
      "Desk",
      "Wardrobe",
    ],
    benefits: [
      "Garden",
      "Wine tasting",
      "Free parking",
      "Library",
      "Breakfast served in room",
      "Bicycle rental",
    ],
  },
  {
    name: "Bamboo Grove Villas",
    city: "Ubud",
    country: "Indonesia",
    imageUrl: "https://images.unsplash.com/photo-1621626806480-53591486f446",
    rating: 4.3,
    pricePerNight: 75,
    currency: "USD",
    roomsCount: 55,
    description:
      "Tropical villas surrounded by bamboo and rice fields in Ubud, Bali. Open-air bathrooms, a garden pool, and a relaxed atmosphere. A peaceful escape for travelers who want nature and yoga nearby.",
    roomFeatures: [
      "Wi-Fi",
      "Air conditioning",
      "Ceiling fan",
      "Private bathroom",
      "Minibar",
      "Terrace",
    ],
    benefits: [
      "Swimming pool",
      "Yoga deck",
      "Spa treatments",
      "Free parking",
      "Restaurant",
      "Airport shuttle",
    ],
  },
];

async function run() {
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
    const db = client.db(dbName);
    const collection = db.collection("hotels");

    for (const hotel of hotels) {
      const result = await collection.updateOne(
        { name: hotel.name, isSeed: true },
        {
          $set: {
            ...hotel,
            isSeed: true,
          },
          $setOnInsert: {
            createdAt: new Date(),
          },
        },
        { upsert: true }
      );

      if (result.upsertedCount > 0) {
        console.log("Inserted:", hotel.name);
      } else if (result.modifiedCount > 0) {
        console.log("Updated:", hotel.name);
      } else {
        console.log("Unchanged:", hotel.name);
      }
    }

    const count = await collection.countDocuments({ isSeed: true });
    console.log("Total seed hotels:", count);
  } catch (err) {
    console.error("Seed failed:", err.message);
    process.exit(1);
  } finally {
    await client.close();
  }
}

run();
