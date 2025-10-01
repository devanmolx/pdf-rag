import { Router } from "express";
import multer from "multer"
import { queue } from "../utils/QueueProvider.ts";
import path from "path";

const router: Router = Router();

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, "uploads/")
    },
    filename: function (req, file, cb) {
        const uniquePrefix = Date.now();
        const safeName = file.originalname.replace(/\s+/g, "_");
        cb(null, `${uniquePrefix}-${safeName}`);
    }
});
const upload = multer({ storage });

router.post("/file", upload.single("file"), async (req, res) => {

    if (!req.file) {
        return res.status(400).json({ msg: "No file uploaded", status: false });
    }

    const absolutePath = path.resolve(req.file.path);

    await queue.add("file-ready", JSON.stringify({ path: absolutePath }));
    return res.json({ msg: "Uploaded", status: true });
})

export default router;