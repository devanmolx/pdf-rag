import express from "express";
import cors from "cors"
import uploadRoute from "./routes/UploadRoute.ts"
import chatRoute from "./routes/chatRoute.ts"

const app = express();
app.use(cors());

app.use(express.json());
app.use(express.urlencoded({ extended: true }))

app.use("/upload", uploadRoute);
app.use("/chat", chatRoute)

app.get("/", (req, res) => {
    return res.json({ msg: "Sever is running", status: true });
})

app.listen(4000, () => {
    console.log("Server Started at port 4000")
})