
const express = require("express");
const router = express.Router();

const {
    confirmBooking,
    getMyBookings,
    cancelBooking
} = require("../controllers/bookingController");

const authenticateToken = require("../middleware/authMiddleware");

router.post("/confirm/:holdId", authenticateToken, confirmBooking);

router.get("/my-bookings", authenticateToken, getMyBookings);

router.delete("/cancel/:bookingId", authenticateToken, cancelBooking);

module.exports = router;
