
const express = require("express");
const router = express.Router();

const { createHold } = require("../controllers/holdController");
const authenticateToken = require("../middleware/authMiddleware");

// Hold seats for an event
router.post("/:eventId", authenticateToken, createHold);

module.exports = router;
