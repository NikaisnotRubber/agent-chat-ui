/**
 * GET /api/info
 * 
 * Server info endpoint - required by @langchain/langgraph-sdk
 */

import { NextResponse } from "next/server";

export async function GET() {
    return NextResponse.json({
        name: "simple-langgraph-backend",
        version: "1.0.0",
        description: "Simplified LangGraph backend with embedding-based context agent",
        graphs: [
            {
                graph_id: "agent",
                description: "Main chat agent workflow",
            },
        ],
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
