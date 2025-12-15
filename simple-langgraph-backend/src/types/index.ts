/**
 * Core Types for Simplified LangGraph Backend
 */

import { BaseMessage } from "@langchain/core/messages";

// ============================================
// Classification Types
// ============================================

export type Category = 'SIMPLE_JIRA' | 'COMPLEX_JIRA' | 'GENERAL';

export type Subcategory =
    | 'LOGIN_PROBLEM'
    | 'PERMISSION_REQUEST'
    | 'FIELD_CONFIG'
    | 'PROJECT_CREATION'
    | 'ISSUE_CREATION'
    | 'UI_NAVIGATION'
    | 'OTHER_SIMPLE'
    | 'COMPLEX'
    | 'GENERAL';

export interface ClassificationResult {
    category: Category;
    subcategory: Subcategory;
    confidence: number;
    reasoning?: string;
}

// ============================================
// Context Types
// ============================================

export type ContextDecision = 'CONTINUE' | 'SWITCH' | 'CANCEL';

export interface ActiveContext {
    intent: Subcategory;
    stage: 'COLLECTING_INFO' | 'AWAITING_CONFIRMATION' | 'COMPLETED';
    entity_buffer: Record<string, string>;
    started_at: string;
    last_updated: string;
}

export interface ContextAnalysisResult {
    decision: ContextDecision;
    similarity_score: number;
    new_thread_id?: string;
    detected_new_intent?: Subcategory;
}

// ============================================
// Information Validation Types
// ============================================

export interface InformationValidationResult {
    is_sufficient: boolean;
    extracted_info: Record<string, string>;
    missing_info: string[];
    clarification_request?: string;
}

// ============================================
// Unified EmbeddingContext Result
// ============================================

export interface EmbeddingContextResult {
    // Classification
    category: Category;
    subcategory: Subcategory;
    classification_confidence: number;

    // Context Continuity
    context_decision: ContextDecision;
    similarity_score: number;
    new_thread_id?: string;

    // Information Validation
    is_info_sufficient: boolean;
    missing_info: string[];
    extracted_info: Record<string, string>;
    clarification_request?: string;

    // Routing
    next_action: string;
    requires_clarification: boolean;
}

// ============================================
// Workflow Types
// ============================================

export interface JiraInput {
    summary: string;
    description?: string;
    reporter?: string;
    project_id?: string;
}

export interface JiraResponse {
    issue_key?: string;
    reporter: string;
    summary: string;
    comment_content: string;
    intent: string;
}

// ============================================
// Session Types
// ============================================

export interface SessionData {
    id: string;
    reporter: string;
    created_at: string;
    last_activity: string;
    message_count: number;
}

// ============================================
// HITL Types (Compatible with agent-chat-ui)
// ============================================

export interface HITLClarificationRequest {
    type: 'clarification';
    missing_fields: string[];
    extracted_info: Record<string, string>;
    clarification_message: string;
}

export interface HITLClarificationResponse {
    type: 'clarification_response';
    provided_info: Record<string, string>;
}

// ============================================
// API Types
// ============================================

export interface ChatRequest {
    message: string;
    thread_id?: string;
    reporter?: string;
    stream?: boolean;
}

export interface ChatResponse {
    thread_id: string;
    messages: BaseMessage[];
    interrupt?: HITLClarificationRequest;
}
