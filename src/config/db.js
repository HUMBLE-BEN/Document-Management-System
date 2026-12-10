const dns = require("node:dns");
dns.setServers(["8.8.8.8", "1.1.1.1"])
const mongoose = require("mongoose");
const ENV = require("./env");

const connectDb = async () => {
    try {
        if (!ENV.MONGODB_URL) {
            throw new Error("MONGODB_URL is missing from the environment");
        }

        // Optional: set DNS_SERVERS=8.8.8.8,1.1.1.1 when the system resolver
        // cannot resolve Atlas SRV records. Leave unset to use system DNS.
        if (ENV.DNS_SERVERS.length > 0) {
            dns.setServers(ENV.DNS_SERVERS);
        }

        const databaseConnect = await mongoose.connect(ENV.MONGODB_URL);
        console.log(`the database is connected ${databaseConnect.connection.host}`);
    } catch (error) {
        console.error("[DB_CONNECTION_ERROR]", error.message);
        throw error;
    }
}


module.exports = connectDb;

