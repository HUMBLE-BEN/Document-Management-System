const mongoose = require("mongoose");
const Folder = require("../models/folder.model");
const File = require("../models/file.model");
const User = require("../models/auth.model");

const MAX_FOLDERS_PER_USER = 50;
const DUPLICATE_MSG = "You already have a folder with that name";
const NAME_COLLATION = { locale: "en", strength: 2 };

const createFolder = async (req, res) => {
    try {
        const { name, description } = req.body;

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
                message: "Please verify your account before creating a folder",
            });
        }

        const existingFolder = await Folder.findOne({ owner: user._id, name }).collation(
            NAME_COLLATION
        );
        if (existingFolder) {
            return res.status(409).json({
                success: false,
                message: DUPLICATE_MSG
            });
        }

        const folderCount = await Folder.countDocuments({ owner: user._id });
        if (folderCount >= MAX_FOLDERS_PER_USER) {
            return res.status(400).json({
                success: false,
                message: `You can only have up to ${MAX_FOLDERS_PER_USER} folders`,
            });
        }

        try {
            const folder = await Folder.create({ owner: user._id, name, description });
            return res.status(201).json({
                success: true,
                message: "Folder created successfully",
                data: folder,
            });
        } catch (err) {
            if (err.code === 11000) {
                return res.status(409).json({
                    success: false,
                    message: DUPLICATE_MSG
                });
            }
            throw err;
        }
    } catch (error) {
        console.error("[CREATE_FOLDER_ERROR]", error);
        return res.status(500).json({ success: false, message: "Create folder failed" });
    }
};

const getMyFolders = async (req, res) => {
    try {
        const ownerId = new mongoose.Types.ObjectId(req.user.id);

        const [folders, counts] = await Promise.all([
            Folder.find({ owner: ownerId }).sort({ name: 1 }).lean(),
            File.aggregate([
                { $match: { owner: ownerId } },
                { $group: { _id: "$folder", count: { $sum: 1 } } },
            ]),
        ]);

        const countMap = Object.fromEntries(
            counts.map((c) => [c._id.toString(), c.count])
        );

        return res.status(200).json({
            success: true,
            folders: folders.map((f) => ({
                ...f,
                fileCount: countMap[f._id.toString()] || 0,
            })),
        });
    } catch (error) {
        console.error("[GET_MY_FOLDERS_ERROR]", error);
        return res.status(500).json({
            success: false,
            message: "Could not fetch folders"
        });
    }
};

const getFolderFile = async (req, res) => {
    try {
        const folder = await Folder.findOne({ _id: req.params.id, owner: req.user.id });
        if (!folder) {
            return res.status(404).json({
                success: false,
                message: "Folder not found"
            });
        }

        const files = await File.find({ folder: folder._id, owner: req.user.id }).sort({
            createdAt: -1,
        });

        return res.status(200).json({
            success: true,
            message: "Folder files fetched successfully",
            folder,
            files,
        });
    } catch (error) {
        console.error("[GET_FOLDER_FILES_ERROR]", error);
        return res.status(500).json({
            success: false,
            message: "Could not fetch folder files"
        });
    }
};

const updateFolder = async (req, res) => {
    try {
        const { name, description } = req.body;

        const folder = await Folder.findOne({ _id: req.params.id, owner: req.user.id });
        if (!folder) {
            return res.status(404).json({
                success: false,
                message: "Folder not found"
            });
        }

        if (name) {
            const duplicate = await Folder.findOne({
                owner: req.user.id,
                name,
                _id: { $ne: folder._id },
            }).collation(NAME_COLLATION);

            if (duplicate) {
                return res.status(409).json({
                    success: false,
                    message: DUPLICATE_MSG
                });
            }
            folder.name = name;
        }

        if (description !== undefined) folder.description = description;

        try {
            await folder.save();
            return res.status(200).json({
                success: true,
                message: "Folder updated successfully",
                data: folder,
            });
        } catch (err) {
            if (err.code === 11000) {
                return res.status(409).json({
                    success: false,
                    message: DUPLICATE_MSG
                });
            }
            throw err;
        }
    } catch (error) {
        console.error("[UPDATE_FOLDER_ERROR]", error);
        return res.status(500).json({
            success: false,
            message: "Update folder failed"
        });
    }
};

const deleteFolder = async (req, res) => {
    try {
        const folder = await Folder.findOne({ _id: req.params.id, owner: req.user.id });
        if (!folder) {
            return res.status(404).json({
                success: false,
                message: "Folder not found"
            });
        }

        if (folder.isDefault) {
            return res.status(403).json({
                success: false,
                message: "Default folders cannot be deleted",
            });
        }

        const fileCount = await File.countDocuments({
            folder: folder._id,
            owner: req.user.id,
        });
        if (fileCount > 0) {
            return res.status(409).json({
                success: false,
                message: "Folder is not empty. Move or delete its files first.",
            });
        }

        await folder.deleteOne();
        return res.status(200).json({
            success: true,
            message: "Folder deleted successfully"
        });
    } catch (error) {
        console.error("[DELETE_FOLDER_ERROR]", error);
        return res.status(500).json({
            success: false,
            message: "Delete folder failed"
        });
    }
};

module.exports = {
    createFolder,
    getMyFolders,
    getFolderFile,
    updateFolder,
    deleteFolder,
};