/**
 * HuggingFace Embeddings Client
 * 
 * Uses @langchain/community HuggingFaceInferenceEmbeddings for Qwen3-Embedding-0.6B
 */

import { HuggingFaceInferenceEmbeddings } from "@langchain/community/embeddings/hf";
import { config } from "../utils/config";

// Singleton instance
let embeddingsInstance: HuggingFaceInferenceEmbeddings | null = null;

/**
 * Get HuggingFace embeddings instance
 */
export function getEmbeddings(): HuggingFaceInferenceEmbeddings {
    if (!embeddingsInstance) {
        const apiKey = config.huggingface.token || process.env.HUGGINGFACEHUB_API_KEY;

        if (!apiKey) {
            console.warn('⚠️ HuggingFace API key not set. Set HF_TOKEN or HUGGINGFACEHUB_API_KEY environment variable.');
        }

        embeddingsInstance = new HuggingFaceInferenceEmbeddings({
            //apiKey: apiKey,
            model: config.huggingface.embeddingModel, // "Qwen/Qwen3-Embedding-0.6B"
        });

        console.log(`🔗 Initialized HuggingFace embeddings with model: ${config.huggingface.embeddingModel}`);
    }

    return embeddingsInstance;
}

/**
 * Embed a single query text
 */
export async function embedQuery(text: string): Promise<number[]> {
    const embeddings = getEmbeddings();
    return embeddings.embedQuery(text);
}

/**
 * Embed multiple documents
 */
export async function embedDocuments(texts: string[]): Promise<number[][]> {
    const embeddings = getEmbeddings();
    return embeddings.embedDocuments(texts);
}
