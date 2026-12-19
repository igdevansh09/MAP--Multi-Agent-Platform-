import { ChatGroq } from "@langchain/groq";
import { ChatGoogle } from "@langchain/google";
import {ChatOpenRouter} from "@langchain/openrouter"

export const groq = new ChatGroq({
  model: "openai/gpt-oss-120b",
});

export const gemini = new ChatGoogle({
    model: "gemini-3.5-flash-lite"
})

export const deepseek = new ChatOpenRouter({
    model: "deepseek/deepseek-chat",
    temperature: 0,
    maxTokens: 2500
})

export const getModel = (agent) => {
    switch (agent) {
        case "coding":
            return deepseek;
    
        default:
            return groq;
    }
}