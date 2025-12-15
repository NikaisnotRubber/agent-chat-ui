#!/bin/bash

# 簡單的 curl 測試腳本
# 用於測試後端端點

BASE_URL="${API_URL:-http://localhost:3001}"

echo "📍 Base URL: $BASE_URL"

# ============================================
# 1. 測試 /api/info
# ============================================
echo -e "\n🔍 測試 GET /api/info"
curl -s "${BASE_URL}/api/info" | jq .

# ============================================
# 2. 創建 Thread
# ============================================
echo -e "\n📝 測試 POST /api/threads"
THREAD_RESPONSE=$(curl -s -X POST "${BASE_URL}/api/threads" \
    -H "Content-Type: application/json" \
    -d '{"metadata": {"reporter": "test@example.com"}}')

THREAD_ID=$(echo $THREAD_RESPONSE | jq -r '.thread_id')
echo "Thread ID: $THREAD_ID"
echo $THREAD_RESPONSE | jq .

# ============================================
# 3. 串流測試 - 專案創建
# ============================================
echo -e "\n🚀 測試 POST /api/threads/${THREAD_ID}/runs/stream"
echo "輸入：幫我創建一個測試專案"

curl -N -X POST "${BASE_URL}/api/threads/${THREAD_ID}/runs/stream" \
    -H "Content-Type: application/json" \
    -d '{
        "input": {
            "messages": [{
                "type": "human",
                "content": "幫我創建一個測試專案"
            }]
        },
        "streamMode": ["values", "messages"]
    }'

echo -e "\n\n✅ 測試完成"
