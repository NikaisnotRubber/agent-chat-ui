/**
 * Embedding Knowledge Base
 *
 * Pre-computed embeddings for classification categories
 * Knowledge extracted from JiraCSServer/src/prompts/templates
 */

import { Subcategory, Category } from "../types";
import { getEmbeddings } from "./gemini-client";

/**
 * Category definition with keywords and examples for embedding
 */
export interface CategoryDefinition {
    category: Category;
    subcategory: Subcategory;
    keywords: string[];
    examples: string[];
    description: string;
    // Pre-computed embedding (populated at runtime)
    embedding?: number[];
}

/**
 * Knowledge base extracted from classifier.template.ts
 */
export const CATEGORY_DEFINITIONS: CategoryDefinition[] = [
    {
        category: 'SIMPLE_JIRA',
        subcategory: 'LOGIN_PROBLEM',
        keywords: ['登入', 'login', '密碼', 'password', '帳號鎖定', 'locked', 'MFA', '多因素認證', '無法登入', 'cannot login', 'authentication'],
        examples: [
            '我無法登入 Jira',
            '帳號被鎖定了',
            'MFA 驗證失敗',
            '密碼忘記了怎麼辦',
            'login failed error message',
        ],
        description: '登入問題：密碼重置、帳號鎖定、MFA 問題、登入失敗診斷',
    },
    {
        category: 'SIMPLE_JIRA',
        subcategory: 'PERMISSION_REQUEST',
        keywords: ['權限', 'permission', 'access', '存取', '開通', 'provisioning', '角色', 'role', '群組', 'group', '用戶管理', 'user management'],
        examples: [
            '請幫我開通專案權限',
            '我需要 Admin 權限',
            '新員工需要加入群組',
            '無法訪問這個專案',
        ],
        description: '權限請求：用戶開通、角色分配、群組管理、專案權限配置',
    },
    {
        category: 'SIMPLE_JIRA',
        subcategory: 'FIELD_CONFIG',
        keywords: ['欄位', 'field', '自訂欄位', 'custom field', '欄位配置', 'field configuration', 'screen', '畫面', 'dropdown', '下拉選單'],
        examples: [
            '幫我創建一個自訂欄位',
            '下拉選單怎麼配置',
            '欄位在畫面上不顯示',
            '如何新增欄位選項',
        ],
        description: '欄位配置：自訂欄位創建、欄位類型選擇、欄位配置修改、欄位顯示設定',
    },
    {
        category: 'SIMPLE_JIRA',
        subcategory: 'PROJECT_CREATION',
        keywords: ['創建專案', 'create project', '新專案', 'new project', 'project setup', '專案設定', 'scrum project', 'kanban project', '專案類型'],
        examples: [
            '幫我創建一個 Scrum 專案',
            '我想新建一個 Kanban Board',
            '如何設定新專案',
            '創建專案需要什麼權限',
        ],
        description: 'Project 創建：新 Project 創建、Project 類型選擇、Project 基本配置、Project 模板選擇',
    },
    {
        category: 'SIMPLE_JIRA',
        subcategory: 'ISSUE_CREATION',
        keywords: ['創建 issue', 'create issue', '新 issue', 'new issue', 'story', 'task', 'bug', 'epic', 'subtask', '批量創建', 'bulk create'],
        examples: [
            '幫我創建一個 Bug',
            '如何新建 Story',
            '批量創建 Task 怎麼做',
            '創建 Epic 的步驟是什麼',
        ],
        description: 'Issue 創建：新 Issue 創建、Issue 類型選擇、Issue 欄位填寫指導、Issue 批量創建',
    },
    {
        category: 'SIMPLE_JIRA',
        subcategory: 'UI_NAVIGATION',
        keywords: ['在哪裡', 'where is', '如何找到', 'how to find', '功能位置', 'menu', 'settings', '配置在哪', '操作步驟', 'how to', '快捷鍵', 'shortcut'],
        examples: [
            '設定在哪裡找',
            '如何打開 Board 配置',
            'JQL 編輯器在哪',
            '快捷鍵有哪些',
        ],
        description: 'UI 導航協助：功能位置查詢、操作步驟指導、介面元素說明、快捷鍵提示',
    },
    {
        category: 'SIMPLE_JIRA',
        subcategory: 'OTHER_SIMPLE',
        keywords: ['通知', 'notification', '整合', 'integration', 'webhook', '備份', 'backup', '匯出', 'export'],
        examples: [
            '如何設定通知',
            '整合 Slack 怎麼做',
            '匯出報表的方法',
        ],
        description: '其他簡單問題：不屬於上述分類的簡單 Jira 問題',
    },
    {
        category: 'COMPLEX_JIRA',
        subcategory: 'COMPLEX',
        keywords: ['board', 'sprint', 'workflow', 'automation', 'ScriptRunner', 'REST API', 'JQL', 'performance', '效能', '多層'],
        examples: [
            'Board 上看不到 Issue',
            'Sprint 無法開始',
            'Workflow 的 post-function 無法執行',
            'JQL 查詢結果不對',
            'API 調用失敗',
        ],
        description: '複雜 Jira 問題：需多跳處理，涉及多層依賴關係檢查',
    },
    {
        category: 'GENERAL',
        subcategory: 'GENERAL',
        keywords: ['PMS', 'DMS', 'TestRail', 'Rational', '公司政策', '培訓', '其他系統'],
        examples: [
            'PMS 系統怎麼用',
            '公司的休假政策',
            'TestRail 的教學資源',
        ],
        description: '通用問題：非 Jira/Confluence 相關系統',
    },
];

/**
 * Required information by subcategory
 * Used for information sufficiency validation
 */
export const REQUIRED_INFO: Record<Subcategory, string[]> = {
    'LOGIN_PROBLEM': ['username', 'error_description'],
    'PERMISSION_REQUEST': ['username', 'permission_type'],
    'FIELD_CONFIG': ['field_name', 'field_type'],
    'PROJECT_CREATION': ['project_name', 'project_key', 'project_type', 'lead'],
    'ISSUE_CREATION': ['project_key', 'issue_type', 'summary'],
    'UI_NAVIGATION': [], // Usually doesn't require additional info
    'OTHER_SIMPLE': [],
    'COMPLEX': ['problem_description'],
    'GENERAL': [],
};

/**
 * Optional information by subcategory
 */
export const OPTIONAL_INFO: Record<Subcategory, string[]> = {
    'LOGIN_PROBLEM': ['browser_type', 'vpn_status', 'error_screenshot'],
    'PERMISSION_REQUEST': ['project_key', 'reason'],
    'FIELD_CONFIG': ['options', 'is_required', 'screen_name'],
    'PROJECT_CREATION': ['description', 'project_template'],
    'ISSUE_CREATION': ['description', 'priority', 'assignee'],
    'UI_NAVIGATION': ['jira_version', 'browser'],
    'OTHER_SIMPLE': [],
    'COMPLEX': ['affected_users', 'when_started'],
    'GENERAL': [],
};

/**
 * Get combined text for embedding a category
 */
export function getCategoryEmbeddingText(def: CategoryDefinition): string {
    return [
        def.description,
        ...def.keywords,
        ...def.examples,
    ].join(' ');
}
