const { config } = require("dotenv");

config();

const ENV = {
    PORT: process.env.PORT || 4000,
    MONGODB_URL: process.env.MONGODB_URL,
    DNS_SERVERS: process.env.DNS_SERVERS
        ? process.env.DNS_SERVERS.split(",").map((server) => server.trim()).filter(Boolean)
        : [],


    brevoApiKey: process.env.BREVO_API_KEY,
    brevoSenderEmail: process.env.BREVO_SENDER_EMAIL,
    brevoSenderName: process.env.BREVO_SENDER_NAME ? process.env.BREVO_SENDER_NAME.replace(/"/g, '') : "Document Management System",
    otpExpireTime: parseInt(process.env.OTP_EXPIRESAT_TIME || "10", 10),

    otpResendCoolDown: parseInt(process.env.OTP_RESEND_COOLDOWN || 10),
    otpMaxAttempt: parseInt(process.env.OTP_MAX_ATTEMPTS || 10),


    jwt_access_secret: process.env.JWT_ACCESS_SECRET || "DocuVault",
    jwt_refresh_secret: process.env.JWT_REFRESH_SECRET,
    // jsonwebtoken accepts durations such as "15m" or numeric seconds.
    jwt_access_expires: (process.env.JWT_ACCESS_EXPIRES_IN || "15m").trim(),
    // Keep the refresh lifetime in days for the cookie maxAge calculation.
    refresh_token_expires: parseInt(
        (process.env.JWT_REFRESH_EXPIRES_IN || "30d").trim(),
        10
    ),


    // cookie parser
    node_evn: process.env.NODE_ENV || "development",
    cookie_secure: process.env.COOKIE_SECURE === "FALSE" ||
        process.env.NODE_ENV === "production",
    cookie_same_site: process.env.COOKIE_SAME_SITE || "lax",





    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    cloud_api_key: process.env.CLOUDINARY_API_KEY,
    cloud_api_secret: process.env.CLOUDINARY_SECRET_KEY,

    //encrypted master key by crypto
    encryption_master_key: process.env.ENCRYPTION_MASTER_KEY,
    encryption_algo: (process.env.ENCRYPTION_ALGO || "aes-256-gcm")
        .trim()
        .replace(/[\"',]/g, ""),

    server_link_ttl_seconds: process.env.SERVER_LINK_TTL_SECONDS,
    object_id: process.env.OBJECT_ID,
    previewable: (process.env.PREVIEWABLE || "application/pdf,image/jpeg,image/png")
        .split(",")
        .map((type) => type.replace(/[\"'\[\];]/g, "").trim().toLowerCase())
        .filter(Boolean)


};

module.exports = ENV;
