const express = require("express");
const { requireAuth, requireRole } = require("../middlewares/auth");
const adminController = require("../controllers/adminController");

const router = express.Router();

router.use(requireAuth, requireRole("manager"));

router.get("/users", adminController.getUsers);
router.delete("/users/:id", adminController.removeUser);
router.post("/users/:id/reset-password", adminController.resetPassword);
router.post("/draw", adminController.runDraw);
router.get("/assignments", adminController.getAssignments);

module.exports = router;
