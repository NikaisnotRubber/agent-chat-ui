/**
 * EmbeddingContextAgent
 * 
 * Unified agent that combines:
 * - Classification (was: classifier-v2.ts)
 * - Context Guard (was: context-guard.ts)
 * - Information Validation (was: information-validator.ts)
 * 
 * Uses embedding-based approach instead of LLM prompts
 */

import {
    EmbeddingContextResult,
    Category,
    Subcategory,
    ActiveContext,
    JiraInput
} from "../types";
import { WorkflowState } from "../workflow/state";
import {
    CATEGORY_DEFINITIONS,
    CategoryDefinition,
    REQUIRED_INFO,
    getCategoryEmbeddingText
} from "../embeddings/knowledge-base";
import {
    cosineSimilarity,
    findBestMatch,
    THRESHOLDS,
    determineContextDecision
} from "../embeddings/similarity";
import { getEmbeddings } from "../embeddings/huggingface-client";
import { generateThreadId } from "../workflow/checkpoint";

/**
 * Cached category embeddings
 */
let categoryEmbeddingsCache: CategoryDefinition[] | null = null;

/**
 * Initialize category embeddings (called once at startup)
 */
async function initializeCategoryEmbeddings(): Promise<CategoryDefinition[]> {
    if (categoryEmbeddingsCache) {
        return categoryEmbeddingsCache;
    }

    console.log('📚 Initializing category embeddings...');
    const embeddings = getEmbeddings();

    // Generate embedding texts for each category
    const texts = CATEGORY_DEFINITIONS.map(getCategoryEmbeddingText);

    // Get embeddings
    const embeddingVectors = await embeddings.embedDocuments(texts);

    // Attach embeddings to definitions
    categoryEmbeddingsCache = CATEGORY_DEFINITIONS.map((def, i) => ({
        ...def,
        embedding: embeddingVectors[i],
    }));

    console.log(`✅ Initialized ${categoryEmbeddingsCache.length} category embeddings`);
    return categoryEmbeddingsCache;
}

/**
 * EmbeddingContextAgent - Main analysis class
 */
export class EmbeddingContextAgent {
    private initialized = false;
    private categoryEmbeddings: CategoryDefinition[] = [];

    /**
     * Ensure embeddings are initialized
     */
    async ensureInitialized(): Promise<void> {
        if (!this.initialized) {
            this.categoryEmbeddings = await initializeCategoryEmbeddings();
            this.initialized = true;
        }
    }

    /**
     * Main analysis method - combines classification, context check, and info validation
     */
    async analyze(state: WorkflowState): Promise<EmbeddingContextResult> {
        await this.ensureInitialized();

        const userInput = this.extractUserInput(state);
        console.log(`🔍 Analyzing: "${userInput.substring(0, 50)}..."`);

        // 1. Get embedding for user input
        const embeddings = getEmbeddings();
        const inputEmbedding = await embeddings.embedQuery(userInput);

        // 2. Classification
        const classification = this.classify(inputEmbedding);
        console.log(`📋 Classification: ${classification.category}/${classification.subcategory} (${classification.confidence.toFixed(2)})`);

        // 3. Context continuity check
        const contextResult = await this.checkContextContinuity(
            inputEmbedding,
            state.active_context
        );
        console.log(`🔄 Context: ${contextResult.decision} (similarity: ${contextResult.similarity.toFixed(2)})`);

        // 4. Information validation
        const infoResult = this.validateInformation(
            state.original_request,
            classification.subcategory,
            state.active_context?.entity_buffer
        );
        console.log(`📝 Info sufficient: ${infoResult.is_sufficient}`);

        // 5. Determine next action
        const nextAction = this.determineNextAction(
            contextResult.decision,
            infoResult.is_sufficient,
            classification.category
        );

        return {
            // Classification
            category: classification.category,
            subcategory: classification.subcategory,
            classification_confidence: classification.confidence,

            // Context
            context_decision: contextResult.decision,
            similarity_score: contextResult.similarity,
            new_thread_id: contextResult.new_thread_id,

            // Information
            is_info_sufficient: infoResult.is_sufficient,
            missing_info: infoResult.missing_info,
            extracted_info: infoResult.extracted_info,
            clarification_request: infoResult.clarification_request,

            // Routing
            next_action: nextAction,
            requires_clarification: !infoResult.is_sufficient,
        };
    }

    /**
     * Extract user input text from state
     */
    private extractUserInput(state: WorkflowState): string {
        const request = state.original_request;
        if (!request) return '';

        const parts: string[] = [];
        if (request.summary) parts.push(request.summary);
        if (request.description) parts.push(request.description);

        return parts.join(' ').trim();
    }

    /**
     * Classify user input using embedding similarity
     */
    private classify(inputEmbedding: number[]): {
        category: Category;
        subcategory: Subcategory;
        confidence: number;
    } {
        const { match, similarity } = findBestMatch(
            inputEmbedding,
            this.categoryEmbeddings,
            THRESHOLDS.LOW_CONFIDENCE
        );

        if (!match) {
            return {
                category: 'GENERAL',
                subcategory: 'GENERAL',
                confidence: 0,
            };
        }

        return {
            category: match.category,
            subcategory: match.subcategory,
            confidence: similarity,
        };
    }

    /**
     * Check context continuity - is this a continuation or topic switch?
     */
    private async checkContextContinuity(
        inputEmbedding: number[],
        activeContext: ActiveContext | undefined
    ): Promise<{
        decision: 'CONTINUE' | 'SWITCH' | 'CANCEL';
        similarity: number;
        new_thread_id?: string;
    }> {
        // No active context = new conversation
        if (!activeContext?.intent) {
            return { decision: 'CONTINUE', similarity: 1.0 };
        }

        // Get embedding for the active intent
        const intentDef = this.categoryEmbeddings.find(
            def => def.subcategory === activeContext.intent
        );

        if (!intentDef?.embedding) {
            return { decision: 'CONTINUE', similarity: 0.5 };
        }

        // Calculate similarity
        const similarity = cosineSimilarity(inputEmbedding, intentDef.embedding);

        // Determine decision based on thresholds
        const preliminaryDecision = determineContextDecision(similarity);

        if (preliminaryDecision === 'SWITCH') {
            return {
                decision: 'SWITCH',
                similarity,
                new_thread_id: generateThreadId(),
            };
        }

        // For UNCERTAIN cases, lean towards CONTINUE (slot-filling priority)
        return {
            decision: 'CONTINUE',
            similarity,
        };
    }

    /**
     * Validate if sufficient information is provided
     */
    private validateInformation(
        request: JiraInput | undefined,
        subcategory: Subcategory,
        existingInfo?: Record<string, string>
    ): {
        is_sufficient: boolean;
        missing_info: string[];
        extracted_info: Record<string, string>;
        clarification_request?: string;
    } {
        const required = REQUIRED_INFO[subcategory] || [];

        // Extract info from request
        const extracted: Record<string, string> = { ...existingInfo };

        if (request) {
            // Common field mappings
            if (request.summary) {
                extracted['summary'] = request.summary;
                // Try to infer other fields from summary
                if (request.summary.toLowerCase().includes('project')) {
                    extracted['project_name'] = request.summary;
                }
            }
            if (request.description) {
                extracted['description'] = request.description;
                extracted['problem_description'] = request.description;
                extracted['error_description'] = request.description;
            }
            if (request.reporter) {
                extracted['username'] = request.reporter;
                extracted['reporter'] = request.reporter;
            }
            if (request.project_id) {
                extracted['project_key'] = request.project_id;
            }
        }

        // Find missing required fields
        const missing = required.filter(field => !extracted[field]);

        // Build clarification request if needed
        let clarification: string | undefined;
        if (missing.length > 0) {
            const fieldNames = missing.map(f => this.formatFieldName(f)).join('、');
            clarification = `請提供以下資訊：${fieldNames}`;
        }

        return {
            is_sufficient: missing.length === 0,
            missing_info: missing,
            extracted_info: extracted,
            clarification_request: clarification,
        };
    }

    /**
     * Format field name for user display
     */
    private formatFieldName(field: string): string {
        const mapping: Record<string, string> = {
            'username': '用戶名稱',
            'error_description': '錯誤描述',
            'project_name': '專案名稱',
            'project_key': '專案代碼 (2-10 個大寫字母)',
            'project_type': '專案類型 (software/business)',
            'lead': '專案負責人',
            'permission_type': '權限類型',
            'field_name': '欄位名稱',
            'field_type': '欄位類型',
            'issue_type': 'Issue 類型',
            'summary': '摘要',
            'problem_description': '問題描述',
        };
        return mapping[field] || field;
    }

    /**
     * Determine next action based on analysis results
     */
    private determineNextAction(
        contextDecision: 'CONTINUE' | 'SWITCH' | 'CANCEL',
        isInfoSufficient: boolean,
        category: Category
    ): string {
        // Topic switch - route to end
        if (contextDecision === 'SWITCH') {
            return 'end';
        }

        // Cancel - route to finalize
        if (contextDecision === 'CANCEL') {
            return 'finalize';
        }

        // Info not sufficient - need clarification
        if (!isInfoSufficient) {
            return 'request_clarification';
        }

        // Route to handler based on category
        switch (category) {
            case 'SIMPLE_JIRA':
                return 'handler';
            case 'COMPLEX_JIRA':
                return 'handler';
            case 'GENERAL':
                return 'handler';
            default:
                return 'handler';
        }
    }
}

// Singleton instance
let agentInstance: EmbeddingContextAgent | null = null;

export function getEmbeddingContextAgent(): EmbeddingContextAgent {
    if (!agentInstance) {
        agentInstance = new EmbeddingContextAgent();
    }
    return agentInstance;
}
