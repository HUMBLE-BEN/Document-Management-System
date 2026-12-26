const { rateLimit } = require("express-rate-limit");

exports.uploadLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    message: { message: "Too many uploads, try again later" },
});

exports.downloadLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    message: { message: "Too many download requests, try again later" },
});
