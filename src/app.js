const express = require("express");
const cors = require("cors");

const authRoutes = require("./routes/authRoutes");
const meRoutes = require("./routes/meRoutes");
const adminRoutes = require("./routes/adminRoutes");
const eventController = require("./controllers/eventController");
const { requireAuth } = require("./middlewares/auth");

const app = express();
app.use(cors());
app.use(express.json());

app.get("/", (req, res) => res.json({ status: "Secret Santa API running" }));

app.use("/auth", authRoutes);
app.get("/event", requireAuth, eventController.getEvent);
app.get("/participants", requireAuth, eventController.listParticipants);
app.get("/results", requireAuth, eventController.getAllResults);
app.use("/me", meRoutes);
app.use("/admin", adminRoutes);

module.exports = app;
