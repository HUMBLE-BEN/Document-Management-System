// validators/fileFolder.validator.js
const { z } = require("zod");

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ID");

const createFolder = z.object({
    name: z
        .string()
        .trim()
        .min(3, "Name must be at least 3 characters")
        .max(60, "Name must not exceed 60 characters")
        .regex(/[a-zA-Z0-9]/, "Name must contain at least one letter or number"),
    description: z.string().trim().max(300).optional(),
});

const updateFolder = createFolder
    .partial()
    .refine((data) => Object.keys(data).length > 0, "Provide at least one field");

const fileDetails = z.object({
    title: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(500).optional(),
});

const uploadFile = fileDetails.extend({ folder: objectId });

const updateFile = fileDetails
    .partial()
    .refine((data) => Object.keys(data).length > 0, "Provide at least one field");

const fileFolderSchema = {
    idParam: z.object({ id: objectId }),
    createFolder,
    updateFolder,
    uploadFile,
    updateFile,
    moveFile: z.object({ folderId: objectId }),
};

// usage: zodValidation("createFolder")  or  zodValidation("idParam", "params")
const zodValidation = (schemaName, source = "body") => {
    const schema = fileFolderSchema[schemaName];
    if (!schema) {
        throw new Error(`Invalid schema name: ${schemaName}`);
    }

    return (req, res, next) => {
        const result = schema.safeParse(req[source]);

        if (!result.success) {
            const details = result.error.issues.map((issue) => {
                const field = issue.path.join(".");
                return field ? `${field}: ${issue.message}` : issue.message;
            });

            return res.status(400).json({
                success: false,
                error: details,
                message: details[0],
            });
        }

        if (source === "body") {
            req.body = result.data; // cleaned, trimmed data
        }

        return next();
    };
};

module.exports = { zodValidation };