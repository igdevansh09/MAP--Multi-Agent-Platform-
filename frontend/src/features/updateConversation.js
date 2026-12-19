import api from "../../utils/axios";

export const updateConversations = async (payload) => {
  const { data } = await api.post("/chat/update-conversation", payload);
  return data;
};
