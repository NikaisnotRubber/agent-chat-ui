import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";

let embeddingsInstance: GoogleGenerativeAIEmbeddings | null = null;

export function getEmbeddings(): GoogleGenerativeAIEmbeddings {
    if (!embeddingsInstance) {
        const apiKey = process.env.GOOGLE_API_KEY;
        if (!apiKey) {
            throw new Error("GOOGLE_API_KEY is required for embeddings");
        }

        const model = process.env.GOOGLE_EMBEDDING_MODEL || "text-embedding-004";

        embeddingsInstance = new GoogleGenerativeAIEmbeddings({
            apiKey,
            model,
            taskType: "SEMANTIC_SIMILARITY",  // 用于语义相似度
        });

        console.log(`[Gemini Embeddings] Initialized with model: ${model}`);
    }

    return embeddingsInstance;
}

// 用于测试的辅助函数
export async function testEmbedding(text: string): Promise<number[]> {
    const embeddings = getEmbeddings();
    return await embeddings.embedQuery(text);
}
