/**
 * Simplified Workflow State with Zod Schema (LangChain v1.2)
 *
 * Migrated from Annotation.Root to Zod for better type safety
 * and compatibility with LangGraph v1.0+
 */

import * as z from "zod";
import { BaseMessage } from "@langchain/core/messages";
import { MessagesZodMeta } from "@langchain/langgraph";
import { registry } from "@langchain/langgraph/zod";

// Define Zod Schema for the workflow state
export const WorkflowState = z.object({
    // ============================================
    // Core Message State (Compatible with agent-chat-ui)
    // ============================================
    messages: z
        .array(z.custom<BaseMessage>())
        .register(registry, MessagesZodMeta)
        .default([]),

    // ============================================
    // Input
    // ============================================
    original_request: z
        .object({
            project_id: z.string().optional(),
            reporter: z.string().optional(),
            summary: z.string(),
            description: z.string().optional(),
        })
        .optional(),

    // ============================================
    // Classification Results
    // ============================================
    classification: z
        .object({
            category: z.enum(['SIMPLE_JIRA', 'ADVANCED_JIRA', 'GENERAL']),
            subcategory: z.string(),
            confidence: z.number(),
        })
        .optional(),

    // ============================================
    // Active Context
    // ============================================
    active_context: z
        .object({
            intent: z.string(),
            stage: z.enum(['COLLECTING_INFO', 'AWAITING_CONFIRMATION', 'COMPLETED']),
            entity_buffer: z.record(z.string()),
            started_at: z.string(),
            last_updated: z.string(),
        })
        .optional(),

    // ============================================
    // EmbeddingContextAgent Results
    // ============================================
    embedding_context_result: z
        .object({
            classification: z.any(),
            context_decision: z.enum(['CONTINUE', 'SWITCH', 'NEW']),
            active_context: z.any().optional(),
            missing_info: z.array(z.string()).optional(),
            extracted_info: z.record(z.string()).optional(),
            is_info_sufficient: z.boolean(),
            requires_clarification: z.boolean(),
            clarification_request: z.string().optional(),
            next_action: z.string(),
        })
        .optional(),

    // ============================================
    // Response Building
    // ============================================
    current_response: z.string().default(""),

    final_output: z
        .object({
            issue_key: z.string(),
            reporter: z.string(),
            summary: z.string(),
            comment_content: z.string(),
            intent: z.string(),
        })
        .optional(),

    // ============================================
    // Flow Control
    // ============================================
    next_action: z.string().default("analyze"),

    requires_clarification: z.boolean().default(false),

    workflow_phase: z
        .enum(['initial', 'awaiting_clarification', 'continuation'])
        .default('initial'),

    // ============================================
    // Error Handling
    // ============================================
    has_error: z.boolean().default(false),

    error_message: z.string().optional(),

    // ============================================
    // Metadata
    // ============================================
    metadata: z.record(z.any()).default({}),

    thread_id: z.string().optional(),
});

// Type inference from Zod schema
export type WorkflowStateType = z.infer<typeof WorkflowState>;

// Helper function to create initial state
export function createInitialState(
    input: { summary: string; description?: string },
    threadId?: string
): WorkflowStateType {
    return {
        messages: [],
        original_request: {
            summary: input.summary,
            description: input.description,
        },
        current_response: "",
        next_action: "analyze",
        requires_clarification: false,
        workflow_phase: 'initial',
        has_error: false,
        metadata: {},
        thread_id: threadId,
    };
}
