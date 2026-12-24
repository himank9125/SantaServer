const User = require("../models/User");
const Assignment = require("../models/Assignment");
const { getActiveEvent } = require("../utils/santa");

exports.getEvent = async (req, res) => {
  try {
    const event = await getActiveEvent();
    if (!event) {
      return res.status(404).json({ message: "No active event found" });
    }

    return res.status(200).json({
      event: {
        id: event._id,
        year: event.year,
        registration: event.registration,
        reveal: event.reveal,
        guess: event.guess,
        finalRevealAt: event.finalRevealAt,
        drawDoneAt: event.drawDoneAt,
      },
      serverTime: new Date(),
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.listParticipants = async (req, res) => {
  try {
    const users = await User.find({ role: "user" })
      .select("name teamName")
      .sort({ name: 1 });

    return res.status(200).json({
      participants: users.map((u) => ({
        id: u._id,
        name: u.name,
        teamName: u.teamName,
      })),
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.getAllResults = async (req, res) => {
  try {
    const event = await getActiveEvent();
    if (!event) {
      return res.status(404).json({ message: "No active event found" });
    }

    const now = new Date();
    if (now < event.finalRevealAt) {
      return res.status(403).json({
        message: "Results are not available until the final reveal",
        finalRevealAt: event.finalRevealAt,
        serverTime: now,
      });
    }

    const assignments = await Assignment.find({ eventId: event._id })
      .populate("santaId", "name teamName")
      .populate("receiverId", "name teamName")
      .populate("guessedSantaId", "name teamName");

    // Map receiverId -> santaId so we can check if each user guessed their real Santa correctly
    const realSantaByReceiver = new Map();
    for (const a of assignments) {
      if (a.receiverId && a.santaId) {
        realSantaByReceiver.set(a.receiverId._id.toString(), a.santaId);
      }
    }

    const pairs = assignments.map((a) => ({
      santa: a.santaId
        ? { id: a.santaId._id, name: a.santaId.name, teamName: a.santaId.teamName }
        : null,
      receiver: a.receiverId
        ? {
            id: a.receiverId._id,
            name: a.receiverId.name,
            teamName: a.receiverId.teamName,
          }
        : null,
      scratchedAt: a.scratchedAt,
    }));

    const correctGuessers = [];
    for (const a of assignments) {
      if (!a.santaId || !a.guessedSantaId) continue;
      const realSanta = realSantaByReceiver.get(a.santaId._id.toString());
      if (realSanta && realSanta._id.toString() === a.guessedSantaId._id.toString()) {
        correctGuessers.push({
          user: {
            id: a.santaId._id,
            name: a.santaId.name,
            teamName: a.santaId.teamName,
          },
          guessedSanta: {
            id: a.guessedSantaId._id,
            name: a.guessedSantaId.name,
            teamName: a.guessedSantaId.teamName,
          },
          guessedAt: a.guessedAt,
        });
      }
    }

    return res.status(200).json({
      eventYear: event.year,
      finalRevealAt: event.finalRevealAt,
      pairs,
      correctGuessers,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};
