/**
 * Simplified Workflow State Annotation
 * 
 * Merged state for EmbeddingContextAgent + Handler + Finalize
 */

import { Annotation } from "@langchain/langgraph";
import { BaseMessage } from "@langchain/core/messages";
import {
    ClassificationResult,
    ActiveContext,
    JiraInput,
    JiraResponse,
    EmbeddingContextResult
} from "../types";

/**
 * WorkflowStateAnnotation - Simplified state with reducers
 */
export const WorkflowStateAnnotation = Annotation.Root({
    // ============================================
    // Core Message State (Compatible with agent-chat-ui)
    // ============================================
    messages: Annotation<BaseMessage[]>({
        reducer: (existing, update) => [...(existing ?? []), ...(update ?? [])],
        default: () => [],
    }),

    // ============================================
    // Input
    // ============================================
    original_request: Annotation<JiraInput>(),

    // ============================================
    // EmbeddingContextAgent Results
    // ============================================
    embedding_context_result: Annotation<EmbeddingContextResult | undefined>({
        reducer: (existing, update) => update ?? existing,
        default: () => undefined,
    }),

    classification: Annotation<ClassificationResult | undefined>({
        reducer: (existing, update) => update ?? existing,
        default: () => undefined,
    }),

    active_context: Annotation<ActiveContext | undefined>({
        reducer: (existing, update) => update ?? existing,
        default: () => undefined,
    }),

    // ============================================
    // Response Building
    // ============================================
    current_response: Annotation<string>({
        reducer: (existing, update) => update ?? existing ?? "",
        default: () => "",
    }),

    final_output: Annotation<JiraResponse | undefined>({
        reducer: (_existing, update) => update,
        default: () => undefined,
    }),

    // ============================================
    // Flow Control
    // ============================================
    next_action: Annotation<string>({
        reducer: (existing, update) => update ?? existing ?? "analyze",
        default: () => "analyze",
    }),

    requires_clarification: Annotation<boolean>({
        reducer: (existing, update) => update ?? existing ?? false,
        default: () => false,
    }),

    // ============================================
    // Error Handling
    // ============================================
    has_error: Annotation<boolean>({
        reducer: (existing, update) => update ?? existing ?? false,
        default: () => false,
    }),

    error_message: Annotation<string | undefined>({
        reducer: (existing, update) => update ?? existing,
        default: () => undefined,
    }),

    // ============================================
    // Metadata
    // ============================================
    metadata: Annotation<Record<string, any>>({
        reducer: (existing, update) => ({ ...existing, ...update }),
        default: () => ({}),
    }),

    thread_id: Annotation<string>(),

    workflow_phase: Annotation<'initial' | 'awaiting_clarification' | 'continuation'>({
        reducer: (existing, update) => update ?? existing ?? 'initial',
        default: () => 'initial',
    }),
});

// Type export for use in nodes
export type WorkflowState = typeof WorkflowStateAnnotation.State;
