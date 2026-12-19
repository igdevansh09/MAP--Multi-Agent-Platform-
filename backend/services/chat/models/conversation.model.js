import mongoose from "mongoose"

const conversationSchema = new mongoose.Schema({
    title: {
        type: String,
        default: "New Chat",
        trim: true
    },
    userId: {
        type: String,
        required: true
    },
}, { timestamps: true })

const Conversation = mongoose.model("Conversation", conversationSchema, "conversations")
export default Conversation