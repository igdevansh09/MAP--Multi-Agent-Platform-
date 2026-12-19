import api from "../../utils/axios"

export default async function sendMessage(payload) {
    const { data } = await api.post("/agent/chat", payload)
    return data
}