const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const cloudinary = require("../config/cloudinary");
const { getActiveEvent } = require("../utils/santa");

function uploadToCloudinary(buffer, folder = "secret-santa/profiles") {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: "image" },
      (err, result) => {
        if (err) return reject(err);
        resolve(result);
      }
    );
    stream.end(buffer);
  });
}

function signToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );
}

exports.register = async (req, res) => {
  try {
    const { name, email, password, teamName, wishlist } = req.body;

    if (!name || !email || !password || !teamName) {
      return res.status(400).json({
        message: "name, email, password, and teamName are required",
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        message: "Password must be at least 6 characters long",
      });
    }

    const event = await getActiveEvent();
    if (!event) {
      return res.status(404).json({ message: "No active event found" });
    }

    const now = new Date();
    if (now < event.registration.start) {
      return res.status(403).json({
        message: "Registration has not opened yet",
        registrationStart: event.registration.start,
        serverTime: now,
      });
    }
    if (event.registration.end && now > event.registration.end) {
      return res.status(403).json({
        message: "Registration has closed",
        registrationEnd: event.registration.end,
        serverTime: now,
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ message: "Email is already registered" });
    }

    let profilePicture = "";
    if (req.file) {
      const uploadResult = await uploadToCloudinary(req.file.buffer);
      profilePicture = uploadResult.secure_url;
    }

    const passwordHash = await bcrypt.hash(String(password), 10);

    // Role is always forced to "user"; no manager registration via API.
    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      passwordHash,
      teamName: String(teamName).trim(),
      wishlist: wishlist ? String(wishlist).trim() : "",
      profilePicture,
      role: "user",
    });

    const token = signToken(user);
    return res.status(201).json({
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: "Email is already registered" });
    }
    return res.status(500).json({ message: err.message });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, username, password } = req.body;
    const identifier = email || username;

    if (!identifier || !password) {
      return res.status(400).json({
        message: "email (or username) and password are required",
      });
    }

    const normalized = String(identifier).trim();
    const user = await User.findOne({
      $or: [
        { email: normalized.toLowerCase() },
        { name: normalized, role: "manager" },
      ],
    });

    if (!user) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const valid = await bcrypt.compare(String(password), user.passwordHash);
    if (!valid) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const token = signToken(user);
    return res.status(200).json({
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};
