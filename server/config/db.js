const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Message = require("../models/Message");
const { initials } = require("../utils/format");

// Connect to MongoDB Atlas (MONGODB_URI). If no URI is set (local demo only),
// fall back to an in-memory MongoDB so the app still runs with zero setup.
// ⚠️ In-memory data resets on restart — always set MONGODB_URI when hosting.
async function connectDB() {
  if (process.env.MONGODB_URI) {
    try {
      // family: 4 forces IPv4 — fixes "ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR" seen
      // on some Windows/ISP networks (broken IPv6 route) when connecting to Atlas.
      await mongoose.connect(process.env.MONGODB_URI, {
        family: 4,
        serverSelectionTimeoutMS: 15000,
      });
      console.log("🍃 MongoDB connected (Atlas)");
    } catch (err) {
      console.error("\n❌ Could NOT connect to MongoDB Atlas:", err.message);
      console.error("   Checklist:");
      console.error(
        "   1) Atlas → Network Access → Add IP → 0.0.0.0/0 (allow from anywhere), wait 1-2 min",
      );
      console.error(
        "   2) MONGODB_URI in server/.env is correct (fresh copy from Atlas → Connect → Drivers, no spaces)",
      );
      console.error(
        "   3) Windows date/time is set to Automatic (wrong clock breaks TLS/SSL)",
      );
      console.error(
        "   4) Try a phone hotspot — some ISPs block/reset port 27017 connections",
      );
      console.error(
        "   5) Temporarily disable VPN/antivirus web-shield, and allow node.exe in Windows Firewall",
      );
      console.error(
        "   Tip: blank out MONGODB_URI in .env to run in local in-memory demo mode instead.\n",
      );
      process.exit(1);
    }
  } else {
    const { MongoMemoryServer } = require("mongodb-memory-server");
    const mem = await MongoMemoryServer.create();
    await mongoose.connect(mem.getUri());
    console.log(
      "🍃 MongoDB connected (IN-MEMORY demo mode — set MONGODB_URI in .env for permanent data)",
    );
  }
  await seedDemoUsers();
}

async function seedDemoUsers() {
  const count = await User.countDocuments();
  if (count > 0) return;
  const demo = [
    { name: "Aarav Sharma", email: "aarav@demo.chat" },
    { name: "Priya Patel", email: "priya@demo.chat" },
    { name: "Rohan KC", email: "rohan@demo.chat" },
  ];
  const passwordHash = await bcrypt.hash("123456", 10);
  const created = await User.create(
    demo.map((d) => ({ ...d, passwordHash, avatarText: initials(d.name) })),
  );
  const priya = created.find((u) => u.email === "priya@demo.chat");
  const aarav = created.find((u) => u.email === "aarav@demo.chat");
  // Demo users start already added to each other (real new users start with an
  // empty list and must search + Add people first).
  for (const u of created) {
    u.contacts = created
      .filter((o) => String(o._id) !== String(u._id))
      .map((o) => o._id);
    await u.save();
  }
  await Message.create({
    from: priya._id,
    to: aarav._id,
    type: "text",
    text: "Hi! 👋 Welcome to the chat app. Try sending a photo or video!",
  });
  console.log(
    "🌱 Seeded demo users: aarav@demo.chat / priya@demo.chat / rohan@demo.chat (password 123456)",
  );
}

module.exports = connectDB;
