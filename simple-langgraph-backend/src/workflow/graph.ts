/**
 * Simplified LangGraph Workflow with Command API (LangChain v1.2)
 *
 * Migrated to use Command API for cleaner control flow
 *
 * 3-node workflow:
 * 1. analyzeNode - EmbeddingContextAgent (classification + context + info validation)
 * 2. handlerNode - Generate response
 * 3. finalizeNode - Build final output
 *
 * Plus HITL interrupt for clarification
 */

import { StateGraph, START, END, interrupt, Command } from "@langchain/langgraph";
import { WorkflowState, WorkflowStateType, createInitialState as createState } from "./state";
import { getEmbeddingContextAgent } from "../agents/embedding-context-agent";
import { getSimpleHandler } from "../handlers/simple-handler";
import { generateThreadId, getCheckpointer } from "./checkpoint";
import { AIMessage, HumanMessage } from "@langchain/core/messages";

// ============================================
// Node Implementations with Command API
// ============================================

/**
 * Analyze Node - EmbeddingContextAgent
 * Uses Command API for state update + routing
 */
async function analyzeNode(state: WorkflowStateType): Promise<Command> {
    console.log('📊 [analyzeNode] Starting analysis...');

    const agent = getEmbeddingContextAgent();
    const result = await agent.analyze(state);

    // Build active context
    const activeContext = state.active_context || {
        intent: result.subcategory,
        stage: 'COLLECTING_INFO' as const,
        entity_buffer: result.extracted_info || {},
        started_at: new Date().toISOString(),
        last_updated: new Date().toISOString(),
    };

    // Update entity buffer with extracted info
    activeContext.entity_buffer = {
        ...activeContext.entity_buffer,
        ...(result.extracted_info || {}),
    };
    activeContext.last_updated = new Date().toISOString();

    // Determine next node based on context decision
    let goto: string;

    if (result.context_decision === 'SWITCH') {
        // Topic switch - end workflow
        console.log('🔀 Routing: Topic switch detected → END');
        goto = END;
    } else if (result.requires_clarification && !result.is_info_sufficient) {
        // Needs clarification - go to HITL
        console.log('❓ Routing: Clarification needed → clarification');
        goto = 'clarification';
    } else {
        // Ready to handle
        console.log('➡️ Routing: Ready → handler');
        goto = 'handler';
    }

    // Return Command with state update + routing
    return new Command({
        update: {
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
        },
        goto,
    });
}

/**
 * Clarification Node - HITL interrupt for missing information
 */
function clarificationNode(state: WorkflowStateType): Command {
    const result = state.embedding_context_result;

    if (!result || result.is_info_sufficient) {
        // No clarification needed
        console.log('✓ [clarificationNode] Info sufficient → handler');
        return new Command({ goto: 'handler' });
    }

    console.log('⏸️ [clarificationNode] Requesting clarification...');

    // Build clarification interrupt data
    const interruptData = {
        type: 'clarification',
        missing_fields: result.missing_info || [],
        extracted_info: result.extracted_info || {},
        clarification_message: result.clarification_request || '請提供更多資訊',
    };

    // Trigger HITL interrupt
    interrupt(interruptData);

    // After resume, go to handler
    return new Command({
        update: {
            workflow_phase: 'awaiting_clarification' as const,
        },
        goto: 'handler',
    });
}

/**
 * Handler Node - Generate response using LLM
 */
async function handlerNode(state: WorkflowStateType): Promise<Command> {
    console.log('🤖 [handlerNode] Generating response...');

    const handler = getSimpleHandler();
    const result = await handler.handle(state);

    // Add response to messages
    const aiMessage = new AIMessage({
        content: result.current_response,
        id: `msg-${Date.now()}`,
    });

    return new Command({
        update: {
            current_response: result.current_response,
            next_action: result.next_action,
            messages: [aiMessage],
        },
        goto: 'finalize',
    });
}

/**
 * Finalize Node - Build final structured response
 */
function finalizeNode(state: WorkflowStateType): Command {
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

    return new Command({
        update: {
            final_output: finalOutput,
            next_action: 'end',
            metadata: {
                ...state.metadata,
                completed_at: new Date().toISOString(),
            },
        },
        goto: END,
    });
}

// ============================================
// Graph Builder
// ============================================

/**
 * Build the workflow graph with Command API
 */
function buildGraph() {
    const graph = new StateGraph(WorkflowState)
        // Add nodes with their possible destinations (ends)
        .addNode('analyze', analyzeNode, {
            ends: ['clarification', 'handler', END],
        })
        .addNode('clarification', clarificationNode, {
            ends: ['handler'],
        })
        .addNode('handler', handlerNode, {
            ends: ['finalize'],
        })
        .addNode('finalize', finalizeNode)

        // Entry point
        .addEdge(START, 'analyze');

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
 * @deprecated Use createInitialState from state.ts instead
 */
export function createInitialState(
    request: { summary: string; description?: string; reporter?: string; project_id?: string },
    threadId?: string
): WorkflowStateType {
    const humanMessage = new HumanMessage({
        content: request.summary + (request.description ? `\n${request.description}` : ''),
        id: `msg-${Date.now()}`,
    });

    return {
        ...createState({ summary: request.summary, description: request.description }, threadId),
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
