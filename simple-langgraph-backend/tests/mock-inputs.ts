/**
 * 模擬端點輸入測試資料
 * 
 * 用於測試 simple-langgraph-backend 各端點
 */

// ============================================
// 基礎類型定義
// ============================================

export interface MockStreamInput {
    input: {
        messages: Array<{
            type: 'human';
            content: string;
        }>;
    };
    config?: Record<string, any>;
    streamMode?: string[];
}

export interface MockThreadInput {
    metadata?: Record<string, any>;
}

// ============================================
// 串流端點測試用例
// POST /api/threads/:thread_id/runs/stream
// ============================================

export const streamTestCases = {
    // 登入問題
    loginProblem: {
        input: {
            messages: [{
                type: 'human' as const,
                content: '我登入不了 Jira，一直顯示密碼錯誤'
            }]
        },
        streamMode: ['values', 'messages']
    },

    loginProblemMFA: {
        input: {
            messages: [{
                type: 'human' as const,
                content: '我的 MFA 驗證碼收不到，無法登入'
            }]
        }
    },

    // 權限請求
    permissionRequest: {
        input: {
            messages: [{
                type: 'human' as const,
                content: '我需要 PROJ-001 專案的管理員權限'
            }]
        }
    },

    permissionRequestWithDetails: {
        input: {
            messages: [{
                type: 'human' as const,
                content: '我是 John，需要訪問 DEV 專案的寫入權限來建立新的 Issue'
            }]
        }
    },

    // 專案創建
    projectCreation: {
        input: {
            messages: [{
                type: 'human' as const,
                content: '幫我創建一個新專案，名稱是「行銷活動追蹤」'
            }]
        }
    },

    projectCreationComplete: {
        input: {
            messages: [{
                type: 'human' as const,
                content: '創建專案：專案名稱 Marketing 2025，專案代碼 MKT2025，類型 Software，模板 Scrum，負責人 mary@company.com'
            }]
        }
    },

    // Issue 創建
    issueCreation: {
        input: {
            messages: [{
                type: 'human' as const,
                content: '在 PROJ 專案建立一個 Bug：使用者登入後頁面空白'
            }]
        }
    },

    issueCreationMinimal: {
        input: {
            messages: [{
                type: 'human' as const,
                content: '幫我建一個 Task'
            }]
        }
    },

    // 欄位配置
    fieldConfig: {
        input: {
            messages: [{
                type: 'human' as const,
                content: '如何在 Issue 上添加一個自訂欄位「客戶名稱」？'
            }]
        }
    },

    // UI 導航
    uiNavigation: {
        input: {
            messages: [{
                type: 'human' as const,
                content: '哪裡可以找到看板設定？'
            }]
        }
    },

    // 複雜問題
    complexIssue: {
        input: {
            messages: [{
                type: 'human' as const,
                content: '我們想整合 Jira 和 GitLab，自動同步 commit 到 Issue，要怎麼設定？'
            }]
        }
    },

    // 一般問答
    generalQuestion: {
        input: {
            messages: [{
                type: 'human' as const,
                content: '今天天氣如何？'
            }]
        }
    },

    // 模糊輸入（測試分類邏輯）
    fuzzyInput: {
        input: {
            messages: [{
                type: 'human' as const,
                content: 'hi'
            }]
        }
    },

    // 多輪對話續接
    continuationInput: {
        input: {
            messages: [{
                type: 'human' as const,
                content: '專案代碼是 MYPROJ'
            }]
        }
    },
};

// ============================================
// Thread 端點測試用例
// POST /api/threads
// ============================================

export const threadTestCases = {
    // 基礎創建
    basic: {} as MockThreadInput,

    // 帶 metadata
    withReporter: {
        metadata: {
            reporter: 'user@example.com',
            source: 'web'
        }
    },

    // 帶完整資訊
    withFullMetadata: {
        metadata: {
            reporter: 'admin@company.com',
            source: 'api',
            client_version: '1.0.0',
            timezone: 'Asia/Taipei'
        }
    },
};

// ============================================
// 測試執行函式
// ============================================

const BASE_URL = process.env.API_URL || 'http://localhost:3001';

/**
 * 創建新 Thread
 */
export async function createThread(input: MockThreadInput = {}): Promise<{ thread_id: string }> {
    const response = await fetch(`${BASE_URL}/api/threads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
    });
    return response.json();
}

/**
 * 送出串流請求
 */
export async function sendStreamRequest(
    threadId: string,
    input: MockStreamInput
): Promise<void> {
    const response = await fetch(`${BASE_URL}/api/threads/${threadId}/runs/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
    });

    if (!response.body) {
        console.error('No response body');
        return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    console.log('--- Stream Started ---');

    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value, { stream: true });
            const lines = chunk.split('\n').filter(line => line.startsWith('data: '));

            for (const line of lines) {
                try {
                    const data = JSON.parse(line.slice(6));
                    console.log(`[${data.type}]`, JSON.stringify(data.data, null, 2).substring(0, 200));
                } catch {
                    console.log('Raw:', line);
                }
            }
        }
    } finally {
        reader.releaseLock();
    }

    console.log('--- Stream Ended ---\n');
}

/**
 * 執行完整測試流程
 */
export async function runTestCase(
    name: string,
    input: MockStreamInput
): Promise<void> {
    console.log(`\n${'='.repeat(50)}`);
    console.log(`測試用例: ${name}`);
    console.log(`輸入: ${input.input.messages[0].content}`);
    console.log('='.repeat(50));

    // 1. 創建 Thread
    const { thread_id } = await createThread();
    console.log(`Thread ID: ${thread_id}`);

    // 2. 送出請求
    await sendStreamRequest(thread_id, input);
}

/**
 * 執行所有串流測試
 */
export async function runAllStreamTests(): Promise<void> {
    console.log('🚀 開始執行所有串流測試...\n');

    for (const [name, testCase] of Object.entries(streamTestCases)) {
        try {
            await runTestCase(name, testCase);
        } catch (error) {
            console.error(`❌ 測試 ${name} 失敗:`, error);
        }
    }

    console.log('\n✅ 所有測試完成');
}

// CLI 執行
if (require.main === module) {
    const testName = process.argv[2];

    if (testName && testName in streamTestCases) {
        runTestCase(testName, streamTestCases[testName as keyof typeof streamTestCases]);
    } else if (!testName) {
        runAllStreamTests();
    } else {
        console.log(`可用的測試用例: ${Object.keys(streamTestCases).join(', ')}`);
    }
}
