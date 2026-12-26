const cloudinary = require("cloudinary").v2;

const ENV = require("./env");

cloudinary.config({
    cloud_name: ENV.cloud_name,
    api_key: ENV.cloud_api_key,
    api_secret: ENV.cloud_api_secret,
});



module.exports = cloudinary;
