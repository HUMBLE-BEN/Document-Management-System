const express = require("express");
const { zodValidation } = require("../middlewares/middleware.validators.schemas")
const { authenticateToken } = require("../middlewares/auth.middelware")
const { createFolder, getMyFolders, getFolderFile, updateFolder, deleteFolder, } = require("../controllers/folder.controller")


const router = express.Router();

router.use(authenticateToken); // every folder route requires a logged-in user

router.post("/create_folder", zodValidation("createFolder"), createFolder);
router.get("/get_my_folders", getMyFolders);
router.get("/get_folder_file/:id", zodValidation("idParam", "params"), getFolderFile);
router.put("/update_folder/:id", zodValidation("idParam", "params"), updateFolder);
router.delete("/delete_folder/:id", zodValidation("idParam", "params"), deleteFolder)






module.exports = router