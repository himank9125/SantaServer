const mongoose = require("mongoose");
const User = require("../models/User");
const Assignment = require("../models/Assignment");
const { getActiveEvent } = require("../utils/santa");

exports.editWishlist = async (req, res) => {
  try {
    const { wishlist } = req.body;
    if (typeof wishlist !== "string") {
      return res.status(400).json({ message: "wishlist must be a string" });
    }

    req.user.wishlist = wishlist.trim();
    await req.user.save();

    return res.status(200).json({
      message: "Wishlist updated",
      wishlist: req.user.wishlist,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.scratch = async (req, res) => {
  try {
    const event = await getActiveEvent();
    if (!event) {
      return res.status(404).json({ message: "No active event found" });
    }

    if (!event.drawDoneAt) {
      return res.status(409).json({ message: "Draw has not been completed yet" });
    }

    const now = new Date();
    if (now < event.reveal.start) {
      return res.status(403).json({
        message: "Scratch reveal has not opened yet",
        revealStart: event.reveal.start,
        serverTime: now,
      });
    }

    const assignment = await Assignment.findOne({
      eventId: event._id,
      santaId: req.user._id,
    }).populate("receiverId", "name teamName wishlist");

    if (!assignment || !assignment.receiverId) {
      return res.status(404).json({ message: "No assignment found for you" });
    }

    if (!assignment.scratchedAt) {
      assignment.scratchedAt = now;
      await assignment.save();
    }

    return res.status(200).json({
      scratchedAt: assignment.scratchedAt,
      receiver: {
        name: assignment.receiverId.name,
        teamName: assignment.receiverId.teamName,
        wishlist: assignment.receiverId.wishlist,
      },
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.saveGuess = async (req, res) => {
  try {
    const { guessedSantaId } = req.body;
    if (!guessedSantaId || !mongoose.Types.ObjectId.isValid(guessedSantaId)) {
      return res.status(400).json({ message: "Valid guessedSantaId is required" });
    }

    if (guessedSantaId.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: "You cannot guess yourself" });
    }

    const event = await getActiveEvent();
    if (!event) {
      return res.status(404).json({ message: "No active event found" });
    }

    const now = new Date();
    if (now < event.guess.start) {
      return res.status(403).json({
        message: "Guessing window has not opened yet",
        guessStart: event.guess.start,
        serverTime: now,
      });
    }
    if (event.guess.end && now > event.guess.end) {
      return res.status(403).json({
        message: "Guessing window has closed",
        guessEnd: event.guess.end,
        serverTime: now,
      });
    }

    const target = await User.findOne({ _id: guessedSantaId, role: "user" });
    if (!target) {
      return res.status(404).json({ message: "Selected participant not found" });
    }

    const assignment = await Assignment.findOne({
      eventId: event._id,
      santaId: req.user._id,
    });

    if (!assignment) {
      return res.status(404).json({ message: "No assignment found for you" });
    }

    assignment.guessedSantaId = target._id;
    assignment.guessedAt = now;
    await assignment.save();

    return res.status(200).json({
      message: "Guess saved",
      guessedSanta: {
        id: target._id,
        name: target.name,
        teamName: target.teamName,
      },
      guessedAt: assignment.guessedAt,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.getMyResult = async (req, res) => {
  try {
    const event = await getActiveEvent();
    if (!event) {
      return res.status(404).json({ message: "No active event found" });
    }

    const now = new Date();
    if (now < event.finalRevealAt) {
      return res.status(403).json({
        message: "Final reveal has not happened yet",
        finalRevealAt: event.finalRevealAt,
        serverTime: now,
      });
    }

    // The assignment where the current user is the receiver reveals their real Santa
    const incoming = await Assignment.findOne({
      eventId: event._id,
      receiverId: req.user._id,
    }).populate("santaId", "name teamName");

    // The assignment where the current user is the santa holds their own guess
    const outgoing = await Assignment.findOne({
      eventId: event._id,
      santaId: req.user._id,
    }).populate("guessedSantaId", "name teamName");

    const realSanta = incoming?.santaId || null;
    const guessedSanta = outgoing?.guessedSantaId || null;
    const isCorrect =
      realSanta &&
      guessedSanta &&
      realSanta._id.toString() === guessedSanta._id.toString();

    return res.status(200).json({
      realSanta: realSanta
        ? { id: realSanta._id, name: realSanta.name, teamName: realSanta.teamName }
        : null,
      guessedSanta: guessedSanta
        ? {
            id: guessedSanta._id,
            name: guessedSanta.name,
            teamName: guessedSanta.teamName,
          }
        : null,
      guessedAt: outgoing?.guessedAt || null,
      guessedCorrectly: Boolean(isCorrect),
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};
