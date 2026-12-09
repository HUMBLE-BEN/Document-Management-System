const { config } = require("dotenv");

config();

const ENV = {
    PORT: process.env.PORT || 4000,
    MONGODB_URL: process.env.MONGODB_URL,


    brevoApiKey: process.env.BREVO_API_KEY,
    brevoSenderEmail: process.env.BREVO_SENDER_EMAIL,
    brevoSenderName: process.env.BREVO_SENDER_NAME ? process.env.BREVO_SENDER_NAME.replace(/"/g, '') : "Document Management System",
    otpExpireTime: parseInt(process.env.OTP_EXPIRESAT_TIME || "10", 10),

    otpResendCoolDown: parseInt(process.env.OTP_RESEND_COOLDOWN || 10),
    otpMaxAttempt: parseInt(process.env.OTP_MAX_ATTEMPTS || 10),
};

module.exports = ENV;