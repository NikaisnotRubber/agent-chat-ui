/**
 * Simplified LangGraph Workflow
 * 
 * 3-node workflow:
 * 1. analyzeNode - EmbeddingContextAgent (classification + context + info validation)
 * 2. handlerNode - Generate response
 * 3. finalizeNode - Build final output
 * 
 * Plus HITL interrupt for clarification
 */

import { StateGraph, START, END, interrupt } from "@langchain/langgraph";
import { WorkflowStateAnnotation, WorkflowState } from "./state";
import { getEmbeddingContextAgent } from "../agents/embedding-context-agent";
import { getSimpleHandler } from "../handlers/simple-handler";
import { generateThreadId, getCheckpointer } from "./checkpoint";
import { AIMessage, HumanMessage } from "@langchain/core/messages";

// ============================================
// Node Implementations
// ============================================

/**
 * Analyze Node - EmbeddingContextAgent
 */
async function analyzeNode(
    state: WorkflowState
): Promise<Partial<WorkflowState>> {
    console.log('📊 [analyzeNode] Starting analysis...');

    const agent = getEmbeddingContextAgent();
    const result = await agent.analyze(state);

    // Build active context
    const activeContext = state.active_context || {
        intent: result.subcategory,
        stage: 'COLLECTING_INFO',
        entity_buffer: result.extracted_info,
        started_at: new Date().toISOString(),
        last_updated: new Date().toISOString(),
    };

    // Update entity buffer with extracted info
    activeContext.entity_buffer = {
        ...activeContext.entity_buffer,
        ...result.extracted_info,
    };
    activeContext.last_updated = new Date().toISOString();

    return {
        embedding_context_result: result,
        classification: {
            category: result.category,
            subcategory: result.subcategory,
            confidence: result.classification_confidence,
        },
        active_context: activeContext,
        next_action: result.next_action,
        requires_clarification: result.requires_clarification,
        metadata: {
            ...state.metadata,
            context_decision: result.context_decision,
            similarity_score: result.similarity_score,
            new_thread_id: result.new_thread_id,
        },
    };
}

/**
 * Clarification Node - HITL interrupt for missing information
 */
function clarificationNode(state: WorkflowState): Partial<WorkflowState> {
    const result = state.embedding_context_result;

    if (!result || result.is_info_sufficient) {
        // No clarification needed
        return { next_action: 'handler' };
    }

    console.log('⏸️ [clarificationNode] Requesting clarification...');

    // Build clarification interrupt data
    const interruptData = {
        type: 'clarification',
        missing_fields: result.missing_info,
        extracted_info: result.extracted_info,
        clarification_message: result.clarification_request || '請提供更多資訊',
    };

    // Trigger HITL interrupt
    interrupt(interruptData);

    // This won't be reached until resume, but TypeScript needs a return
    return {
        workflow_phase: 'awaiting_clarification',
    };
}

/**
 * Handler Node - Generate response using LLM
 */
async function handlerNode(
    state: WorkflowState
): Promise<Partial<WorkflowState>> {
    console.log('🤖 [handlerNode] Generating response...');

    const handler = getSimpleHandler();
    const result = await handler.handle(state);

    // Add response to messages
    const aiMessage = new AIMessage({
        content: result.current_response,
        id: `msg-${Date.now()}`,
    });

    return {
        current_response: result.current_response,
        next_action: result.next_action,
        messages: [aiMessage],
    };
}

/**
 * Finalize Node - Build final structured response
 */
function finalizeNode(state: WorkflowState): Partial<WorkflowState> {
    console.log('✅ [finalizeNode] Building final response...');

    const request = state.original_request;
    const context = state.embedding_context_result;

    const finalOutput = {
        issue_key: request?.project_id || 'N/A',
        reporter: request?.reporter || 'unknown',
        summary: request?.summary || '',
        comment_content: state.current_response,
        intent: context?.subcategory || 'GENERAL',
    };

    return {
        final_output: finalOutput,
        next_action: 'end',
        metadata: {
            ...state.metadata,
            completed_at: new Date().toISOString(),
        },
    };
}

// ============================================
// Routing Functions
// ============================================

function routeAfterAnalyze(state: WorkflowState): string {
    const result = state.embedding_context_result;

    // Topic switch - end workflow (orchestrator handles new thread)
    if (result?.context_decision === 'SWITCH') {
        console.log('🔀 Routing: Topic switch detected → end');
        return 'end';
    }

    // Needs clarification - go to HITL
    if (result?.requires_clarification && !result?.is_info_sufficient) {
        console.log('❓ Routing: Clarification needed → clarification');
        return 'clarification';
    }

    // Ready to handle
    console.log('➡️ Routing: Ready → handler');
    return 'handler';
}

function routeAfterClarification(state: WorkflowState): string {
    // After clarification resume, go to handler
    return 'handler';
}

// ============================================
// Graph Builder
// ============================================

/**
 * Build the workflow graph
 */
function buildGraph() {
    const graph = new StateGraph(WorkflowStateAnnotation)
        // Add nodes
        .addNode('analyze', analyzeNode)
        .addNode('clarification', clarificationNode)
        .addNode('handler', handlerNode)
        .addNode('finalize', finalizeNode)

        // Entry point
        .addEdge(START, 'analyze')

        // Conditional edges after analyze
        .addConditionalEdges('analyze', routeAfterAnalyze, {
            'clarification': 'clarification',
            'handler': 'handler',
            'end': END,
        })

        // After clarification (resume), go to handler
        .addConditionalEdges('clarification', routeAfterClarification, {
            'handler': 'handler',
        })

        // Handler → Finalize
        .addEdge('handler', 'finalize')

        // Finalize → End
        .addEdge('finalize', END);

    return graph;
}

/**
 * Initialize workflow with checkpointer
 */
export async function initializeWorkflow() {
    const checkpointer = await getCheckpointer();
    const graph = buildGraph();
    const app = graph.compile({ checkpointer });

    console.log('🎯 Workflow initialized successfully');
    return app;
}

/**
 * Create initial state from request
 */
export function createInitialState(
    request: { summary: string; description?: string; reporter?: string; project_id?: string },
    threadId?: string
): Partial<WorkflowState> {
    const humanMessage = new HumanMessage({
        content: request.summary + (request.description ? `\n${request.description}` : ''),
        id: `msg-${Date.now()}`,
    });

    return {
        original_request: {
            summary: request.summary,
            description: request.description,
            reporter: request.reporter,
            project_id: request.project_id,
        },
        messages: [humanMessage],
        thread_id: threadId || generateThreadId(),
        workflow_phase: 'initial',
        metadata: {
            started_at: new Date().toISOString(),
        },
    };
}

export { buildGraph };
