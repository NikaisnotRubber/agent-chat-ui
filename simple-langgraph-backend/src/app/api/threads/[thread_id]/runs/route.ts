/**
 * Thread runs endpoint
 * 
 * POST /api/threads/[thread_id]/runs - Start a new run (non-streaming)
 * POST /api/threads/[thread_id]/runs/stream - Start a streaming run
 */

import { NextRequest, NextResponse } from "next/server";
import { initializeWorkflow, createInitialState } from "@/workflow/graph";
import { HumanMessage } from "@langchain/core/messages";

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
 * POST /api/threads/[thread_id]/runs
 */
export async function POST(request: NextRequest, { params }: Params) {
    try {
        const { thread_id } = await params;
        const body = await request.json();
        const { input } = body;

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

        // Run workflow
        const result = await app.invoke(initialState, {
            configurable: { thread_id },
        });

        return NextResponse.json({
            thread_id,
            run_id: `run-${Date.now()}`,
            status: 'completed',
            values: result,
        });
    } catch (error) {
        console.error('Run error:', error);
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
