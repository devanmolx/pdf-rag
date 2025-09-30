import express from "express";
import cors from "cors"
import uploadRoute from "./routes/UploadRoute.ts"

const app = express();
app.use(cors());

app.use(express.json());
app.use(express.urlencoded({ extended: true }))

app.use("/upload", uploadRoute);

app.get("/", (req, res) => {
    return res.json({ msg: "Sever is running", status: true });
})

app.listen(4000, () => {
    console.log("Server Started at port 4000")
})