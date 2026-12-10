const ENV = require("../config/env")
const User = require("../models/auth.model")
const generateOtp = require("../utils/otp.utils")
const { sendOtpEmail } = require("../utils/utils.emailSetup")
const { generateAccessToken, generateRefreshToken, hashToken, getRefreshTokenCookieOptions } = require("../utils/token.utils")
const bcrypt = require("bcrypt")

const getOtpExpiryDate = () => new Date(Date.now() + (Number(ENV.otpExpireTime || 10) * 60 * 1000));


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
            existingUser.otpExpireAt = getOtpExpiryDate();
            existingUser.otpCreatedAt = new Date();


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
            otpExpireAt: getOtpExpiryDate(),
            otpCreatedAt: new Date(),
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
        // OTP fields are select:false in the schema, so explicitly load them for verification.
        const verifyUser = await User.findOne({ email })
            .select("+otp +otpExpireAt +otpCreatedAt +otpPurpose +otpAttempts");
        if (!verifyUser) {
            return res.status(404).json({
                success: false,
                message: "User not found. Please check your email.",
            })
        }
        if (verifyUser.isVerified) {
            return res.status(409).json({
                success: false,
                message: "This account has already been verified.",
            })
        }
        const submittedOtp = String(otp).trim();
        const storedOtp = verifyUser.otp == null ? "" : String(verifyUser.otp).trim();
        const otpMatches = storedOtp === submittedOtp ||
            (/^\d{6}$/.test(submittedOtp) && /^\d+$/.test(storedOtp) && Number(storedOtp) === Number(submittedOtp));
        if (!storedOtp || !otpMatches) {
            return res.status(400).json({
                success: false,
                message: "Invalid OTP.",
            });
        }


        if (verifyUser.otpExpireAt < Date.now()) {
            verifyUser.otp = undefined;
            verifyUser.otpExpireAt = undefined;
            await verifyUser.save();
            return res.status(401).json({
                success: false,
                message: "This OTP has expired. Please request a new one.",
            })
        }

        verifyUser.isVerified = true;
        verifyUser.otp = undefined;
        verifyUser.otpExpireAt = undefined;
        await verifyUser.save();
        return res.status(200).json({
            success: true,
            message: "user email verified success. please sign in to your account",
        });


    } catch (error) {
        console.error("[email_verification_controller_error]", error.message)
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
        user.otpExpireAt = getOtpExpiryDate();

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

const userSignIn = async (req, res) => {
    try {
        const { email, password } = req.body
        const user = await User.findOne({ email })
        if (!user) {
            return res.status(404).json({
                success: false,
                message: error.message || "user not found",
            })
        }
        const isMatch = await bcrypt.compare(password, user.password)
        if (!isMatch) {
            return res.status(409).json({
                success: false,
                message: error.message || "invalid credential please check your email or password",
            })
        }
        if (!user.isVerified) {
            return res.status(409).json({
                success: false,
                message: error.message || "this account is not verified please check your email to verified your account",
                isVerified: false,
            })
        }
        const rawRefreshToken = generateRefreshToken()
        const hashRawRefreshToken = hashToken(rawRefreshToken)

        user.refreshToken = hashRawRefreshToken
        await user.save()

        const accessToken = generateAccessToken({
            sub: user._id.toString(),
            email: user.email,
            role: user.role,
        })
        res.cookie("refresh_token", rawRefreshToken, getRefreshTokenCookieOptions())

        return res.status(200).json({
            success: true,
            message: "Login successful",
            accessToken,
            user: {
                id: user._id,
                email: user.email,
                userName: user.userName,
                isVerified: user.isVerified,
                phoneNumber: user.phoneNumber,
            },
        });

    } catch (error) {
        console.error("[userSignIn_controller_error]")
        return res.status(500).json({
            success: false,
            message: error.message || "sign in  failed",
        })

    }
}
const refreshAccessToken = async (req, res) => {
    try {
        const rawRefreshToken = req.cookies?.refresh_token || req.body?.refreshToken;
        if (!rawRefreshToken) {
            return res.status(401).json({
                success: false,
                message: " Refresh token is missing, please sign in"
            })
        }

        const refreshTokenHash = hashToken(rawRefreshToken)
        const user = await User.findOne({ refreshToken: refreshTokenHash }).select("+refreshToken");

        if (!user) {
            res.clearCookie('refresh_token', getRefreshTokenCookieOptions())
            return res.status(401).json({
                success: false,
                message: " Refresh token is invalid or expired, please sign in"
            })
        }

        if (!user.isVerified) {
            return res.status(403).json({
                success: false,
                message: " your email is not verified, please verified your email first"
            })
        }
        const newRawRefreshToken = generateRefreshToken();
        const newRawRefreshTokenHash = hashToken(newRawRefreshToken);

        user.refreshToken = newRawRefreshTokenHash
        await user.save()

        const accessToken = generateAccessToken({
            sub: user._id.toString(),
            email: user.email,
            role: user.role,
        });

        res.cookie("refresh_token", newRawRefreshToken, getRefreshTokenCookieOptions())



        return res.status(200).json({
            success: true,
            message: "Access Token Refresh Successfully",
            accessToken,


        })

    } catch (error) {
        console.error("[refreshAccessToken_controller_error]")
        return res.status(500).json({
            success: false,
            message: error.message || "refresh Access Token failed",
        })

    }
}
const signOut = async (req, res) => {
    try {
        const rawRefreshToken = req.cookie?.refresh_token || req.body?.refreshToken;

        if (rawRefreshToken) {
            const hashRawRefreshToken = hashToken(rawRefreshToken)
            await User.findOneAndUpdate({
                refreshToken: hashRawRefreshToken,
                refreshToken: null,
            })

        }
        res.clearCookie("refresh_token", getRefreshTokenCookieOptions())

        return res.status(200).json({
            success: true,
            message: "Logout successful",
        })

    } catch (error) {
        console.error("[sign_out_controller_error]")
        return res.status(500).json({
            success: false,
            message: error.message || "sign out failed",
        })

    }
}


const signOutAll = async (req, res) => {
    try {
        await User.findByIdAndUpdate(req.user._id,
            { refreshToken: null })

        res.clearCookie("refresh_token", getRefreshTokenCookieOptions())
        return res.status(200).json({
            success: true,
            message: " logout on all device successful",
        })


    } catch (error) {
        console.error('[LOGOUT_ALL_CONTROLLER_ERROR]', error.message)
        return res.status(500).json({
            success: false,
            message: "Logout All failed ",
        })
    }
}

const forgotPassword = async (req, res) => {
    try {
        const { email } = req.body

        const user = await User.findOne({ email })

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "user not found"
            })
        }
        if (!user.isVerified) {
            return res.status(409).json({
                success: false,
                message: "this email is not verified"
            })
        }

        if (user) {
            const plainOtp = generateOtp()
            user.otp = plainOtp,
                user.otpExpireAt = new Date(Date.now() + ENV.otpExpireTime * 60 * 1000)

            await user.save()
            await sendOtpEmail({
                to: email,
                otp: plainOtp,
                purpose: "forgotPassword"
            })
            return res.status(200).json({
                success: true,
                message: "opt sent successfully"
            })
        }

    } catch (error) {
        console.error('[FORGOTPASSWORD_CONTROLLER_ERROR]', error.message)
        return res.status(500).json({
            success: false,
            message: " ForgetPassword failed",
        })

    }
}


const resetPassword = async (req, res) => {
    try {
        const { email, otp, newPassword } = req.body

        const user = await User.findOne({ email })

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "user not found",
            })
        }
        if (!user.isVerified) {
            return res.status(403).json({
                success: false,
                message: "this email is nit verified",
            })
        }
        if (user.otp !== otp) {
            return res.status(403).json({
                success: false,
                message: "invaild otp please enter correct otp",
            })
        }
        if (user.otpExpireAt < new Date()) {
            return res.status(401).json({
                success: false,
                message: "otp has expire"
            })
        }

        const hashPassword = await bcrypt.hash(newPassword, 10)


        user.password = hashPassword,
            user.otp = null,
            user.otpExpireAt = null,
            user.refreshToken = null,
            user.isVerified = true,
            await user.save()
        return res.status(200).json({

            success: true,
            message: " password rest successfully",
        })


    } catch (error) {
        console.error('[RESETPASSWORD_CONTROLLER_ERROR]', error.message)
        return res.status(500).json({
            success: false,
            message: " resetPassword failed",
        })
    }

}

module.exports = {
    signUp,
    emailVerification,
    otpResend,
    userSignIn,
    refreshAccessToken,
    signOut,
    signOutAll,
    forgotPassword,
    resetPassword,

}
