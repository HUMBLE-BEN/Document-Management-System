
const multer = require("multer");

module.exports = (err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE")
            return res.status(413).json({ message: "File too large (max 10MB)" });
        if (err.code === "LIMIT_UNEXPECTED_FILE")
            return res.status(400).json({ message: 'Upload the file using the field name "file"' });
        return res.status(400).json({ message: err.message });
    }

    if (err.message === "File type not allowed")
        return res.status(415).json({ message: err.message });

    if (err.name === "CastError")
        return res.status(400).json({ message: "Invalid ID" });

    console.error(err);
    res.status(500).json({ message: "Something went wrong" });
};