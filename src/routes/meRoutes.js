const express = require("express");
const { requireAuth, requireRole } = require("../middlewares/auth");
const meController = require("../controllers/meController");

const router = express.Router();

router.use(requireAuth, requireRole("user"));

router.put("/wishlist", meController.editWishlist);
router.post("/scratch", meController.scratch);
router.post("/guess", meController.saveGuess);
router.get("/result", meController.getMyResult);

module.exports = router;
