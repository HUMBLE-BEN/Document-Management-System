// routes/file.routes.js
const express = require("express");
const { zodValidation } = require("../middlewares/middleware.validators.schemas");
const { authenticateToken } = require("../middlewares/auth.middelware"); // match your real file name
const upload = require("../utils/multer.utils");
const { verifyFileType } = require("../middlewares/middlewares.verifyFileType.middleware");
const { uploadLimiter, downloadLimiter } = require("../middlewares/rateLimit");
const { uploadFile, getMyFiles, getFile, downloadFile, previewFile, updateFile, moveFile, deleteFile } = require("../controllers/file.Controller");

const router = express.Router();

router.use(authenticateToken); // every file route requires a logged-in user

// Upload: the order of these middlewares matters (explained below)
router.post("/upload_file", uploadLimiter, upload.single("file"), verifyFileType, zodValidation("uploadFile"), uploadFile
);

// Read
router.get("/get_my_files", getMyFiles);
router.get("/get_file/:id", zodValidation("idParam", "params"), getFile);
router.get("/download_file/:id", downloadLimiter, zodValidation("idParam", "params"), downloadFile);
router.get("/preview_file/:id", downloadLimiter, zodValidation("idParam", "params"), previewFile);

// Change
router.put("/update_file/:id", zodValidation("idParam", "params"), zodValidation("updateFile"), updateFile);
router.put("/move_file/:id", zodValidation("idParam", "params"), zodValidation("moveFile"), moveFile);

// Delete
router.delete("/delete_file/:id", zodValidation("idParam", "params"), deleteFile);

module.exports = router;
