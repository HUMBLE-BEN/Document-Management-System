const express = require("express")
const validatBody = require("../middlewares/vaildation.middwares")
const { signUp, emailVerification, otpResend } = require("../controllers/auth.controller")

const router = express.Router();


router.post("/sign_up", validatBody("signUp"), signUp)
router.post("/verify_email", validatBody("verifiedEmail"), emailVerification)
router.post("/resend_otp", validatBody("resendOtp"), otpResend)



module.exports = router;
