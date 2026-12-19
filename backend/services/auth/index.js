import express from "express";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";
import connectDB from "./config/db.js";
import userRouter from "./routes/user.route.js";
dotenv.config();

const port = process.env.PORT;
const app = express();

app.use(express.json());
app.use(cookieParser());
app.use("/", userRouter);

app.get("/", (req, res) => {
    res.send("Hello Auth service root")
})

app.listen(port, () => {
    console.log(`Auth Service started at port ${port}`);
    connectDB()
});

