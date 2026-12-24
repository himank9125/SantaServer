const mongoose = require("mongoose");

const assignmentSchema = new mongoose.Schema({
  eventId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Event",
    required: true,
  },
  santaId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  receiverId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  scratchedAt: {
    type: Date,
    default: null,
  },
  guessedSantaId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null,
  },
  guessedAt: {
    type: Date,
    default: null,
  },
});

assignmentSchema.index({ eventId: 1, santaId: 1 }, { unique: true });
assignmentSchema.index({ eventId: 1, receiverId: 1 }, { unique: true });

module.exports = mongoose.model("Assignment", assignmentSchema);
