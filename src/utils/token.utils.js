const ENV = require("../config/env")
const bcrypt = require("bcrypt")
const crypto = require("crypto");
const { updateMany } = require("../models/auth.model");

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


module.exports = {
    generateAccessToken,
    verifiedAccessToken,
    generateRefreshToken,
    hashToken,
}