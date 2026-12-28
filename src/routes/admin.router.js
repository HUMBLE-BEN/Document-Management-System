const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { authenticateToken } = require("../middlewares/auth.middelware"); // match your real file name
const authorizeAdmin = require("../middlewares/admin.middleware");       // match your real file name
const { getOverview, getActivity } = require("../controllers/admin.controller");

const router = express.Router();

const adminLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    message: { success: false, message: "Too many requests, try again later" },
});

// Order matters: log in first, then check the role
router.use(adminLimiter, authenticateToken, authorizeAdmin);

router.get("/admin_stats", getOverview);
router.get("/admin_stats_activity/activity", getActivity);

module.exports = router;
