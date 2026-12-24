const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Assignment = require("../models/Assignment");
const { getActiveEvent, buildSingleCyclePairs } = require("../utils/santa");

exports.getUsers = async (req, res) => {
  try {
    const users = await User.find({ role: "user" })
      .select("-passwordHash")
      .sort({ createdAt: 1 });

    return res.status(200).json({
      count: users.length,
      users: users.map((u) => u.toSafeJSON()),
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.removeUser = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    if (user.role === "manager") {
      return res.status(400).json({ message: "Cannot remove a manager account" });
    }

    const event = await getActiveEvent();
    let drawAction = "none";

    if (event && event.drawDoneAt) {
      const assignmentCount = await Assignment.countDocuments({
        eventId: event._id,
      });

      if (assignmentCount <= 3) {
        // Delete existing pairs and reset draw so manager can draw again (once >= 3 users exist)
        await Assignment.deleteMany({ eventId: event._id });
        event.drawDoneAt = null;
        await event.save();
        drawAction = "pairs_deleted_redraw_required";
      } else {
        // Re-link the cycle: removed user's Santa takes removed user's receiver
        const removedOutgoing = await Assignment.findOne({
          eventId: event._id,
          santaId: user._id,
        });
        const removedIncoming = await Assignment.findOne({
          eventId: event._id,
          receiverId: user._id,
        });

        if (removedOutgoing && removedIncoming) {
          const newReceiverId = removedOutgoing.receiverId;
          // Delete outgoing first to avoid unique index collision on { eventId, receiverId }
          await Assignment.deleteOne({ _id: removedOutgoing._id });
          removedIncoming.receiverId = newReceiverId;
          await removedIncoming.save();
          drawAction = "relinked";
        }
      }

      // Clear any guesses pointing to the removed user
      await Assignment.updateMany(
        { eventId: event._id, guessedSantaId: user._id },
        { $set: { guessedSantaId: null, guessedAt: null } }
      );
    }

    await User.deleteOne({ _id: user._id });

    return res.status(200).json({
      message: "User removed",
      removedUserId: user._id,
      drawAction,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const { id } = req.params;
    const { newPassword } = req.body;

    if (!newPassword || String(newPassword).length < 6) {
      return res.status(400).json({
        message: "newPassword must be at least 6 characters long",
      });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    user.passwordHash = await bcrypt.hash(String(newPassword), 10);
    await user.save();

    return res.status(200).json({
      message: "Password reset successfully",
      userId: user._id,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.runDraw = async (req, res) => {
  try {
    const event = await getActiveEvent();
    if (!event) {
      return res.status(404).json({ message: "No active event found" });
    }

    if (event.drawDoneAt) {
      return res.status(409).json({
        message: "Draw has already been completed and can only run once",
        drawDoneAt: event.drawDoneAt,
      });
    }

    const now = new Date();
    if (event.registration.end && now < event.registration.end) {
      return res.status(403).json({
        message: "Draw can only run after registration closes",
        registrationEnd: event.registration.end,
        serverTime: now,
      });
    }

    const users = await User.find({ role: "user" }).select("_id");
    if (users.length < 3) {
      return res.status(400).json({
        message: "At least 3 registered users are required to run the draw",
        count: users.length,
      });
    }

    const pairs = buildSingleCyclePairs(
      users.map((u) => u._id),
      event._id
    );

    await Assignment.insertMany(pairs);
    event.drawDoneAt = now;
    await event.save();

    return res.status(201).json({
      message: "Draw completed successfully",
      drawDoneAt: event.drawDoneAt,
      totalParticipants: users.length,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.getAssignments = async (req, res) => {
  try {
    const event = await getActiveEvent();
    if (!event) {
      return res.status(404).json({ message: "No active event found" });
    }

    const now = new Date();
    if (now < event.finalRevealAt) {
      return res.status(403).json({
        message: "No one, including the manager, can view all pairs before the final reveal",
        finalRevealAt: event.finalRevealAt,
        serverTime: now,
      });
    }

    const assignments = await Assignment.find({ eventId: event._id })
      .populate("santaId", "name email teamName")
      .populate("receiverId", "name email teamName")
      .populate("guessedSantaId", "name email teamName");

    return res.status(200).json({
      count: assignments.length,
      assignments: assignments.map((a) => ({
        id: a._id,
        santa: a.santaId,
        receiver: a.receiverId,
        scratchedAt: a.scratchedAt,
        guessedSanta: a.guessedSantaId,
        guessedAt: a.guessedAt,
      })),
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};
