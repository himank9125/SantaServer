const mongoose = require("mongoose");

const windowSchema = new mongoose.Schema(
  {
    start: { type: Date, required: true },
    end: { type: Date, default: null },
  },
  { _id: false }
);

const eventSchema = new mongoose.Schema({
  year: {
    type: Number,
    required: true,
    unique: true,
  },
  registration: {
    type: windowSchema,
    required: true,
  },
  reveal: {
    type: windowSchema,
    required: true,
  },
  guess: {
    type: windowSchema,
    required: true,
  },
  finalRevealAt: {
    type: Date,
    required: true,
  },
  drawDoneAt: {
    type: Date,
    default: null,
  },
});

module.exports = mongoose.model("Event", eventSchema);
