import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useConversationStore } from "../stores/conversationStore";
import { useMessageStore } from "../stores/messageStore";
import MessageBubble from "./MessageBubble";

function MessageList() {
  const messageListRef = useRef(null);
  const selectedConversationId = useConversationStore(
    (state) => state.selectedConversationId,
  );
  const messages = useMessageStore((state) => state.messages);
  const setDraftMessage = useMessageStore((state) => state.setDraftMessage);

  const suggestedPrompts = [
    "Help me brainstorm project ideas",
    "Summarize a complex topic",
    "Create a step-by-step plan",
  ];

  useEffect(() => {
    const messageList = messageListRef.current;
    if (messageList) {
      messageList.scrollTop = messageList.scrollHeight;
    }
  }, [selectedConversationId, messages]);

  return (
    <section
      ref={messageListRef}
      aria-label="Conversation messages"
      className="scrollbar-hidden min-h-0 flex-1 overflow-y-auto"
    >
      <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col gap-5 px-3 py-5 sm:gap-8 sm:px-6 sm:py-8 lg:px-8">
        <AnimatePresence mode="wait" initial={false}>
        {!selectedConversationId || messages.length === 0 ? (
          <motion.div
            key="empty-chat"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="flex flex-1 flex-col items-center justify-center text-center"
          >
            <h2 className="text-lg font-medium text-white">
              What would you like to work on?
            </h2>
            <p className="mt-2 text-sm text-[#8e8e8e]">
              Start with a prompt or choose an idea below.
            </p>
            <div className="mt-6 flex max-w-2xl flex-wrap justify-center gap-2">
              {suggestedPrompts.map((prompt) => (
                <motion.button
                  key={prompt}
                  type="button"
                  onClick={() => setDraftMessage(prompt)}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-xs text-[#c7c7c7] backdrop-blur transition hover:border-white/20 hover:bg-white/[0.08] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  {prompt}
                </motion.button>
              ))}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="conversation-messages"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="flex flex-col gap-5 sm:gap-8"
          >
            {messages.map((message, index) => (
              <MessageBubble
                key={message._id || `${message.role}-${index}`}
                role={message.role}
                content={message.content}
                images={message.images}
              />
            ))}
          </motion.div>
        )}
        </AnimatePresence>
      </div>
    </section>
  );
}

export default MessageList;