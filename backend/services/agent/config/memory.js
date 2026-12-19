import redis from "../../../shared/redis/redis.js"
import { getMessages } from "../utils/getMessages.js"

export async function getMemory(conversationId, userId) {
    const key = `messages-${conversationId}`
    const cached = await redis.get(key)
    if (cached) {
        let messages
        try {
            messages = JSON.parse(cached)
        } catch (error) {
            console.warn(`Invalid cached message history for ${conversationId}:`, error)
        }

        if (Array.isArray(messages)) {
            return messages
        }

        console.warn(`Discarding invalid cached message history for ${conversationId}`)
        await redis.del(key)
    }

    const messages = await getMessages(conversationId, userId);
    await redis.set(key, JSON.stringify(messages), "EX", 24*60*60)
    return messages
}


export async function addMessageInRedis(conversationId, role, content) {
    const key = `messages-${conversationId}`;
    const rawMessages = await redis.get(key);
    const messages = rawMessages ? JSON.parse(rawMessages) : []
    messages.push({
        role,content
    })

    if (messages.length > 20) {
        messages.shift()
    }

    await redis.set(key,JSON.stringify(messages))
}