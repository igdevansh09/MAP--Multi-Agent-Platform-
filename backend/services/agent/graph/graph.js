import { StateGraph } from "@langchain/langgraph";
import { agentState } from "./state.js";
import { router } from "../agents/router.agent.js";
import { coding } from "../agents/coding.agent.js";
import { search } from "../agents/search.agent.js";
import { chat } from "../agents/chat.agent.js";

const graph = new StateGraph(agentState)
  .addNode("router", router)
  .addNode("coding", coding)
  .addNode("search", search)
  .addNode("chat", chat)
  .addEdge("__start__", "router")
  .addConditionalEdges("router", (state) => {
    return ["chat", "search", "coding"].includes(state.agent)
      ? state.agent
      : "chat";
  }, {
    chat: "chat",
    search: "search",
    coding: "coding",
  })
  .addEdge("search", "chat")
  .addEdge("chat", "__end__")
  .addEdge("coding", "__end__")
  .compile();

export default graph;