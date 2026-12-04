
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const pool = require("./config/db");
const { startHoldExpiry } = require("./services/holdExpiryService");

// Import authentication routes
const authRoutes = require("./routes/authRoutes");
const eventRoutes = require("./routes/eventRoutes");
const holdRoutes = require("./routes/holdRoutes");
const bookingRoutes = require("./routes/bookingRoutes");

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Authentication routes
app.use("/api/auth", authRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/holds", holdRoutes);
app.use("/api/bookings", bookingRoutes);

// Home route
app.get("/", (req, res) => {
    res.json({
        message: "Welcome to SmartSeat Booking System API",
        status: "Server is running successfully"
    });
});

// Health check route
app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        message: "SmartSeat API is healthy"
    });
});

// Start server
const PORT = process.env.PORT || 5000;

// Check database tables
app.get("/api/tables-check", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT table_name
            FROM information_schema.tables
            WHERE table_schema = 'public'
            ORDER BY table_name
        `);

        res.json({
            success: true,
            tables: result.rows.map(row => row.table_name)
        });

    } catch (error) {
        console.error("Table check error:", error);

        res.status(500).json({
            success: false,
            message: "Could not fetch database tables"
        });
    }
});

// Check database connection
app.get("/api/db-check", async (req, res) => {
    try {
        const result = await pool.query("SELECT NOW()");

        res.json({
            success: true,
            message: "PostgreSQL connected successfully",
            time: result.rows[0].now
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: "Database connection failed"
        });
    }
});

// Start the server
app.listen(PORT, () => {
    console.log(`SmartSeat server running on port ${PORT}`);
});
startHoldExpiry();
