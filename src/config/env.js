const { config } = require("dotenv");

config();

const ENV = {
    PORT: process.env.PORT || 4000,
    MONGODB_URL: process.env.MONGODB_URL,
};

module.exports = ENV;