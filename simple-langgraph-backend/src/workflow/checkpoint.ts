/**
 * LangGraph Checkpoint Saver
 * 
 * Supports both MemorySaver (development) and PostgresSaver (production)
 */

import { MemorySaver } from "@langchain/langgraph";
import { config } from "../utils/config";

type CheckpointerInstance = MemorySaver; // PostgresSaver can be added later

let checkpointerInstance: CheckpointerInstance | null = null;

/**
 * Initialize and get the checkpointer singleton
 */
export async function getCheckpointer(): Promise<CheckpointerInstance> {
    if (checkpointerInstance) {
        return checkpointerInstance;
    }

    // For now, always use MemorySaver
    // PostgresSaver can be added when needed
    console.log('🧠 Initializing MemorySaver checkpointer');
    checkpointerInstance = new MemorySaver();

    return checkpointerInstance;
}

/**
 * Generate a new thread ID
 */
export function generateThreadId(): string {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    return `CHAT-${timestamp}-${random}`;
}

/**
 * Close checkpointer (cleanup)
 */
export async function closeCheckpointer(): Promise<void> {
    if (checkpointerInstance) {
        console.log('🔒 Closing checkpoint saver');
        checkpointerInstance = null;
    }
}

export default { getCheckpointer, generateThreadId, closeCheckpointer };
