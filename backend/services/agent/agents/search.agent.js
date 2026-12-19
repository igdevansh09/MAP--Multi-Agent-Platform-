import searchTool from "../config/tavily.js";

export const search = async (state) => {
    const results = await searchTool.invoke({
        query: state.prompt
    });

    if (typeof results?.error === "string") {
        throw new Error(`Tavily search failed: ${results.error}`);
    }

    if (!Array.isArray(results?.results) || results.results.length === 0) {
        throw new Error("Tavily search returned no usable results");
    }

    return {
        ...state,
        searchResults: results,
        images: Array.isArray(results.images) ? results.images : []
    };
};
