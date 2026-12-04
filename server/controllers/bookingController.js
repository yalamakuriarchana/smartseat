
const pool = require("../config/db");

// Confirm a temporary seat hold
const confirmBooking = async (req, res) => {
    let client;

    try {
        client = await pool.connect();

        const holdId = Number(req.params.holdId);
        const userId = req.user.id;
        const idempotencyKey = req.get("Idempotency-Key");

        if (!Number.isInteger(holdId) || holdId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid hold ID"
            });
        }

        if (!idempotencyKey || !idempotencyKey.trim()) {
            return res.status(400).json({
                success: false,
                message: "Idempotency-Key header is required"
            });
        }

        await client.query("BEGIN");

        const initialHold = await client.query(
            "SELECT event_id FROM holds WHERE id = $1",
            [holdId]
        );

        if (initialHold.rows.length === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({
                success: false,
                message: "Hold not found"
            });
        }

        const eventId = initialHold.rows[0].event_id;

        await client.query(
            "SELECT id FROM events WHERE id = $1 FOR UPDATE",
            [eventId]
        );

        const holdResult = await client.query(
            `SELECT *,
                    (expires_at <= NOW()) AS is_expired
             FROM holds
             WHERE id = $1
             FOR UPDATE`,
            [holdId]
        );

        const hold = holdResult.rows[0];

        if (hold.user_id !== userId) {
            await client.query("ROLLBACK");
            return res.status(403).json({
                success: false,
                message: "You cannot confirm another user's hold"
            });
        }

        await client.query(
            `INSERT INTO idempotency_keys
             (user_id, idempotency_key)
             VALUES ($1, $2)
             ON CONFLICT (user_id, idempotency_key)
             DO NOTHING`,
            [userId, idempotencyKey]
        );

        const keyResult = await client.query(
            `SELECT * FROM idempotency_keys
             WHERE user_id = $1 AND idempotency_key = $2
             FOR UPDATE`,
            [userId, idempotencyKey]
        );

        const keyRecord = keyResult.rows[0];

        if (keyRecord.booking_id) {
            const bookingResult = await client.query(
                "SELECT * FROM bookings WHERE id = $1",
                [keyRecord.booking_id]
            );

            await client.query("COMMIT");

            return res.json({
                success: true,
                message: "Booking already confirmed",
                booking: bookingResult.rows[0]
            });
        }

        if (hold.status !== "active") {
            await client.query("ROLLBACK");
            return res.status(409).json({
                success: false,
                message: "This hold is no longer active"
            });
        }

        if (hold.is_expired) {
            await client.query(
                `UPDATE holds
                 SET status = 'expired'
                 WHERE id = $1 AND status = 'active'`,
                [holdId]
            );

            await client.query(
                `UPDATE events
                 SET reserved_count = GREATEST(0, reserved_count - $1)
                 WHERE id = $2`,
                [hold.seats, eventId]
            );

            await client.query("COMMIT");

            return res.status(410).json({
                success: false,
                message: "Your seat hold has expired"
            });
        }

        await client.query(
            `UPDATE holds
             SET status = 'confirmed'
             WHERE id = $1`,
            [holdId]
        );

        const bookingResult = await client.query(
            `INSERT INTO bookings
             (hold_id, user_id, event_id, seats, status)
             VALUES ($1, $2, $3, $4, 'confirmed')
             RETURNING *`,
            [holdId, userId, eventId, hold.seats]
        );

        const booking = bookingResult.rows[0];

        await client.query(
            `UPDATE idempotency_keys
             SET booking_id = $1
             WHERE user_id = $2 AND idempotency_key = $3`,
            [booking.id, userId, idempotencyKey]
        );

        await client.query("COMMIT");

        return res.status(201).json({
            success: true,
            message: "Booking confirmed successfully",
            booking
        });

    } catch (error) {
        if (client) {
            await client.query("ROLLBACK").catch(() => {});
        }

        console.error("Confirm booking error:", error);

        return res.status(500).json({
            success: false,
            message: "Could not confirm booking"
        });

    } finally {
        if (client) {
            client.release();
        }
    }
};


// Get bookings belonging to the logged-in user
const getMyBookings = async (req, res) => {
    try {
        const userId = req.user.id;

        const result = await pool.query(
            `SELECT
                b.id AS booking_id,
                b.hold_id,
                b.seats,
                b.status AS booking_status,
                b.created_at,
                e.id AS event_id,
                e.title AS event_title,
                e.location,
                e.event_date
             FROM bookings b
             JOIN events e ON b.event_id = e.id
             WHERE b.user_id = $1
             ORDER BY b.created_at DESC`,
            [userId]
        );

        return res.status(200).json({
            success: true,
            count: result.rows.length,
            bookings: result.rows
        });

    } catch (error) {
        console.error("My bookings error:", error);

        return res.status(500).json({
            success: false,
            message: "Could not fetch your bookings"
        });
    }
};


// Cancel a confirmed booking and return seats to inventory
const cancelBooking = async (req, res) => {
    let client;

    try {
        client = await pool.connect();

        const bookingId = Number(req.params.bookingId);
        const userId = req.user.id;

        if (!Number.isInteger(bookingId) || bookingId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking ID"
            });
        }

        await client.query("BEGIN");

        const initialResult = await client.query(
            "SELECT event_id FROM bookings WHERE id = $1",
            [bookingId]
        );

        if (initialResult.rows.length === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({
                success: false,
                message: "Booking not found"
            });
        }

        const eventId = initialResult.rows[0].event_id;

        await client.query(
            "SELECT id FROM events WHERE id = $1 FOR UPDATE",
            [eventId]
        );

        const bookingResult = await client.query(
            "SELECT * FROM bookings WHERE id = $1 FOR UPDATE",
            [bookingId]
        );

        const booking = bookingResult.rows[0];

        if (booking.user_id !== userId) {
            await client.query("ROLLBACK");
            return res.status(403).json({
                success: false,
                message: "You cannot cancel another user's booking"
            });
        }

        if (booking.status === "cancelled") {
            await client.query("COMMIT");
            return res.json({
                success: true,
                message: "Booking is already cancelled"
            });
        }

        await client.query(
            "UPDATE bookings SET status = 'cancelled' WHERE id = $1",
            [bookingId]
        );

        await client.query(
            "UPDATE holds SET status = 'cancelled' WHERE id = $1",
            [booking.hold_id]
        );

        await client.query(
            `UPDATE events
             SET reserved_count = GREATEST(0, reserved_count - $1)
             WHERE id = $2`,
            [booking.seats, eventId]
        );

        await client.query("COMMIT");

        return res.json({
            success: true,
            message: "Booking cancelled successfully",
            booking_id: bookingId,
            seats_returned: booking.seats
        });

    } catch (error) {
        if (client) {
            await client.query("ROLLBACK").catch(() => {});
        }

        console.error("Cancel booking error:", error);

        return res.status(500).json({
            success: false,
            message: "Could not cancel booking"
        });

    } finally {
        if (client) {
            client.release();
        }
    }
};


module.exports = {
    confirmBooking,
    getMyBookings,
    cancelBooking
};
