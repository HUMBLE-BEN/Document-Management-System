const express = require("express")
const connectDb = require("./src/config/db")
const authRouter = require("./src/routes/auth.route")
const folderRouter = require("./src/routes/folder.router")
const fileRouter = require("./src/routes/file.router");
const adminRouter = require("./src/routes/admin.router");
const cors = require("cors")
const helmet = require("helmet")
const ENV = require("./src/config/env")
const cookieParser = require("cookie-parser")


const app = express();


app.use(helmet())
app.use(cors({
    origin(origin, callback) {
        // Requests without an Origin header include command-line clients and server-to-server calls.
        return callback(null, !origin || ENV.corsOrigins.includes(origin));
    },
    credentials: true,
}))
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use("/auth/api", authRouter)
app.use("/folder/api", folderRouter)
app.use("/file/api", fileRouter)
app.use("/admin/api", adminRouter)








const startServer = async () => {
    await connectDb();
    app.listen(ENV.PORT, () => {
        console.log(`Server running on port ${ENV.PORT}`)
    })
}

startServer().catch((error) => {
    console.error("Server startup failed:", error.message);
    process.exitCode = 1;
});
