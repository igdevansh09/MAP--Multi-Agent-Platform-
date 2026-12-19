import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { createConversation } from "../features/createConversation";
import sendMessage from "../features/sendMessage";
import { updateConversations } from "../features/updateConversation";
import { useConversationStore } from "../stores/conversationStore";
import { useMessageStore } from "../stores/messageStore";

const agents = [
  { id: "auto", label: "Auto" },
  { id: "chat", label: "Chat" },
  { id: "search", label: "Search" },
  { id: "coding", label: "Coding" },
];

function ChatInput() {
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [selectedAgent, setSelectedAgent] = useState("auto");
  const selectedConversationId = useConversationStore(
    (state) => state.selectedConversationId,
  );
  const addConversation = useConversationStore((state) => state.addConversation);
  const setSelectedConversationId = useConversationStore(
    (state) => state.setSelectedConversationId,
  );
  const updateConversationInStore = useConversationStore(
    (state) => state.updateConversation,
  );
  const addMessage = useMessageStore((state) => state.addMessage);
  const setArtifacts = useMessageStore((state) => state.setArtifacts);
  const message = useMessageStore((state) => state.draftMessage);
  const setMessage = useMessageStore((state) => state.setDraftMessage);
  const trimmedMessage = message.trim();

  const handleSendMessage = async (event) => {
    event.preventDefault();
    if (!trimmedMessage || isSending) {
      return;
    }

    let conversationId = selectedConversationId;
    let operation = "send";
    setIsSending(true);
    setErrorMessage("");

    try {
      if (!conversationId) {
        const conversation = await createConversation();
        if (!conversation?._id) {
          throw new Error("Conversation creation returned no conversation ID");
        }

        addConversation(conversation);
        setSelectedConversationId(conversation._id);
        conversationId = conversation._id;
      }

      const currentConversation = useConversationStore
        .getState()
        .conversations.find((conversation) => conversation._id === conversationId);
      if (currentConversation?.title?.trim().toLowerCase() === "new chat") {
        operation = "title";
        const updatedConversation = await updateConversations({
          id: conversationId,
          title: trimmedMessage,
        });
        if (!updatedConversation?._id) {
          throw new Error("Conversation title update returned no conversation");
        }
        updateConversationInStore(updatedConversation);
      }

      operation = "send";
      const data = await sendMessage({
        prompt: trimmedMessage,
        conversationId,
        agent: selectedAgent,
      });
      const response =
        typeof data === "string" ? data : data?.answer;

      if (typeof response !== "string" || !response.trim()) {
        throw new Error("The agent returned an empty response");
      }

      if (
        useConversationStore.getState().selectedConversationId ===
        conversationId
      ) {
        const requestId = Date.now();
        const responseArtifacts = Array.isArray(data?.artifacts)
          ? data.artifacts
          : [];
        addMessage({
          _id: `${requestId}-user`,
          role: "user",
          content: trimmedMessage,
        });
        addMessage({
          _id: `${requestId}-assistant`,
          role: "assistant",
          content: response,
          images: Array.isArray(data?.images) ? data.images : [],
          artifacts: responseArtifacts,
        });
        setArtifacts(
          useMessageStore
            .getState()
            .messages.flatMap((item) =>
              Array.isArray(item.artifacts) ? item.artifacts : [],
            ),
        );
      }
      setMessage("");
    } catch (error) {
      console.error("Failed to send message:", error);
      setErrorMessage(
        operation === "title"
          ? "Couldn't update the conversation title. Please try again."
          : conversationId
            ? "Couldn't send your message. Please try again."
            : "Couldn't start a conversation. Please try again.",
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  };

  return (
    <div className="w-full border-t border-white/[0.06] bg-[#0b0b0b]/25 px-3 pb-3 pt-3 backdrop-blur-xl sm:px-5 sm:pb-4 sm:pt-4">
      <div className="mx-auto w-full max-w-3xl">
        <AnimatePresence initial={false}>
          {errorMessage && (
            <motion.p
              role="alert"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="mb-2 text-sm text-red-300"
            >
              {errorMessage}
            </motion.p>
          )}
        </AnimatePresence>
        <div
          role="group"
          aria-label="Select an agent"
          className="mb-3 flex flex-wrap items-center gap-2"
        >

          {agents.map((agent) => (
            <motion.button
              key={agent.id}
              type="button"
              aria-pressed={selectedAgent === agent.id}
              disabled={isSending}
              onClick={() => setSelectedAgent(agent.id)}
              whileHover={!isSending ? { y: -1 } : undefined}
              whileTap={!isSending ? { scale: 0.97 } : undefined}
              className={`rounded-full border px-3 py-1.5 text-[11px] font-medium backdrop-blur-xl transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-60 ${
                selectedAgent === agent.id
                  ? "border-white/25 bg-white/[0.12] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_4px_14px_rgba(0,0,0,0.15)]"
                  : "border-white/10 bg-white/[0.035] text-[#a6a6a6] hover:border-white/20 hover:bg-white/[0.07] hover:text-white"
              }`}
            >
              {agent.label}
            </motion.button>
          ))}
        </div>
        <form
          onSubmit={handleSendMessage}
          className="flex items-end gap-3 rounded-3xl border border-white/10 bg-white/[0.055] px-4 py-3 shadow-[0_8px_30px_rgba(0,0,0,0.22)] backdrop-blur-2xl transition focus-within:border-white/20 focus-within:bg-white/[0.07]"
        >
          {selectedConversationId && (
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                aria-label="Attach file (coming soon)"
                title="File attachments are coming soon"
                disabled
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#858585] transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                <svg
                  aria-hidden="true"
                  className="h-[18px] w-[18px]"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="1.7"
                  viewBox="0 0 24 24"
                >
                  <path d="m21.4 11.1-8.5 8.5a5 5 0 0 1-7.1-7.1l9.2-9.2a3.5 3.5 0 0 1 5 5l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5" />
                </svg>
              </button>
              <button
                type="button"
                aria-label="Voice input (coming soon)"
                title="Voice input is coming soon"
                disabled
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#858585] transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                <svg
                  aria-hidden="true"
                  className="h-[18px] w-[18px]"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="1.7"
                  viewBox="0 0 24 24"
                >
                  <rect x="9" y="3" width="6" height="12" rx="3" />
                  <path d="M5 11a7 7 0 0 0 14 0m-7 7v3m-4 0h8" />
                </svg>
              </button>
            </div>
          )}
          <textarea
            aria-label="Message"
            rows={1}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Message MAP..."
            disabled={isSending}
            className="max-h-40 min-h-8 flex-1 resize-none bg-transparent py-1.5 text-sm leading-6 text-white outline-none placeholder:text-[#858585] disabled:cursor-not-allowed"
          />
          <motion.button
            type="submit"
            aria-label={isSending ? "Sending message" : "Send message"}
            disabled={!trimmedMessage || isSending}
            whileHover={trimmedMessage && !isSending ? { scale: 1.06 } : undefined}
            whileTap={trimmedMessage && !isSending ? { scale: 0.94 } : undefined}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#171717] transition hover:bg-gray-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-[#777] disabled:hover:bg-white/10"
          >
            {isSending ? (
              <span
                aria-hidden="true"
                className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
              />
            ) : (
              <svg
                aria-hidden="true"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path d="M12 19V5m-7 7 7-7 7 7" />
              </svg>
            )}
          </motion.button>
        </form>
        <p className="mt-2 text-center text-[11px] text-[#777]">
          Press Enter to send, Shift+Enter for a new line.
        </p>
      </div>
    </div>
  );
}

export default ChatInput;