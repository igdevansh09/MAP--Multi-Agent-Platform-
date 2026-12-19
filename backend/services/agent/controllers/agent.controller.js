import axios from "axios"
import graph from "../graph/graph.js";
import { addMessageInRedis } from "../config/memory.js";

export const agent = async (req, res) => {
    const { prompt, conversationId, agent } = req.body ?? {}
    const userId = req.headers["x-user-id"]

    if (!userId) {
        return res.status(401).json({ message: "Unauthorized" })
    }
    if (typeof prompt !== "string" || !prompt.trim() || !conversationId) {
        return res.status(400).json({ message: "A prompt and conversation id are required" })
    }

    try {
        const headers = { "x-user-id": userId }

        const result = await graph.invoke({
            prompt: prompt.trim(), conversationId, userId, agent
        })

        const response = await result?.aiResponse
        if (typeof response !== "string" || !response.trim()) {
            throw new Error("Agent returned an empty response")
        }

        await axios.post(`${process.env.CHAT_SERVICE}/save-message`, {
            conversationId, role: "user", content: prompt.trim()
        }, { headers })
    await addMessageInRedis(conversationId, "user", prompt.trim());

        await axios.post(
          `${process.env.CHAT_SERVICE}/save-message`,
          {
            conversationId,
            role: "assistant",
            content: response,
            images: result?.images,
            artifacts: result?.artifacts
          },
          { headers },
        );

    await addMessageInRedis(conversationId, "assistant", response);
        

        return res.status(200).json({answer: result?.aiResponse, images: result?.images, artifacts: result?.artifacts})
    } catch (error) {
        console.error("Agent request failed:", error)
        return res.status(500).json({ message: "Agent request failed" })
    }
}