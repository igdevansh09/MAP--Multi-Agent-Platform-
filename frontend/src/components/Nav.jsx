import { AnimatePresence, motion } from "motion/react";
import { useConversationStore } from "../stores/conversationStore";
import { useMessageStore } from "../stores/messageStore";

function Nav() {
  const conversations = useConversationStore((state) => state.conversations);
  const selectedConversationId = useConversationStore(
    (state) => state.selectedConversationId,
  );
  const selectedConversation = conversations.find(
    (conversation) => conversation._id === selectedConversationId,
  );
  const messageCount = useMessageStore((state) => state.messages.length);

  if (!selectedConversationId || !selectedConversation) {
    return null;
  }

  return (
    <motion.header
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="flex h-[68px] shrink-0 items-center border-b border-white/10 bg-white/[0.025] px-6 backdrop-blur-xl"
    >
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-[#b4b4b4]">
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
            <path d="M7 18.5 3.5 20l1.2-3.6A8.5 8.5 0 1 1 7 18.5Z" />
          </svg>
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-[#858585]">
            Conversation
          </p>
          <AnimatePresence mode="wait" initial={false}>
            <motion.h1
              key={selectedConversationId}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.14 }}
              className="truncate text-sm font-medium text-white"
            >
              {selectedConversation.title}
            </motion.h1>
          </AnimatePresence>
        </div>
      </div>
      <div
        aria-live="polite"
        className="ml-auto flex shrink-0 items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5"
      >
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 rounded-full bg-gray-400"
        />
        <motion.span
          key={messageCount}
          initial={{ opacity: 0.5, y: 3 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16 }}
          className="text-xs font-medium tabular-nums text-white"
        >
          {messageCount}
        </motion.span>
        <span className="text-xs text-[#9b9b9b]">
          {messageCount === 1 ? "message" : "messages"}
        </span>
      </div>
    </motion.header>
  );
}

export default Nav;