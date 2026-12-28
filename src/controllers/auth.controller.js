const ENV = require("../config/env")
const User = require("../models/auth.model")
const generateOtp = require("../utils/otp.utils")
const { sendOtpEmail } = require("../utils/utils.emailSetup")
const { ensureDefaultFolders } = require("../utils/folder.utils");
const { generateAccessToken, generateRefreshToken, hashToken, getRefreshTokenCookieOptions } = require("../utils/token.utils")
const bcrypt = require("bcrypt")

const getOtpExpiryDate = () => new Date(Date.now() + (Number(ENV.otpExpireTime || 10) * 60 * 1000));


const signUp = async (req, res) => {
    try {
        const { userName, phoneNumber, password } = req.body;
        const email = req.body.email.toLowerCase().trim();

        const existingUser = await User.findOne({ email });

        if (existingUser) {
            if (existingUser.isVerified) {
                return res.status(409).json({
                    success: false,
                    message: "This user already exists, please sign in",
                });
            }

            existingUser.password = await bcrypt.hash(password, 10);
            if (userName) existingUser.userName = userName;
            if (phoneNumber) existingUser.phoneNumber = phoneNumber;

            const plainOtp = generateOtp();
            existingUser.otp = await bcrypt.hash(plainOtp, 10);
            existingUser.otpExpireAt = getOtpExpiryDate();
            existingUser.otpCreatedAt = new Date();

            await existingUser.save();
            await sendOtpEmail({
                to: existingUser.email,
                otp: plainOtp,
                purpose: "Verify your email",
            });
            await ensureDefaultFolders(existingUser._id);

            return res.status(200).json({
                success: true,
                message: "Unverified account found, OTP has been sent to your email",
                email: existingUser.email,
            });
        }

        const hashPassword = await bcrypt.hash(password, 10);
        const plainOtp = generateOtp();

        const newUser = await User.create({

            userName,
            email,
            phoneNumber,
            password: hashPassword,
            otp: await bcrypt.hash(plainOtp, 10),
            otpExpireAt: getOtpExpiryDate(),
            otpCreatedAt: new Date(),
            isVerified: false,
        });
        await ensureDefaultFolders(newUser._id);

        await sendOtpEmail({
            to: newUser.email,
            otp: plainOtp,
            purpose: "Verify your email",
        });

        return res.status(201).json({
            success: true,
            message: "Sign up successful, OTP has been sent to your email",
            email: newUser.email,
        });
    } catch (error) {
        console.error("[SIGN_UP_CONTROLLER_ERROR]", error);
        return res.status(500).json({
            success: false,
            message: "Sign up failed, please try again",
        });
    }
};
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
        const otpMatches = Boolean(verifyUser.otp) && await bcrypt.compare(submittedOtp, verifyUser.otp);
        if (!otpMatches) {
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

        const user = await User.findOne({ email }).select("+otpCreatedAt")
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
        user.otp = await bcrypt.hash(plainOtp, 10);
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
        if (!user || !(await bcrypt.compare(password, user.password))) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password.",
            })
        }
        if (!user.isVerified) {
            return res.status(403).json({
                success: false,
                message: "Please verify your email before signing in.",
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
        console.error("[userSignIn_controller_error]", error.message)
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
            user.otp = await bcrypt.hash(plainOtp, 10),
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

        const user = await User.findOne({ email }).select("+otp +otpExpireAt")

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
        const submittedOtp = String(otp).trim();
        const otpMatches = Boolean(user.otp) && await bcrypt.compare(submittedOtp, user.otp);
        if (!otpMatches) {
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
