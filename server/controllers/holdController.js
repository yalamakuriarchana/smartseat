
const pool = require("../config/db");

// Hold seats for 2 minutes
const createHold = async (req, res) => {
    const client = await pool.connect();

    try {
        const eventId = Number(req.params.eventId);
        const seats = Number(req.body.seats);
        const userId = req.user.id;

        if (!Number.isInteger(eventId) || eventId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid event ID"
            });
        }

        if (!Number.isInteger(seats) || seats <= 0) {
            return res.status(400).json({
                success: false,
                message: "Seats must be a positive whole number"
            });
        }

        await client.query("BEGIN");

        // Lock the event row to prevent concurrent overselling
        const eventResult = await client.query(
            "SELECT * FROM events WHERE id = $1 FOR UPDATE",
            [eventId]
        );

        if (eventResult.rows.length === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({
                success: false,
                message: "Event not found"
            });
        }

        // Expire old holds and release their seats
        const expiredResult = await client.query(
            `UPDATE holds
             SET status = 'expired'
             WHERE event_id = $1
             AND status = 'active'
             AND expires_at <= NOW()
             RETURNING seats`,
            [eventId]
        );

        const releasedSeats = expiredResult.rows.reduce(
            (total, hold) => total + hold.seats,
            0
        );

        if (releasedSeats > 0) {
            await client.query(
                `UPDATE events
                 SET reserved_count = reserved_count - $1
                 WHERE id = $2`,
                [releasedSeats, eventId]
            );
        }

        // Check available capacity
        const updatedEvent = await client.query(
            `UPDATE events
             SET reserved_count = reserved_count + $1
             WHERE id = $2
             AND reserved_count + $1 <= capacity
             RETURNING id, capacity, reserved_count`,
            [seats, eventId]
        );

        if (updatedEvent.rows.length === 0) {
            await client.query("ROLLBACK");
            return res.status(409).json({
                success: false,
                message: "Not enough seats available"
            });
        }

        // Create a temporary hold
        const holdResult = await client.query(
            `INSERT INTO holds
             (user_id, event_id, seats, expires_at)
             VALUES ($1, $2, $3, NOW() + INTERVAL '2 minutes')
             RETURNING *`,
            [userId, eventId, seats]
        );

        await client.query("COMMIT");

        res.status(201).json({
            success: true,
            message: "Seats held successfully for 2 minutes",
            hold: holdResult.rows[0],
            available_seats:
                updatedEvent.rows[0].capacity -
                updatedEvent.rows[0].reserved_count
        });

    } catch (error) {
        await client.query("ROLLBACK");

        console.error("Create hold error:", error);

        res.status(500).json({
            success: false,
            message: "Could not hold seats"
        });

    } finally {
        client.release();
    }
};

module.exports = { createHold };
