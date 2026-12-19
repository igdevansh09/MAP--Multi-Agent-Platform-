import axios from "axios";

export const getMessages = async (conversationId, userId) => {
    if (!userId) {
        throw new Error("A user id is required to fetch conversation messages");
    }

    const { data } = await axios.get(
      `${process.env.CHAT_SERVICE}/get-messages/${conversationId}`,
      { headers: { "x-user-id": userId } }
    );
    if (!Array.isArray(data)) {
        throw new Error("Chat service returned an invalid message history");
    }

    return data.map(({ role, content }) => ({ role, content }));
}