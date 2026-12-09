const express = require("express")
const connectDb = require("./src/config/db")
const Router = require("./src/routes/auth.route")
const cors = require("cors")
const helmet = require("helmet")
const ENV = require("./src/config/env")


const app = express();


app.use(helmet())
app.use(cors())
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/auth/api", Router)








const startServer = async () => {
    await connectDb();
    app.listen(ENV.PORT, () => {
        console.log(`Server running on port ${ENV.PORT}`)
    })
}

startServer()
