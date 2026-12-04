const express = require("express");
const router = express.Router();

const {
    createEvent,
    getAllEvents
} = require("../controllers/eventController");

const authenticateToken = require("../middleware/authMiddleware");
const requireOrganiser = require("../middleware/requireOrganiser");

router.post(
    "/",
    authenticateToken,
    requireOrganiser,
    createEvent
);

router.get("/", getAllEvents);

module.exports = router;