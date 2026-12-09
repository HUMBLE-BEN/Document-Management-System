const dns = require("node:dns");
dns.setServers(["8.8.8.8", "1.1.1.1"]);




const mongoose = require("mongoose");
const ENV = require("./env");



const connectDb = async () => {
    try {
        const databaseConnect = await mongoose.connect(ENV.MONGODB_URL)
        console.log(`the database is connected ${databaseConnect.connection.host}`);

    } catch (error) {
        console.error("DB_CONFIG_E;RROR")
        throw error;
    }
}


module.exports = connectDb;

