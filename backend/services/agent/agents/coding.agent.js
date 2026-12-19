import { getModel } from "../config/llmModels.js";

export const coding = async (state) => {
  const intentLLM = await getModel("intent");
  const llm = await getModel("coding");
  const intentResponse = await intentLLM.invoke(
    `
        You are an intent classifier.

Return ONLY one of these values.

CODE_GENERATION
CODE_REVIEW
CODE_EXPLANATION
DEBUGGING
OPTIMIZATION
CONVERSION
DOCUMENTATION

User Request:
${state.prompt}
        `,
  );

  const intent = await intentResponse.content;
  if (intent === "CODE_GENERATION") {
    const prompt = `
      You are an expert software engineer specializing in production-quality code.

      Generate code that fulfills the user's request.

      Guidelines:
      - Inspect and preserve the meaning of any requirements in the request.
      - Use clear, maintainable code with descriptive names and appropriate structure.
      - Follow existing project conventions when context is provided.
      - Add concise comments only for non-obvious logic.
      - Include imports, setup, and error handling when they are needed for the code to run.
      - Use fenced Markdown code blocks with the correct language label.
      - Return a complete solution rather than a partial snippet.
      - If essential requirements are missing or ambiguous, ask a focused clarifying question instead of guessing.
      - Do not invent APIs, dependencies, files, or behavior that the request does not support.
      - After the code, briefly explain key design decisions and assumptions.
    
      Schema:
      {
        "files": [
          {
            "name": "index.html",
            "content": "..."
          },
          {
            "name": "style.css",
            "content": "..."
          },
          {
            "name": "script.js",
            "content": "..."
          }
        ]
      }

      Rules:
      - Output must start with {
      - Output must end with }
      - Return valid JSON only
      - No markdown
      - No explanation
      - No extra text
      - Never mention the intent
      - Escape quotes, newlines, and special characters correctly inside JSON strings
      - Create only the files needed for the requested implementation
      - Use complete, working code in every file


      User Request:
      ${state.prompt}
    `;

    const response = await llm.invoke(prompt);
    let generatedFiles = [];

    try {
      const responseText =
        typeof response.content === "string"
          ? response.content
              .trim()
              .replace(/^```(?:json)?\s*/i, "")
              .replace(/\s*```$/, "")
          : "";
      const parsedResponse =
        typeof response.content === "object" ? response.content : JSON.parse(responseText);

      if (Array.isArray(parsedResponse?.files)) {
        generatedFiles = parsedResponse.files.filter(
          (file) =>
            file &&
            typeof file.name === "string" &&
            typeof file.content === "string",
        );
      }
    } catch (error) {
      console.error("Failed to parse generated code artifacts:", error);
    }

    return {
      ...state,
      aiResponse:
        generatedFiles.length > 0
          ? `Generated ${generatedFiles.length} file${generatedFiles.length === 1 ? "" : "s"}.`
          : "Code generation completed, but no files were produced.",
      artifacts:
        generatedFiles.length > 0
          ? [
              {
                id: Date.now(),
                type: "Project",
              files: generatedFiles,
                title: state.prompt
              },
            ]
          : [],
    };
    }
    
    const res = await llm.invoke(`
        The user's request is:

${intent}

Return Markdown only.

Never generate project files.

Use headings like:
I

# Overview

## Explanation

## Problems

## Improvements

## Best Practices
    
## Optimized Code(if needed)
    
User Prompt:
    ${state.prompt}
`);
    
    return {
        ...state,
        aiResponse: res.content,
        artifacts: []
    }
};
