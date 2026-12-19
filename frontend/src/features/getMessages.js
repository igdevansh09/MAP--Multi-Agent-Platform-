import api from "../../utils/axios";

export default async function getMessages(id) {
    try {
        const { data } = await api.get(`/chat/get-messages/${id}`)
        if (Array.isArray(data)) {
            return data
        }

        if (Array.isArray(data?.messages)) {
            return data.messages
        }

        console.error("Unexpected response when fetching messages:", data)
        return []
    } catch (error) {
        console.error("Failed to fetch messages:", error)
        return []
    }
}