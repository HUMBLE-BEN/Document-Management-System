const joi = require("joi");






const authRequestSchema = {
    signUp: joi.object({
        userName: joi.string().required().min(3).max(50).trim(),
        password: joi.string().required().min(8).max(32),
        email: joi.string().trim().lowercase().required().email(),
        phoneNumber: joi.string().required()
    }),

    signIn: joi.object({
        email: joi.string().trim().lowercase().required().email(),
        password: joi.string().required().min(8).max(32)
    }),
    verifiedEmail: joi.object({
        email: joi.string().trim().lowercase().required().email(),
        otp: joi.string().required().pattern(/^\d{6}$/).messages({
            "string.pattern.base": "OTP must be exactly 6 digits",
        })
    }),
    resendOtp: joi.object({
        email: joi.string().trim().lowercase().required().email(),
    }),

    resetPassword: joi.object({
        email: joi.string().trim().lowercase().required().email(),
        otp: joi.string().required().min(6).max(6),
        newPassword: joi.string().required().min(8).max(32),
    }),


    forgotPassword:
        joi.object({
            email: joi.string().trim().lowercase().required().email(),
            otp: joi.string().required().min(6).max(6),
            newPassword: joi.string().required().min(8).max(32),
        }),

}

const validatBody = (schemaName) => {
    const schema = authRequestSchema[schemaName]
    if (!schema) {
        throw new Error(`Invalid schema name: ${schemaName}`);
    }
    return (req, res, next) => {
        const { error, value } = schema.validate(req.body, {
            abortEarly: false,
            allowUnknown: false,
            stripUnknown: false

        })
        if (error) {
            const details = error.details.map((d) => d.message)
            return res.status(400).json({
                success: false,
                error: details,
                message: details[0]
            })

        }
        req.body = value
        next()
    }

}





module.exports = validatBody
