/**
 * Configuration utilities
 */

export const config = {
    openai: {
        apiKey: process.env.OPENAI_API_KEY || '',
        baseUrl: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    },
    huggingface: {
        token: process.env.HF_TOKEN || '',
        embeddingModel: process.env.HF_EMBEDDING_MODEL || 'Qwen/Qwen3-Embedding-0.6B',
    },
    checkpointer: {
        mode: (process.env.CHECKPOINTER_MODE || 'memory') as 'memory' | 'postgres',
        databaseUrl: process.env.DATABASE_URL,
    },
    server: {
        port: parseInt(process.env.PORT || '3001', 10),
    },
};

export default config;
