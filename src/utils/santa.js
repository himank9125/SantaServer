const crypto = require("crypto");
const Event = require("../models/Event");

/**
 * Fetch the active event (by EVENT_YEAR env var, or latest year).
 */
async function getActiveEvent() {
  const year = process.env.EVENT_YEAR ? Number(process.env.EVENT_YEAR) : null;
  if (year) {
    const event = await Event.findOne({ year });
    if (event) return event;
  }
  return Event.findOne().sort({ year: -1 });
}

/**
 * Cryptographically secure Fisher-Yates shuffle.
 */
function secureShuffle(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Build a single-cycle Secret Santa pairing from an array of user IDs.
 * Guarantees no self-gifting and a single cycle of length N (N >= 3).
 */
function buildSingleCyclePairs(userIds, eventId) {
  if (userIds.length < 3) {
    throw new Error("At least 3 users are required to run the draw");
  }
  const shuffled = secureShuffle(userIds);
  return shuffled.map((santaId, idx) => ({
    eventId,
    santaId,
    receiverId: shuffled[(idx + 1) % shuffled.length],
  }));
}

module.exports = { getActiveEvent, secureShuffle, buildSingleCyclePairs };
