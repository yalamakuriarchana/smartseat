
const pool = require("../config/db");

// Automatically release seats from expired holds
const expireOldHolds = async () => {
    // Find events that have expired active holds
    const eventsResult = await pool.query(
        `SELECT DISTINCT event_id
         FROM holds
         WHERE status = 'active'
         AND expires_at <= NOW()`
    );

    for (const row of eventsResult.rows) {
        const client = await pool.connect();

        try {
            await client.query("BEGIN");

            const eventId = row.event_id;

            // Lock event to prevent inventory conflicts
            await client.query(
                "SELECT id FROM events WHERE id = $1 FOR UPDATE",
                [eventId]
            );

            // Expire all overdue active holds for this event
            const expiredResult = await client.query(
                `UPDATE holds
                 SET status = 'expired'
                 WHERE event_id = $1
                 AND status = 'active'
                 AND expires_at <= NOW()
                 RETURNING seats`,
                [eventId]
            );

            // Calculate the seats that must be released
            const seatsToRelease = expiredResult.rows.reduce(
                (total, hold) => total + Number(hold.seats),
                0
            );

            if (seatsToRelease > 0) {
                await client.query(
                    `UPDATE events
                     SET reserved_count =
                         GREATEST(0, reserved_count - $1)
                     WHERE id = $2`,
                    [seatsToRelease, eventId]
                );

                console.log(
                    `Expired holds for event ${eventId}: ${seatsToRelease} seats released`
                );
            }

            await client.query("COMMIT");

        } catch (error) {
            await client.query("ROLLBACK").catch(() => {});
            console.error("Hold expiry error:", error);

        } finally {
            client.release();
        }
    }
};

// Run the expiry process every 15 seconds
const startHoldExpiry = () => {
    console.log("Automatic hold expiry service started");

    expireOldHolds().catch(error => {
        console.error("Initial hold expiry error:", error);
    });

    setInterval(() => {
        expireOldHolds().catch(error => {
            console.error("Scheduled hold expiry error:", error);
        });
    }, 15000);
};

module.exports = { startHoldExpiry };
