/**
 * Simple Handler
 * 
 * Unified handler that generates responses using LLM
 * Simplified from JiraCSServer's complex handler routing
 */

import { ChatOpenAI } from "@langchain/openai";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { config } from "../utils/config";
import { WorkflowState } from "../workflow/state";
import { Category, Subcategory } from "../types";

/**
 * Simple response handler using LLM
 */
export class SimpleHandler {
    private llm: ChatOpenAI;

    constructor() {
        this.llm = new ChatOpenAI({
            model: config.openai.model,
            apiKey: config.openai.apiKey,
            configuration: {
                baseURL: config.openai.baseUrl,
            },
            temperature: 0.7,
            streaming: true,
        });
    }

    /**
     * Generate response for user request
     */
    async handle(state: WorkflowState): Promise<{
        current_response: string;
        next_action: string;
    }> {
        const request = state.original_request;
        const context = state.embedding_context_result;

        const systemPrompt = this.buildSystemPrompt(
            context?.category || 'GENERAL',
            context?.subcategory || 'GENERAL'
        );

        const userPrompt = this.buildUserPrompt(
            request?.summary || '',
            request?.description || '',
            context?.extracted_info || {}
        );

        console.log(`🤖 Generating response for ${context?.subcategory}...`);

        const response = await this.llm.invoke([
            new SystemMessage(systemPrompt),
            new HumanMessage(userPrompt),
        ]);

        const responseText = typeof response.content === 'string'
            ? response.content
            : JSON.stringify(response.content);

        console.log(`✅ Response generated (${responseText.length} chars)`);

        return {
            current_response: responseText,
            next_action: 'finalize',
        };
    }

    /**
     * Build system prompt based on category
     */
    private buildSystemPrompt(category: Category, subcategory: Subcategory): string {
        const basePrompt = `你是 Jira 客服助手，專門協助用戶解決 Jira 相關問題。請用繁體中文回覆，保持友善且專業的語氣。`;

        const categoryPrompts: Record<Subcategory, string> = {
            'LOGIN_PROBLEM': `
${basePrompt}

你正在處理**登入問題**。常見解決方案包括：
1. 檢查用戶名是否正確
2. 重置密碼
3. 聯繫管理員解鎖帳號
4. 檢查 MFA 設定

請根據用戶描述提供具體的解決步驟。`,

            'PERMISSION_REQUEST': `
${basePrompt}

你正在處理**權限請求**。需要：
1. 確認用戶身份
2. 確認需要的權限類型
3. 說明權限申請流程
4. 告知預期處理時間`,

            'PROJECT_CREATION': `
${basePrompt}

你正在處理**專案創建請求**。需要收集：
1. 專案名稱
2. 專案代碼 (2-10 個大寫字母)
3. 專案類型 (Software/Business)
4. 專案模板 (Scrum/Kanban/Basic)
5. 專案負責人

確認資訊後，說明會幫用戶創建專案。`,

            'ISSUE_CREATION': `
${basePrompt}

你正在處理 **Issue 創建請求**。需要：
1. 專案代碼
2. Issue 類型 (Bug/Task/Story/Epic)
3. 摘要
4. 描述 (選填)
5. 優先級 (選填)`,

            'FIELD_CONFIG': `
${basePrompt}

你正在處理**欄位配置請求**。需要了解：
1. 欄位名稱
2. 欄位類型 (文字/數字/下拉選單/日期等)
3. 是否必填
4. 顯示在哪個畫面`,

            'UI_NAVIGATION': `
${basePrompt}

用戶需要 **UI 導航協助**。提供清晰的步驟指引，可以包含：
1. 選單路徑
2. 設定位置
3. 快捷操作`,

            'OTHER_SIMPLE': `
${basePrompt}

處理一般性 Jira 問題，提供清晰的指引和解決方案。`,

            'COMPLEX': `
${basePrompt}

用戶遇到**複雜問題**，可能涉及多個系統組件。需要：
1. 詳細了解問題
2. 分析可能的原因
3. 提供診斷步驟
4. 建議解決方案或升級路徑`,

            'GENERAL': `
${basePrompt}

用戶詢問的可能不是 Jira 相關問題。請禮貌地回應，並在可能的情況下提供幫助或指引到正確的資源。`,
        };

        return categoryPrompts[subcategory] || basePrompt;
    }

    /**
     * Build user prompt
     */
    private buildUserPrompt(
        summary: string,
        description: string,
        extractedInfo: Record<string, string>
    ): string {
        const parts: string[] = [];

        if (summary) {
            parts.push(`**用戶請求**: ${summary}`);
        }

        if (description) {
            parts.push(`**詳細描述**: ${description}`);
        }

        if (Object.keys(extractedInfo).length > 0) {
            parts.push(`**已知資訊**:`);
            for (const [key, value] of Object.entries(extractedInfo)) {
                parts.push(`- ${key}: ${value}`);
            }
        }

        parts.push(`\n請根據以上資訊，提供專業且友善的回覆。`);

        return parts.join('\n');
    }
}

// Singleton
let handlerInstance: SimpleHandler | null = null;

export function getSimpleHandler(): SimpleHandler {
    if (!handlerInstance) {
        handlerInstance = new SimpleHandler();
    }
    return handlerInstance;
}
