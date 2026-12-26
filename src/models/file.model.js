

const mongoose = require("mongoose");

const encryptionSchema = new mongoose.Schema({
    iv: {
        type: String,
        required: true
    },
    authTag: {
        type: String,
        required:
            true
    },
    wrappedKey: {
        type: String,
        required: true
    },
    keyIv: {
        type: String,
        required: true
    },
    keyTag: {
        type: String,
        required:
            true
    },
    keyVersion: {
        type: Number,
        default: 1
    },
},
    { _id: false }
);

const fileSchema = new mongoose.Schema({
    owner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true
    },
    contentHash: {
        type: String,
        required: true,
        select: false
    },
    folder: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Folder",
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
    description: {
        type: String,
        trim: true
    },
    mimeType: {
        type: String,
        required: true
    }, // the REAL type, set by verifyFileType
    size: {
        type: Number,
        required: true
    }, // original size in bytes

    cloudinaryPublicId: {
        type: String,
        required: true,
        unique: true
    },
    cloudinaryResourceType: {
        type: String,
        enum: ["image", "raw"],
        required: true
    },
    cloudinaryFormat: {
        type: String
    }, // no longer used (files are stored as raw)

    // hidden from normal queries; load it with .select("+encryption")
    encryption: {
        type: encryptionSchema,
        required: true,
        select: false
    },
},
    {
        timestamps: true,
        toJSON: {
            transform: (doc, ret) => {
                delete ret.contentHash;
                delete ret.encryption; // never send key material to the client
                return ret;
            },
        },
    }
);

fileSchema.index({ owner: 1, folder: 1, createdAt: -1 });

// the database itself refuses two identical files in the same folder for the same user
fileSchema.index(
    { owner: 1, folder: 1, contentHash: 1 },
    { unique: true, partialFilterExpression: { contentHash: { $type: "string" } } }
);

module.exports = mongoose.model("File", fileSchema);






