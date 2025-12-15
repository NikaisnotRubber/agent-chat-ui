/**
 * Thread management endpoints
 * 
 * GET /api/threads - List threads
 * POST /api/threads - Create new thread
 */

import { NextRequest, NextResponse } from "next/server";
import { generateThreadId } from "@/workflow/checkpoint";

// In-memory thread storage (for development)
const threads = new Map<string, {
    thread_id: string;
    created_at: string;
    updated_at: string;
    metadata: Record<string, any>;
}>();

/**
 * GET /api/threads
 */
export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams;
    const limit = parseInt(searchParams.get('limit') || '20', 10);

    const threadList = Array.from(threads.values())
        .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
        .slice(0, limit);

    return NextResponse.json(threadList);
}

/**
 * POST /api/threads
 */
export async function POST(request: NextRequest) {
    const body = await request.json().catch(() => ({}));

    const threadId = generateThreadId();
    const now = new Date().toISOString();

    const thread = {
        thread_id: threadId,
        created_at: now,
        updated_at: now,
        metadata: body.metadata || {},
    };

    threads.set(threadId, thread);

    return NextResponse.json(thread, { status: 201 });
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
