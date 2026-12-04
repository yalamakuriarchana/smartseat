
const pool = require("../config/db");

// Create a new event
const createEvent = async (req, res) => {
    try {
        const { title, description, location, event_date, capacity } = req.body;

        if (!title || !event_date || !capacity) {
            return res.status(400).json({
                success: false,
                message: "Title, event date and capacity are required"
            });
        }

        if (!Number.isInteger(Number(capacity)) || Number(capacity) <= 0) {
            return res.status(400).json({
                success: false,
                message: "Capacity must be a positive whole number"
            });
        }

        const result = await pool.query(
            `INSERT INTO events
            (title, description, location, event_date, capacity, organiser_id)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING *`,
            [
                title,
                description || null,
                location || null,
                event_date,
                Number(capacity),
                req.user.id
            ]
        );

        res.status(201).json({
            success: true,
            message: "Event created successfully",
            event: result.rows[0]
        });

    } catch (error) {
        console.error("Create event error:", error);
        res.status(500).json({
            success: false,
            message: "Could not create event"
        });
    }
};

// Get all events
const getAllEvents = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT e.*,
                GREATEST(
                    e.capacity - e.reserved_count, 0
                ) AS available_seats
             FROM events e
             ORDER BY e.event_date ASC`
        );

        res.json({
            success: true,
            events: result.rows
        });

    } catch (error) {
        console.error("Get events error:", error);
        res.status(500).json({
            success: false,
            message: "Could not fetch events"
        });
    }
};

module.exports = { createEvent, getAllEvents };
