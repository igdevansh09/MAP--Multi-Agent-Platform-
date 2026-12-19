import { create } from "zustand";

export const useConversationStore = create((set) => ({
  conversations: [],
  selectedConversationId: null,
  setConversations: (conversations) => set({ conversations }),
  setSelectedConversationId: (selectedConversationId) =>
    set({ selectedConversationId }),
  addConversation: (conversation) =>
    set((state) => ({
      conversations: [conversation, ...state.conversations],
    })),
  updateConversation: (updatedConversation) =>
    set((state) => ({
      conversations: state.conversations.map((conversation) =>
        conversation._id === updatedConversation._id
          ? updatedConversation
          : conversation,
      ),
    })),
}));
