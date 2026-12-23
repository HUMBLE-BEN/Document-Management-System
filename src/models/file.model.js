// models/File.js
const mongoose = require("mongoose");

const FileSchema = new mongoose.Schema(
    {
        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },
        originalName: {
            type: String,
            required: true,
            trim: true
        },
        title: {
            type: String,
            trim: true
        },


        folder: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Folder",
            required:
                true,
            index: true
        },
        description: {
            type: String,
            trim: true
        },
        mimeType: {
            type: String,
            required: true
        },
        size: {
            type: Number,
            required:
                true
        }, // bytes
        cloudinaryPublicId: {
            type: String,
            required: true,
            unique: true
        },
        cloudinaryResourceType: {
            type: String,
            enum: ["image", "raw", "video"],
            required: true
        },
        cloudinaryFormat: {
            type: String
        }, // e.g. "pdf", "jpg"
    },
    { timestamps: true }
);

module.exports = mongoose.model("File", FileSchema);