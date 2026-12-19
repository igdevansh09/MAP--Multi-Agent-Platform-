import express from "express"
import "dotenv/config"
import proxy from "express-http-proxy"
import cors from "cors"
import cookieParser from "cookie-parser"
import { getCurrentUser } from "./controllers/auth.controller.js"
import { protect } from "./middlewares/auth.middleware.js"
import proxyWithHeaders from "./utils/proxyWithHeaders.js"
import morgan from "morgan"


const port = process.env.PORT
const app = express()

app.use(cors({
    origin: process.env.FRONTEND_URL,
    credentials: true
}))
app.use(cookieParser())
app.use(morgan("dev"))
app.get("/auth/me", protect, getCurrentUser)
app.use("/auth", proxy(process.env.AUTH_SERVICE))
app.use("/chat", protect, proxyWithHeaders(process.env.CHAT_SERVICE))
app.use("/agent", protect, proxyWithHeaders(process.env.AGENT_SERVICE));

app.get("/", (req, res) => {
    res.send("Hello Gateway Root")
})

app.listen(port, () => {
    console.log(`Gateway started at port ${port}`);
    
})