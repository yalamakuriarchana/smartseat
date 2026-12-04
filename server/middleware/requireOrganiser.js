const requireOrganiser = (req, res, next) => {
    if (req.user.role !== "organiser") {
        return res.status(403).json({
            success: false,
            message: "Access denied. Only organisers can create events."
        });
    }

    next();
};

module.exports = requireOrganiser;