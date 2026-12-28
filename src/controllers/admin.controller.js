const User = require("../models/auth.model");
const File = require("../models/file.model");
const Folder = require("../models/folder.model");

const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);

// "role != admin" also matches older users who have no role field yet
const REGULAR_USERS = { role: { $ne: "admin" } };

const TYPE_LABELS = {
    "application/pdf": "PDF",
    "image/jpeg": "JPEG",
    "image/png": "PNG",
    "image/webp": "WebP",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "DOCX",
};

// GET /api/admin/stats
const getOverview = async (req, res) => {
    try {
        const [
            totalUsers,
            verifiedUsers,
            newUsers7Days,
            newUsers30Days,
            totalFolders,
            fileTotals,
            newFiles7Days,
            filesByType,
        ] = await Promise.all([
            User.countDocuments(REGULAR_USERS),
            User.countDocuments({ ...REGULAR_USERS, isVerified: true }),
            User.countDocuments({ ...REGULAR_USERS, createdAt: { $gte: daysAgo(7) } }),
            User.countDocuments({ ...REGULAR_USERS, createdAt: { $gte: daysAgo(30) } }),
            Folder.countDocuments(),
            File.aggregate([
                { $group: { _id: null, count: { $sum: 1 }, bytes: { $sum: "$size" } } },
            ]),
            File.countDocuments({ createdAt: { $gte: daysAgo(7) } }),
            File.aggregate([
                { $group: { _id: "$mimeType", count: { $sum: 1 }, bytes: { $sum: "$size" } } },
                { $sort: { count: -1 } },
            ]),
        ]);

        const totalFiles = fileTotals[0]?.count || 0;
        const totalBytes = fileTotals[0]?.bytes || 0;

        res.setHeader("Cache-Control", "private, no-store");
        return res.status(200).json({
            success: true,
            data: {
                users: {
                    total: totalUsers,
                    verified: verifiedUsers,
                    unverified: totalUsers - verifiedUsers,
                    newLast7Days: newUsers7Days,
                    newLast30Days: newUsers30Days,
                },
                files: {
                    total: totalFiles,
                    uploadedLast7Days: newFiles7Days,
                    averagePerUser: totalUsers ? Number((totalFiles / totalUsers).toFixed(1)) : 0,
                    byType: filesByType.map((t) => ({
                        type: TYPE_LABELS[t._id] || t._id,
                        count: t.count,
                        bytes: t.bytes,
                    })),
                },
                folders: { total: totalFolders },
                storage: {
                    totalBytes,
                    totalMB: Number((totalBytes / (1024 * 1024)).toFixed(2)),
                },
            },
        });
    } catch (error) {
        console.error("[ADMIN_OVERVIEW_ERROR]", error);
        return res.status(500).json({ success: false, message: "Could not load statistics" });
    }
};

// GET /api/admin/stats/activity?days=30   (daily signups and uploads)
const getActivity = async (req, res) => {
    try {
        const days = Math.min(Math.max(parseInt(req.query.days, 10) || 30, 1), 90);
        const since = daysAgo(days);

        const dailyCounts = (Model, extraMatch = {}) =>
            Model.aggregate([
                { $match: { createdAt: { $gte: since }, ...extraMatch } },
                {
                    $group: {
                        _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
                        count: { $sum: 1 },
                    },
                },
                { $sort: { _id: 1 } },
            ]);

        const [signups, uploads] = await Promise.all([
            dailyCounts(User, REGULAR_USERS),
            dailyCounts(File),
        ]);

        const format = (rows) => rows.map((r) => ({ date: r._id, count: r.count }));

        res.setHeader("Cache-Control", "private, no-store");
        return res.status(200).json({
            success: true,
            days,
            signups: format(signups), // days with zero activity are left out
            uploads: format(uploads),
        });
    } catch (error) {
        console.error("[ADMIN_ACTIVITY_ERROR]", error);
        return res.status(500).json({ success: false, message: "Could not load activity" });
    }
};

module.exports = { getOverview, getActivity };