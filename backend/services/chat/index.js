import express from "express";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";
import connectDB from "./config/db.js";
import chatRouter from "./routes/chat.route.js";
dotenv.config();

const port = process.env.PORT;
const app = express();

app.use(express.json());
app.use(cookieParser());
app.use("/", chatRouter);

app.get("/", (req, res) => {
  res.send("Hello Chat service root");
});

app.listen(port, () => {
  console.log(`Chat Service started at port ${port}`);
  connectDB();
});
