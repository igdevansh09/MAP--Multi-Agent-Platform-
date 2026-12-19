import { useEffect } from "react";
import getMessages from "../features/getMessages";
import { useConversationStore } from "../stores/conversationStore";
import { useMessageStore } from "../stores/messageStore";
import ChatInput from "./ChatInput"
import MessageList from "./MessageList"
import Nav from "./Nav"

function ChatArea() {
  const selectedConversationId = useConversationStore(
    (state) => state.selectedConversationId,
  );
  const setMessages = useMessageStore((state) => state.setMessages);
  const setArtifacts = useMessageStore((state) => state.setArtifacts);

  useEffect(() => {
    if (!selectedConversationId) {
      setMessages([]);
      setArtifacts([]);
      return;
    }

    let isCurrentConversation = true;
    setMessages([]);
    setArtifacts([]);

    const loadMessages = async () => {
      const messages = await getMessages(selectedConversationId);
      if (
        isCurrentConversation &&
        useMessageStore.getState().messages.length === 0
      ) {
        setMessages(messages);
        setArtifacts(
          messages.flatMap((message) =>
            Array.isArray(message.artifacts) ? message.artifacts : [],
          ),
        );
      }
    };

    loadMessages();

    return () => {
      isCurrentConversation = false;
    };
  }, [selectedConversationId, setArtifacts, setMessages]);

  return (
    <main className="flex h-full min-w-0 flex-1 flex-col bg-transparent">
      <Nav />
      <div className="flex min-h-0 flex-1 flex-col">
        <MessageList />
        <ChatInput />
      </div>
    </main>
  )
}

export default ChatArea