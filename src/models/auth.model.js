const mongoose = require("mongoose");

const UserSchema = new mongoose.Schema({
    userName:
    {
        type: String,
        required: true,
        unique: true,
        trim: true
    },
    email: {
        type: String,
        required: true,
        unique: true,
        trim: true
    },
    password: {
        type: String,
        required: true
    },
    // Keep phone numbers as strings so leading zeroes and international prefixes survive.
    phoneNumber: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        validate: {
            validator: (value) => /^\+?[0-9]{10,15}$/.test(value),
            message: "phone number must contain 10 to 15 digits, optionally prefixed by +",
        },
    },
    role: {
        type: String,
        enum: ["admin", "editor", "viewer"],
        default: "viewer"
    },
    refreshToken: {
        type: String,
        default: null,
        select: false
    },
    otp: {
        type: String,
        default: null,
        select: false
    },
    otpPurpose: {
        type: String,
        enum: ["verify_email", "reset_password", null],
        default: null,
        select: false
    },
    otpAttempts: {
        type: Number,
        default: 0,
        select: false
    },
    isVerified: {
        type: Boolean,
        default: false
    },
    otpExpireAt: {
        type: Date,
        default: null,
        select:
            false
    },
    otpCreatedAt: {
        type: Date,
        default: null,
        select: false
    },
}, { timestamps: true });

const User = mongoose.model("User", UserSchema);
module.exports = User;
