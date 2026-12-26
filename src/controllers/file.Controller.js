

const File = require("../models/file.model.js")
const Folder = require("../models/folder.model.js")
const cloudinary = require("../config/cloudinary.js")
const ENV = require("../config/env.js")
const uploadToCloudinary = require("../utils/utils.uploadToCloudinary.js")
const { encryptBuffer, decryptBuffer, hashBuffer } = require("../utils/utils.encryption.js")
const User = require("../models/auth.model.js");


const MAX_FILES_PER_FOLDER = 100;


// Finds the user's file, fetches the encrypted bytes from Cloudinary, decrypts them.
const loadDecryptedFile = async (FileId, ownerId) => {
    const file = await File.findOne({ _id: FileId, owner: ownerId }).select("+encryption")
    if (!file)
        return null;

    //create a private url
    const linkTtlSeconds = Number(ENV.server_link_ttl_seconds) || 60;
    const url = cloudinary.utils.private_download_url(file.cloudinaryPublicId, "", {
        resource_type: file.cloudinaryResourceType,
        type: "authenticated",
        expires_at: Math.floor(Date.now() / 1000) + linkTtlSeconds,
    });
    //fetch the url
    const upstream = await fetch(url)
    if (!upstream.ok) {
        throw new Error(`Cloudinary fetch failed with status ${upstream.status}`);
    }
    //
    const encrypted = Buffer.from(await upstream.arrayBuffer());
    const buffer = decryptBuffer(encrypted, file.encryption);
    return { file, buffer };
};

const sendDecrypted = (res, file, buffer, disposition) => {
    res.setHeader("Content-Type", file.mimeType);
    res.setHeader("Content-Length", buffer.length);
    res.setHeader(
        "Content-Disposition",
        `${disposition}; filename*=UTF-8''${encodeURIComponent(file.originalName)}`
    );
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");
    return res.status(200).send(buffer);
};



// upload file endpoint

const uploadFile = async (req, res) => {
    try {
        const { folder: folderId, description, title } = req.body
        const folder = await Folder.findOne({ _id: folderId, owner: req.user.id });

        if (!folder) {
            return res.status(400).json({
                success: false,
                message: "folder not found"
            })
        }
        const user = await User.findById(req.user.id).select("isVerified");
        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }
        if (!user.isVerified) {
            return res.status(403).json({
                success: false,
                message: "Please verify your account before creating a uploading a file",
            });
        }

        const fileCount = await File.countDocuments({
            folder: folder._id,
            owner: req.user.id,
        });
        if (fileCount >= MAX_FILES_PER_FOLDER) {
            return res.status(400).json({
                success: false,
                message: `This folder iull (${MAX_FILES_PER_FOLDER} files maximum). Delete some files or use another folder.`,
            });
        }

        // 3. is this exact file already in this folder?
        const contentHash = hashBuffer(req.file.buffer);
        const duplicate = await File.findOne({
            owner: req.user.id,
            folder: folder._id,
            contentHash,
        }).select("title");
        if (duplicate) {
            return res.status(409).json({
                success: false,
                message: `This file already exists in "${folder.name}" as "${duplicate.title}"`,
            });
        }

        // 4. encrypt, upload, save
        const { encrypted, meta } = encryptBuffer(req.file.buffer);
        const result = await uploadToCloudinary(encrypted, req.user.id);

        try {
            const file = await File.create({
                owner: req.user.id,
                folder: folder._id,
                originalName: req.file.originalname,
                title: title || req.file.originalname,
                description,
                mimeType: req.file.mimetype,
                size: req.file.size,
                contentHash,
                cloudinaryPublicId: result.public_id,
                cloudinaryResourceType: result.resource_type,
                encryption: meta,
            });

            return res.status(201).json({
                success: true,
                message: "File uploaded successfully",
                data: file,
            });
        } catch (dbError) {
            // save failed: remove the Cloudinary copy so nothing is orphaned
            await cloudinary.uploader
                .destroy(result.public_id, {
                    resource_type: result.resource_type,
                    type: "authenticated",
                })
                .catch((e) => console.error("[CLOUDINARY_CLEANUP_ERROR]", e));

            // two identical uploads at the same moment: the unique index catches the second
            if (dbError.code === 11000) {
                return res.status(409).json({
                    success: false,
                    message: "This file already exists in this folder",
                });
            }
            throw dbError;
        }
    } catch (error) {
        console.error("[UPLOAD_FILE_ERROR]", error);
        return res.status(500).json({ success: false, message: "Upload failed" });
    }
};


// GET /?folder=<folderId>
const getMyFiles = async (req, res) => {
    try {
        const filter = { owner: req.user.id };

        if (req.query.folder) {
            if (typeof req.query.folder !== "string" || !OBJECT_ID.test(req.query.folder)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid folder ID"
                });
            }
            filter.folder = req.query.folder;
        }

        const files = await File.find(filter).populate("folder", "name").sort({ createdAt: -1 });
        return res.status(200).json({
            success: true, files,
            message: "get file successful",

        });
    } catch (error) {
        console.error("[GET_MY_FILES_ERROR]", error);
        return res.status(500).json({
            success: false,
            message: "Could not fetch files"
        });
    }
};

// GET /:id
const getFile = async (req, res) => {
    try {
        const file = await File.findOne({ _id: req.params.id, owner: req.user.id }).populate(
            "folder",
            "name"
        );
        if (!file) {
            return res.status(404).json({
                success: false,
                message: "File not found"
            });
        }
        return res.status(200).json({
            success: true, file,
            message: "file get successful"
        });
    } catch (error) {
        console.error("[GET_FILE_ERROR]", error);
        return res.status(500).json({
            success: false,
            message: "Could not fetch file"
        });
    }
};

// GET /:id/download  -> decrypted file as an attachment
const downloadFile = async (req, res) => {
    try {
        const loaded = await loadDecryptedFile(req.params.id, req.user.id);
        if (!loaded) {
            return res.status(404).json({
                success: false,
                message: "File not found"
            });
        }
        return sendDecrypted(res, loaded.file, loaded.buffer, "attachment");

    } catch (error) {
        console.error("[DOWNLOAD_FILE_ERROR]", error);
        return res.status(500).json({ success: false, message: "Download failed" });
    }
};

// GET /:id/preview  -> decrypted file shown inline (PDF and images only)
const previewFile = async (req, res) => {
    try {
        const loaded = await loadDecryptedFile(req.params.id, req.user.id);
        if (!loaded) {
            return res.status(404).json({
                success: false,
                message: "File not found"
            });
        }
        if (!ENV.previewable.includes(loaded.file.mimeType)) {
            return res.status(415).json({
                success: false,
                message: "This file type can't be previewed. Please download it instead.",
            });
        }
        return sendDecrypted(res, loaded.file, loaded.buffer, "inline");
    } catch (error) {
        console.error("[PREVIEW_FILE_ERROR]", error);
        return res.status(500).json({
            success: false,
            message: "Preview failed"
        });
    }
};

// PATCH /update_file/:id  (title / description only)
const updateFile = async (req, res) => {
    try {
        const { title, description } = req.body;

        const file = await File.findOneAndUpdate(
            { _id: req.params.id, owner: req.user.id },
            { $set: { ...(title && { title }), ...(description !== undefined && { description }) } },
            { new: true, runValidators: true }
        );
        if (!file) {
            return res.status(404).json({
                success: false,
                message: "File not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "File updated successfully",
            data: file,
        });
    } catch (error) {
        console.error("[UPDATE_FILE_ERROR]", error);
        return res.status(500).json({ success: false, message: "Update file failed" });
    }
};

// PATCH /move_file/:id  (body: { folderId })
const moveFile = async (req, res) => {
    try {
        const folder = await Folder.findOne({ _id: req.body.folderId, owner: req.user.id });
        if (!folder) {
            return res.status(404).json({
                success: false,
                message: "Destination folder not found"
            });
        }

        const file = await File.findOneAndUpdate(
            { _id: req.params.id, owner: req.user.id },
            { folder: folder._id },
            { new: true }
        );
        if (!file) {
            return res.status(404).json({
                success: false,
                message: "File not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "File moved successfully",
            data: file,
        });
    } catch (error) {
        console.error("[MOVE_FILE_ERROR]", error);
        return res.status(500).json({ success: false, message: "Move file failed" });
    }
};

// DELETE /delete_file/:id
const deleteFile = async (req, res) => {
    try {
        const file = await File.findOne({ _id: req.params.id, owner: req.user.id });
        if (!file) {
            return res.status(404).json({ success: false, message: "File not found" });
        }

        await cloudinary.uploader.destroy(file.cloudinaryPublicId, {
            resource_type: file.cloudinaryResourceType,
            type: "authenticated",
            invalidate: true,
        });
        await file.deleteOne();

        return res.status(200).json({
            success: true,
            message: "File deleted successfully"
        });
    } catch (error) {
        console.error("[DELETE_FILE_ERROR]", error);
        return res.status(500).json({ success: false, message: "Delete file failed" });
    }
};

module.exports = {
    uploadFile,
    getMyFiles,
    getFile,
    downloadFile,
    previewFile,
    updateFile,
    moveFile,
    deleteFile,
};
