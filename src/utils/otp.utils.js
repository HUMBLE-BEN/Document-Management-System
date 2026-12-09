const otpGenerator = require("otp-generator")

const generatOtp = () => {
    return otpGenerator.generate(6, {
        digits: true,
        alphabets: false,
        specialChars: false,
        upperCaseAlphabets: false,
        lowerCaseAlphabets: false,
    })
}

module.exports = generatOtp

