/**
 * Thread-specific endpoints
 * 
 * GET /api/threads/[thread_id] - Get thread details
 * GET /api/threads/[thread_id]/state - Get thread state
 * GET /api/threads/[thread_id]/history - Get thread history
 */

import { NextRequest, NextResponse } from "next/server";
import { getCheckpointer } from "@/workflow/checkpoint";

interface Params {
    params: Promise<{
        thread_id: string;
    }>;
}

/**
 * GET /api/threads/[thread_id]
 */
export async function GET(request: NextRequest, { params }: Params) {
    const { thread_id } = await params;

    return NextResponse.json({
        thread_id,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        metadata: {},
    });
}

export async function OPTIONS() {
    return new NextResponse(null, {
        status: 200,
        headers: {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Api-Key',
        },
    });
}
