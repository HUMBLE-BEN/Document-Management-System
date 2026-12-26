const cloudinary = require("../config/cloudinary");

// Uploads a buffer as a PRIVATE ("authenticated") file.
const uploadToCloudinary = (buffer, userId) =>
    new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            {
                folder: `dms/${userId}`,
                resource_type: "raw",
                type: "authenticated", // this is the line that makes it private
            },
            (err, result) => (err ? reject(err) : resolve(result))
        );
        stream.end(buffer);
    });

module.exports = uploadToCloudinary;