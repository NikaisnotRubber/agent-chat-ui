/**
 * API Routes - Next.js App Router
 * 
 * Compatible with @langchain/langgraph-sdk useStream hook
 */

import { NextRequest, NextResponse } from "next/server";
import { initializeWorkflow, createInitialState } from "@/workflow/graph";
import { generateThreadId } from "@/workflow/checkpoint";

// Cached workflow app
let workflowApp: Awaited<ReturnType<typeof initializeWorkflow>> | null = null;

async function getWorkflowApp() {
    if (!workflowApp) {
        workflowApp = await initializeWorkflow();
    }
    return workflowApp;
}

/**
 * POST /api/runs/stream
 * 
 * Stream workflow execution - compatible with useStream hook
 */
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { input, config, streamMode = ['values', 'messages'] } = body;

        // Extract thread_id from configurable
        const threadId = config?.configurable?.thread_id || generateThreadId();

        // Create initial state from input
        const inputMessage = input?.messages?.[0];
        const messageContent = typeof inputMessage === 'string'
            ? inputMessage
            : inputMessage?.content || '';

        const initialState = createInitialState(
            { summary: messageContent },
            threadId
        );

        // Get workflow
        const app = await getWorkflowApp();

        // Stream execution
        const encoder = new TextEncoder();
        const stream = new ReadableStream({
            async start(controller) {
                try {
                    // Stream workflow
                    const streamIterator = await app.stream(initialState, {
                        configurable: { thread_id: threadId },
                        streamMode: streamMode,
                    });

                    for await (const chunk of streamIterator) {
                        // Format as SSE event
                        const event = {
                            data: chunk,
                            timestamp: new Date().toISOString(),
                        };

                        controller.enqueue(
                            encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
                        );
                    }

                    // Send done event
                    controller.enqueue(
                        encoder.encode(`data: {"done": true, "thread_id": "${threadId}"}\n\n`)
                    );

                    controller.close();
                } catch (error) {
                    console.error('Stream error:', error);
                    controller.enqueue(
                        encoder.encode(`data: {"error": "${error instanceof Error ? error.message : 'Unknown error'}"}\n\n`)
                    );
                    controller.close();
                }
            },
        });

        return new Response(stream, {
            headers: {
                'Content-Type': 'text/event-stream',
                'Cache-Control': 'no-cache',
                'Connection': 'keep-alive',
                'Access-Control-Allow-Origin': '*',
            },
        });
    } catch (error) {
        console.error('API error:', error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : 'Unknown error' },
            { status: 500 }
        );
    }
}

/**
 * OPTIONS handler for CORS
 */
export async function OPTIONS() {
    return new NextResponse(null, {
        status: 200,
        headers: {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Api-Key',
        },
    });
}
