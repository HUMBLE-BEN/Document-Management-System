const mongoose = require("mongoose");





const UserSchema = new mongoose.Schema({
  userName: {
    type: String,
    required: true,
    unique: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
  },
  password: {
    type: String,
    required: true,
  },
  phoneNumber: {
    type: Number,
    require: true,
    unique: true,
    trim: true,
    validate: {
      // adjust this regex to the phone format you want to accept
      validator: (v) => /^[0-9]{10,15}$/.test(v),
      message: "phone number must be 10 to 15 digits",
    },
  },

  role: {
    type: String,
    enum: ["admin", "editor", "viewer"],
    default: "viewer"
  },
  refreshToken: {
    type: String,
    require: true
  },
  otp: {
    type: Number,
    required: true
  },
  isVerified: {
    type: Boolean,
    default: false

  },
  otpExpireAt: {
    type: Date,
    required: true

  },
  otpCreatedAt: {
    type: Date,
    default: null,
  }
}, { timestamps: true }
);

const User = mongoose.model("User", UserSchema);
module.exports = User;
