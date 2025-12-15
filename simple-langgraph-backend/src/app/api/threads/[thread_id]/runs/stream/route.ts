/**
 * Streaming runs endpoint
 * 
 * POST /api/threads/[thread_id]/runs/stream - Start a streaming run
 */

import { NextRequest, NextResponse } from "next/server";
import { initializeWorkflow, createInitialState } from "@/workflow/graph";

interface Params {
    params: Promise<{
        thread_id: string;
    }>;
}

// Cached workflow app
let workflowApp: Awaited<ReturnType<typeof initializeWorkflow>> | null = null;

async function getWorkflowApp() {
    if (!workflowApp) {
        workflowApp = await initializeWorkflow();
    }
    return workflowApp;
}

/**
 * POST /api/threads/[thread_id]/runs/stream
 */
export async function POST(request: NextRequest, { params }: Params) {
    try {
        const { thread_id } = await params;
        const body = await request.json();
        const { input, config, streamMode = ['values', 'messages'] } = body;

        // Extract message from input
        const inputMessage = input?.messages?.[0];
        const messageContent = typeof inputMessage === 'string'
            ? inputMessage
            : inputMessage?.content || '';

        const initialState = createInitialState(
            { summary: messageContent },
            thread_id
        );

        const app = await getWorkflowApp();

        // Stream execution
        const encoder = new TextEncoder();
        const stream = new ReadableStream({
            async start(controller) {
                try {
                    const streamIterator = await app.stream(initialState, {
                        configurable: { thread_id },
                        streamMode: streamMode,
                    });

                    for await (const chunk of streamIterator) {
                        // Format as SSE
                        const event = {
                            type: 'values',
                            data: chunk,
                            timestamp: new Date().toISOString(),
                        };

                        controller.enqueue(
                            encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
                        );

                        // Check for messages in chunk and stream them
                        if (chunk.messages && Array.isArray(chunk.messages)) {
                            for (const msg of chunk.messages) {
                                const msgEvent = {
                                    type: 'messages',
                                    data: msg,
                                    timestamp: new Date().toISOString(),
                                };
                                controller.enqueue(
                                    encoder.encode(`data: ${JSON.stringify(msgEvent)}\n\n`)
                                );
                            }
                        }
                    }

                    // Send completion event
                    controller.enqueue(
                        encoder.encode(`data: {"type": "done", "thread_id": "${thread_id}"}\n\n`)
                    );

                    controller.close();
                } catch (error) {
                    console.error('Stream error:', error);
                    const errorEvent = {
                        type: 'error',
                        error: error instanceof Error ? error.message : 'Unknown error',
                    };
                    controller.enqueue(
                        encoder.encode(`data: ${JSON.stringify(errorEvent)}\n\n`)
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

export async function OPTIONS() {
    return new NextResponse(null, {
        status: 200,
        headers: {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Api-Key',
        },
    });
}
