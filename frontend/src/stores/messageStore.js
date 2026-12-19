import { create } from "zustand";

export const useMessageStore = create((set) => ({
  messages: [],
  draftMessage: "",
  artifacts: [],
  setMessages: (messages) => set({ messages }),
  setDraftMessage: (draftMessage) => set({ draftMessage }),
  addMessage: (message) =>
    set((state) => ({ messages: [...state.messages, message] })),
  setArtifacts: (artifacts) => set({ artifacts }),
}));
