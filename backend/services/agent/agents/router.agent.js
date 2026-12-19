import { getModel } from "../config/llmModels.js";

const supportedAgents = new Set(["chat", "search", "coding"]);

export const router = async (state) => {
  if (state.agent && state.agent !== "auto") {
    return {
      ...state,
      agent: supportedAgents.has(state.agent) ? state.agent : "chat",
    };
  }

  const llm = getModel("router");
  const prompt = `You are an agent router.

Available agents:

- chat
- search
- coding

Rules:

chat:
General conversation,
explanations,
learning,
questions.

search:
Current events,
latest information,
news,
recent developments,
internet lookup.

coding:
Generate code,
debug code,
build projects,
architecture,
API design.

Return only one word: chat, search, or coding.

User Query:
${state.prompt}
`;
  const response = await llm.invoke(prompt);
  const selectedAgent = response.content.trim().toLowerCase();

  return {
    ...state,
    agent: supportedAgents.has(selectedAgent) ? selectedAgent : "chat",
  };
};
