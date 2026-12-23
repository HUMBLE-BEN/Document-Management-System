// models/Folder.js
const mongoose = require("mongoose");

const FolderSchema = new mongoose.Schema(
    {
        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },
        name: {
            type: String,
            required: true,
            trim: true,
            maxlength: 60
        },
        description: {
            type: String,
            trim: true
        },
        isDefault: {
            type: Boolean,
            default: false
        }, // default folders can't be deleted
    },
    { timestamps: true }
);

// one user cannot have two folders with the same name
FolderSchema.index({ owner: 1, name: 1 }, { unique: true });

module.exports = mongoose.model("Folder", FolderSchema);