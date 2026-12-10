const ENV = require("../config/env")
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt")
const crypto = require("crypto");


const generateAccessToken = (payLoad) => {
    return jwt.sign(payLoad, ENV.jwt_access_secret, {
        expiresIn: ENV.jwt_access_expires
    });

}

const verifiedAccessToken = (token) => {
    jwt.verify(token, ENV.jwt_access_secret, {
        expiresIn: ENV.jwt_access_expires
    })
}



const generateRefreshToken = () => {
    return crypto.randomBytes(50).toString("hex")

}



const hashToken = (token) => {
    return crypto.createHash("sha256").update(token).digest("hex")
}

const getRefreshTokenCookieOptions = () => ({
    httpOnly: true,
    secure: ENV.cookie_secure,
    sameSite: ENV.cookie_same_site,
    maxAge: ENV.refresh_token_expires * 24 * 60 * 60 * 1000,
    path: '/auth/api'
})

module.exports = {
    generateAccessToken,
    verifiedAccessToken,
    generateRefreshToken,
    hashToken,
    getRefreshTokenCookieOptions
}