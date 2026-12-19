import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useUserStore } from "../stores/userStore";
import { useConversationStore } from "../stores/conversationStore";
import { getConversations } from "../features/getConversations";
import { createConversation } from "../features/createConversation";
import { logOut } from "../features/logOut";

const iconPaths = {
  plus: <path d="M12 5v14m-7-7h14" />,
  logout: (
    <>
      <path d="M10 17l5-5-5-5" />
      <path d="M15 12H3" />
      <path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
    </>
  ),
  collapse: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M9 4v16" />
    </>
  ),
  more: (
    <>
      <circle cx="5" cy="12" r="1" />
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
    </>
  ),
};

function Icon({ name, className = "h-5 w-5" }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.7"
      viewBox="0 0 24 24"
    >
      {iconPaths[name]}
    </svg>
  );
}

function Sidebar() {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isLogoutDialogOpen, setIsLogoutDialogOpen] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [createConversationError, setCreateConversationError] = useState("");
  const [isLoadingConversations, setIsLoadingConversations] = useState(true);
  const [conversationsError, setConversationsError] = useState("");
  const setUserData = useUserStore((state) => state.setUserData);
  const userData = useUserStore((state) => state.userData);
  const widthClass = isCollapsed
    ? "w-[72px]"
    : "w-[72px] md:w-[220px] lg:w-[260px]";
  const conversations = useConversationStore((state) => state.conversations);
  const setConversations = useConversationStore((state) => state.setConversations);
  const addConversation = useConversationStore((state) => state.addConversation);
  const selectedConversationId = useConversationStore(
    (state) => state.selectedConversationId,
  );
  const setSelectedConversationId = useConversationStore(
    (state) => state.setSelectedConversationId,
  );
  const displayName = userData?.name?.trim() || "MAP User";
  const avatar = userData?.avatar || "/default-avatar.svg";

  useEffect(() => {
    let isMounted = true;

    const loadConversations = async () => {
      try {
        const data = await getConversations();
        if (!Array.isArray(data)) {
          throw new Error("Conversation response must be an array");
        }
        if (isMounted) {
          setConversations(data);
          setConversationsError("");
        }
      } catch (error) {
        console.error("Failed to load conversations:", error);
        if (isMounted) {
          setConversationsError("Couldn't load conversations.");
        }
      } finally {
        if (isMounted) {
          setIsLoadingConversations(false);
        }
      }
    };

    loadConversations();
    return () => {
      isMounted = false;
    };
  }, [setConversations]);

  useEffect(() => {
    if (!isLogoutDialogOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !isLoggingOut) {
        setIsLogoutDialogOpen(false);
        setLogoutError("");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isLoggingOut, isLogoutDialogOpen]);

  const handleCreateConversation = async () => {
    setCreateConversationError("");
    try {
      const data = await createConversation();
      if (!data?._id) {
        throw new Error("Conversation creation returned no conversation ID");
      }

      addConversation(data);
      setSelectedConversationId(data._id);
    } catch (error) {
      console.error("Failed to create conversation:", error);
      setCreateConversationError("Couldn't create a conversation.");
    }
  }

  const handleLogout = async () => {
    setIsLoggingOut(true);
    setLogoutError("");
    try {
      await logOut();
    } catch (error) {
      console.error("Failed to log out:", error);
      setLogoutError("Couldn't log out. Please try again.");
      setIsLoggingOut(false);
      return;
    }

    setIsLoggingOut(false);
    setIsLogoutDialogOpen(false);
    setUserData(null);
  };

  return (
    <>
    <motion.aside
      aria-label="Main sidebar"
      layout="size"
      transition={{ layout: { type: "spring", stiffness: 340, damping: 34 } }}
      className={`relative flex h-full shrink-0 flex-col border-r border-white/10 bg-[#0b0b0b]/55 px-3 py-3 text-[#ececec] backdrop-blur-xl ${widthClass}`}
    >
      <div
        className={`mb-5 flex h-10 items-center ${isCollapsed ? "justify-center" : "justify-between pl-2"}`}
      >
        <AnimatePresence initial={false}>
          {!isCollapsed && (
            <motion.span
              key="map-brand"
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -6 }}
              transition={{ duration: 0.16 }}
              className="hidden text-[17px] font-semibold tracking-tight text-white md:inline"
            >
              MAP
            </motion.span>
          )}
        </AnimatePresence>
        <button
          type="button"
          aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => setIsCollapsed((collapsed) => !collapsed)}
          className="hidden rounded-lg p-2 text-[#b4b4b4] transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white md:block"
        >
          <motion.span
            animate={{ rotate: isCollapsed ? 180 : 0 }}
            transition={{ duration: 0.18 }}
            className="block"
          >
            <Icon name="collapse" className="h-[18px] w-[18px]" />
          </motion.span>
        </button>
      </div>

      <div className="flex flex-col gap-1">
        <motion.button
          type="button"
          onClick={handleCreateConversation}
          whileHover={{ x: 2 }}
          whileTap={{ scale: 0.98 }}
          title={isCollapsed ? "New chat" : undefined}
          className={`flex h-10 items-center gap-3 rounded-lg px-2.5 text-sm transition hover:bg-white/[0.07] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${isCollapsed ? "justify-center" : ""}`}
        >
          <Icon name="plus" />
          {!isCollapsed && <span className="hidden md:inline">New chat</span>}
        </motion.button>
        {createConversationError && (
          <p role="alert" className="px-2.5 py-1 text-xs text-red-300">
            {createConversationError}
          </p>
        )}
      </div>

      <AnimatePresence initial={false}>
      {!isCollapsed && (
        <motion.div
          key="conversation-list"
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -8 }}
          transition={{ duration: 0.18 }}
          className="mt-7 hidden min-h-0 flex-1 overflow-y-auto md:block"
        >
          <div className="mb-2 mt-2 px-2.5 text-xs font-medium text-[#b4b4b4]">
            Conversations
          </div>
          {isLoadingConversations ? (
            <p className="px-2.5 py-2 text-sm text-[#8e8e8e]">
              Loading conversations...
            </p>
          ) : conversationsError ? (
            <p role="alert" className="px-2.5 py-2 text-sm text-red-300">
              {conversationsError}
            </p>
          ) : conversations.length === 0 ? (
            <p className="px-2.5 py-2 text-sm text-[#8e8e8e]">
              No conversations yet.
            </p>
          ) : (
            conversations.map((chat, index) => (
              <motion.button
                type="button"
                key={chat._id}
                onClick={() => setSelectedConversationId(chat._id)}
                layout
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, delay: Math.min(index * 0.025, 0.2) }}
                className={`group flex h-9 w-full items-center justify-between gap-2 rounded-lg px-2.5 text-left text-sm transition hover:bg-white/[0.07] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${selectedConversationId === chat._id ? "border border-white/10 bg-white/[0.07] text-white" : "border border-transparent text-[#d4d4d4]"}`}
              >
                <span className="truncate">{chat.title}</span>
                <span className="hidden shrink-0 text-[#9b9b9b] group-hover:block">
                  <Icon name="more" className="h-4 w-4" />
                </span>
              </motion.button>
            ))
          )}
        </motion.div>
      )}
      </AnimatePresence>

      <div className="mt-auto border-t border-white/10 pt-3">
        <div className="flex min-h-12 items-center gap-1">
          <div
            className={`flex min-w-0 flex-1 items-center gap-2 px-1 py-2 ${isCollapsed ? "justify-center" : ""}`}
          >
            <img
              src={avatar}
              alt=""
              onError={(event) => {
                event.currentTarget.onerror = null;
                event.currentTarget.src = "/default-avatar.svg";
              }}
              className={`shrink-0 rounded-full object-cover ${isCollapsed ? "h-7 w-7" : "h-8 w-8"}`}
            />
            {!isCollapsed && (
              <span className="hidden min-w-0 flex-1 md:block">
                <span className="block truncate text-sm font-medium text-white">
                  {displayName}
                </span>
                <span className="block text-xs text-[#8e8e8e]">Free plan</span>
              </span>
            )}
          </div>
          {!isCollapsed && (
            <div className="hidden items-center gap-1 md:flex">
              <button
                type="button"
                onClick={() => {
                  setLogoutError("");
                  setIsLogoutDialogOpen(true);
                }}
                disabled={isLoggingOut}
                aria-label={isLoggingOut ? "Logging out" : "Log out"}
                className="flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg px-2 text-sm text-[#b4b4b4] transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-wait disabled:opacity-60"
              >
                <Icon name="logout" className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </motion.aside>
    <AnimatePresence>
      {isLogoutDialogOpen && (
        <motion.div
          key="logout-dialog-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isLoggingOut) {
              setIsLogoutDialogOpen(false);
              setLogoutError("");
            }
          }}
        >
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="logout-dialog-title"
            aria-describedby="logout-dialog-description"
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#151617] p-5 text-white shadow-[0_24px_80px_rgba(0,0,0,0.55)]"
          >
            <h2 id="logout-dialog-title" className="text-base font-semibold">
              Log out?
            </h2>
            <p
              id="logout-dialog-description"
              className="mt-2 text-sm leading-6 text-[#aaa]"
            >
              Are you sure you want to log out of your account?
            </p>
            {logoutError && (
              <p role="alert" className="mt-3 text-sm text-red-300">
                {logoutError}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                autoFocus
                onClick={() => {
                  setIsLogoutDialogOpen(false);
                  setLogoutError("");
                }}
                disabled={isLoggingOut}
                className="rounded-lg border border-white/10 px-3 py-2 text-sm text-[#ccc] transition hover:bg-white/[0.07] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="rounded-lg bg-white px-3 py-2 text-sm font-medium text-[#171717] transition hover:bg-gray-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-wait disabled:opacity-60"
              >
                {isLoggingOut ? "Logging out..." : "Log out"}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
    </>
  );
}

export default Sidebar;
