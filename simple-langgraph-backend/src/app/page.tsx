export default function Home() {
    return (
        <main style={{ padding: '2rem', fontFamily: 'system-ui, sans-serif' }}>
            <h1>Simple LangGraph Backend</h1>
            <p>API server running. Connect via agent-chat-ui.</p>

            <h2>Available Endpoints:</h2>
            <ul>
                <li><code>GET /api/info</code> - Server info</li>
                <li><code>GET /api/threads</code> - List threads</li>
                <li><code>POST /api/threads</code> - Create thread</li>
                <li><code>POST /api/threads/:id/runs/stream</code> - Stream workflow</li>
            </ul>

            <h2>Configuration:</h2>
            <pre style={{ background: '#f5f5f5', padding: '1rem', borderRadius: '8px' }}>
                {`# .env
OPENAI_API_KEY=your_openai_api_key
HF_TOKEN=your_huggingface_token  # Optional
`}
            </pre>
        </main>
    );
}
