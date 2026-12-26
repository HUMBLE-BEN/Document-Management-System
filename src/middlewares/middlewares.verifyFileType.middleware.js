const { fromBuffer } = require("file-type")
const { ALLOWED_MIME_TYPES } = require("../utils/allowedFileTypes")


const verifyFileType = async (req, res, next) => {
    try {
        if (!req.file) {
            return res.status(404).json({
                success: false,
                message: "no file uploaded"
            })
        }

        const detected = await fromBuffer(req.file.buffer);
        if (!detected || !ALLOWED_MIME_TYPES.includes(detected.mime)) {
            return res.status(415).json({ success: false, message: "Unsupported or corrupted file" });
        }

        req.file.mimetype = detected.mime; // trust the detected type, not the client's
        next();

    } catch (error) {
        console.error("[verify_File_Type_error]")
        return res.status(500).json({
            success: false,
            Message: "verify File Type filed"
        })
    }
}
module.exports = { verifyFileType }
