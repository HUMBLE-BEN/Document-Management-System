const express = require("express");
const validateBody = require("../middlewares/vaildation.middwares");
const { authenticateToken } = require("../middlewares/auth.middelware");
const {
    signUp,
    emailVerification,
    otpResend,
    userSignIn,
    refreshAccessToken,
    signOut,
    signOutAll,
    forgotPassword,
    resetPassword,
} = require("../controllers/auth.controller");

const router = express.Router();

router.post("/sign_up", validateBody("signUp"), signUp);
router.post("/verify_email", validateBody("verifiedEmail"), emailVerification);
router.post("/resend_otp", validateBody("resendOtp"), otpResend);
router.post("/user_sign_in", validateBody("signIn"), userSignIn);
router.post("/refresh_token", refreshAccessToken);
router.post("/sign_out", signOut);
router.post("/sign_out_all", authenticateToken, signOutAll);
router.post("/forgot_password", validateBody("forgotPassword"), forgotPassword);
router.post("/reset_password", validateBody("resetPassword"), resetPassword);

module.exports = router;
