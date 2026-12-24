require("dotenv").config();
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const User = require("./models/User");
const Event = require("./models/Event");

// Schedule in IST (+05:30), stored in MongoDB as UTC
const EVENT_CONFIG = {
  year: Number(process.env.EVENT_YEAR) || 2026,
  registration: {
    // 28 Dec 2026, 09:00 - 17:00 IST
    start: new Date("2026-12-28T09:00:00+05:30"),
    end: new Date("2026-12-28T17:00:00+05:30"),
  },
  reveal: {
    // From 29 Dec 2026, 09:00 IST (stays open afterwards)
    start: new Date("2026-12-29T09:00:00+05:30"),
    end: null,
  },
  guess: {
    // 31 Dec 2026, 09:00 - 14:00 IST
    start: new Date("2026-12-31T09:00:00+05:30"),
    end: new Date("2026-12-31T14:00:00+05:30"),
  },
  // 31 Dec 2026, 16:00 IST
  finalRevealAt: new Date("2026-12-31T16:00:00+05:30"),
};

async function seed() {
  await connectDB();

  // 1. Seed Event
  const event = await Event.findOneAndUpdate(
    { year: EVENT_CONFIG.year },
    {
      $setOnInsert: {
        year: EVENT_CONFIG.year,
        drawDoneAt: null,
      },
      $set: {
        registration: EVENT_CONFIG.registration,
        reveal: EVENT_CONFIG.reveal,
        guess: EVENT_CONFIG.guess,
        finalRevealAt: EVENT_CONFIG.finalRevealAt,
      },
    },
    { upsert: true, new: true },
  );
  console.log(`Event ready for year ${event.year}`);

  // 2. Seed Manager ("Admin")
  const adminEmail = (process.env.ADMIN_EMAIL || "admin@office.com")
    .trim()
    .toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminPassword) {
    throw new Error(
      "ADMIN_PASSWORD must be set in .env to run the seed script",
    );
  }

  const passwordHash = await bcrypt.hash(adminPassword, 10);

  const existingAdmin = await User.findOne({ email: adminEmail });
  if (existingAdmin) {
    existingAdmin.name = "Admin";
    existingAdmin.role = "manager";
    existingAdmin.passwordHash = passwordHash;
    await existingAdmin.save();
    console.log(`Manager "Admin" (${adminEmail}) updated`);
  } else {
    await User.create({
      name: "Admin",
      email: adminEmail,
      passwordHash,
      teamName: "Management",
      wishlist: "",
      role: "manager",
    });
    console.log(`Manager "Admin" (${adminEmail}) created`);
  }

  await mongoose.disconnect();
  console.log("Seed completed successfully.");
}

seed().catch(async (err) => {
  console.error("Seed failed:", err.message);
  await mongoose.disconnect();
  process.exit(1);
});
