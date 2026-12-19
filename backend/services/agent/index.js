import "dotenv/config";
import express from "express";
import cookieParser from "cookie-parser";
import connectDB from "./config/db.js";
import router from "./routes/agent.router.js"

const port = process.env.PORT;
const app = express();

app.use(express.json());
app.use(cookieParser());
app.use("/",router)

app.get("/", (req, res) => {
  res.send("Hello Agent service root");
});

app.listen(port, () => {
  console.log(`Agent Service started at port ${port}`);
  connectDB();
});
