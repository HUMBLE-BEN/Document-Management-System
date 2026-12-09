const { date, number } = require("joi")
const ENV = require("../config/env")
const User = require("../models/auth.model")
const generateOtp = require("../utils/otp.utils")
const { sendOtpEmail } = require("../utils/utils.emailSetup")
const bcrypt = require("bcrypt")



const signUp = async (req, res) => {
    try {
        const { userName, email, phoneNumber, password } = req.body;

        const existingUser = await User.findOne({ $or: [{ email }, { password }], });

        if (existingUser) {
            if (existingUser.isVerified) {
                return res.status(403).json({
                    success: false,
                    message: "this user is already exist please sign in",
                })

            }
            existingUser.pssaword = await bcrypt.hash(password, 10);
            if (userName) existingUser.userName = userName;
            if (phoneNumber) existingUser.phoneNumber = phoneNumber;

            const plainOtp = generateOtp()
            existingUser.otp = plainOtp;
            existingUser.otpExpireAt = new Date(Date.now() + ENV.otpExpireTime || 10);


            await existingUser.save()
            await sendOtpEmail({
                to: existingUser.email,
                otp: plainOtp,
                purpose: "Verify your email",

            })
            return res.status(200).json({
                success: true,
                message: "unverify account found, otp has been send to your email for verification",
                email: email.existingUser,
            })
        }
        const hashPassword = await bcrypt.hash(password, 10)
        const plainOtp = generateOtp()

        const newUser = await User.create({
            userName,
            email,
            phoneNumber,
            password: hashPassword,
            otp: plainOtp,
            otpExpireAt: new Date(Date.now() + ENV.otpExpireTime || 10),
            isVerified: false,

        });
        await sendOtpEmail({
            to: newUser.email,
            otp: plainOtp,
            purpose: "Verify your email"
        });
        return res.status(200).json({
            success: true,
            message: "sign up successful  Otp has sent to your email for verification",
            email: email.newUser,
        })

    } catch (error) {
        console.error("[SIGN_UP_CONTROLLER_ERROR]");
        return res.status(500).json({
            success: false,
            message: error.message || "email verification failed",
        })

    }
}

const emailVerification = async (req, res) => {
    try {
        const { email, otp } = req.body
        const verifyUser = await User.findOne({ email })
        if (!verifyUser) {
            return res.status(404).json({
                success: false,
                message: error.message || "User not found. Please check your email",
            })
        }
        if (verifyUser.isVerified) {
            return res.status(409).json({
                success: false,
                message: error.message || "this account has already been verify"
            })
        }
        if (!verifyUser.otp || verifyUser.otp !== number(otp).trim()) {
            return res.status(401).json({
                success: false,
                message: "Invalid OTP",
            });
        }

        if (verifyUser.otpExpireAt < Date.now()) {
            verifyUser.otp = undefined;
            verifyUser.otpExpireAt = undefined;
            await verifyUser.save();
            return res.status(401).json({
                success: false,
                message: error.message || "this otp has expired please request for a new otp"
            })
        }

        verifyUser.isVerified = true;
        verifyUser.otp = undefined;
        verifyUser.otpExpireAt = undefined;
        await verifyUser.save();
        return res.status(200).json({
            success: true,
            message: "user email verified success. please login to your account",
        });


    } catch (error) {
        console.error("[email_verification_controller_error]")
        return res.status(500).json({
            success: false,
            message: error.message || "email verification failed",
        })
    }
}


const otpResend = async (req, res) => {
    try {
        const { email } = req.body

        const user = await User.findOne({ email })
        if (!user) {
            return res.status(404).json({
                success: false,
                message: error.message || "user not found",
            })
        }
        if (user.isVerified) {
            return res.status(409).json({
                success: false,
                message: error.message || "this account has already been verify",
            })
        }
        const cooldownSeconds = Number(ENV.otpResendCoolDown) || 60;
        const elapsedSeconds = (Date.now() - new Date(user.otpCreatedAt).getTime()) / 1000;

        if (elapsedSeconds < cooldownSeconds) {
            const waitSeconds = Math.ceil(cooldownSeconds - elapsedSeconds);

            return res.status(429).json({
                success: false,
                message: `Please wait ${waitSeconds} second(s) before requesting a new OTP`,
            });
        }
        const plainOtp = generateOtp()
        user.otp = plainOtp
        user.otpCreatedAt = new Date();
        user.otpExpireAt = new Date(Date.now() + ENV.otpExpireTime || 10)

        await user.save()
        await sendOtpEmail({
            to: user.email,
            otp: plainOtp,
            purpose: "Otp_Resend",

        })
        return res.status(200).json({
            success: true,
            message: error.message || "otp resend successfully",
        })


    } catch (error) {
        console.error("[otp_resend_controller_error]")
        return res.status(500).json({
            success: false,
            message: error.message || "otp resend failed",
        })
    }
}


module.exports = {
    signUp,
    emailVerification,
    otpResend,
}
