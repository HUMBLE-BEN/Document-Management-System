// middleware/upload.js
const multer = require("multer");

const allowedFileType = [
    "application/pdf",
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
];



const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 10 * 1024 * 1024, // 10MB
        files: 1,
    },
    fileFilter: (req, file, cb) => {
        if (!allowedFileType.includes(file.mimetype)) {
            const error = new Error("File type not allowed");
            error.code = "INVALID_FILE_TYPE";
            return cb(error);
        }
        cb(null, true);
    },
});

module.exports = upload;


