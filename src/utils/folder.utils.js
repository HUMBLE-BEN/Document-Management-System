// src/utils/folder.utils.js
const Folder = require("../models/folder.model");

const DEFAULT_FOLDERS = [
    "Land Documents",
    "Identity Documents",
    "Bank Statements",
    "Other",
];

const NAME_COLLATION = { locale: "en", strength: 2 };

const ensureDefaultFolders = async (userId) => {
    const operations = DEFAULT_FOLDERS.map((name) => ({
        updateOne: {
            filter: { owner: userId, name },
            update: { $setOnInsert: { isDefault: true } },
            upsert: true,
            collation: NAME_COLLATION,
        },
    }));

    try {
        await Folder.bulkWrite(operations, { ordered: false });
    } catch (err) {
        // two requests running at once can collide on the unique index; that's harmless
        const onlyDuplicates =
            err.code === 11000 ||
            err.writeErrors?.every((e) => (e.err?.code ?? e.code) === 11000);
        if (!onlyDuplicates) throw err;
    }
};

module.exports = { ensureDefaultFolders };