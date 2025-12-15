# Simple LangGraph Backend

基於 JiraCSServer 精簡的 LangGraph 後端，使用嵌入式 (embedding) 方法進行分類和上下文分析。

## 特點

- **EmbeddingContextAgent**: 合併分類、上下文守衛、資訊驗證為一體
- **Qwen3-Embedding-0.6B**: 使用詞向量進行分類和相似度比較
- **精簡工作流**: 4 節點 (analyze → clarification → handler → finalize)
- **相容 agent-chat-ui**: 完全兼容 `@langchain/langgraph-sdk` 的 `useStream` hook

## 快速開始

```bash
# 安裝依賴
pnpm install

# 設定環境變數
cp .env.example .env
# 編輯 .env 填入 OPENAI_API_KEY

# 啟動開發服務器
pnpm dev
```

服務器將在 http://localhost:3001 運行。

## 連接 agent-chat-ui

1. 啟動此後端: `pnpm dev` (port 3001)
2. 啟動 agent-chat-ui: `cd ../agent-chat-ui && pnpm dev` (port 3000)
3. 在 agent-chat-ui 設定:
   - Deployment URL: `http://localhost:3001`
   - Assistant ID: `agent`

## API 端點

| 端點 | 方法 | 說明 |
|------|------|------|
| `/api/info` | GET | 服務器資訊 |
| `/api/threads` | GET/POST | 線程管理 |
| `/api/threads/:id/runs/stream` | POST | SSE 串流執行 |

## 架構

```
src/
├── agents/
│   └── embedding-context-agent.ts  # 統一的嵌入式上下文 Agent
├── embeddings/
│   ├── knowledge-base.ts           # 分類知識庫
│   ├── similarity.ts               # 相似度計算
│   └── huggingface-client.ts       # HuggingFace API
├── handlers/
│   └── simple-handler.ts           # LLM 回應生成
├── workflow/
│   ├── state.ts                    # State Annotation
│   ├── graph.ts                    # LangGraph 工作流
│   └── checkpoint.ts               # 記憶管理
└── app/api/                        # Next.js API Routes
```

## 環境變數

```env
# OpenAI (必需)
OPENAI_API_KEY=your_key
OPENAI_MODEL=gpt-4o-mini

# HuggingFace (選填，沒有會使用 mock embeddings)
HF_TOKEN=your_token

# Checkpoint 模式
CHECKPOINTER_MODE=memory
```
