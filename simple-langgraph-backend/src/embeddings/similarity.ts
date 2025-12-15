/**
 * Similarity Calculation Utilities
 */

/**
 * Calculate cosine similarity between two vectors
 */
export function cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) {
        throw new Error(`Vector length mismatch: ${a.length} vs ${b.length}`);
    }

    let dotProduct = 0;
    let magnitudeA = 0;
    let magnitudeB = 0;

    for (let i = 0; i < a.length; i++) {
        dotProduct += a[i] * b[i];
        magnitudeA += a[i] * a[i];
        magnitudeB += b[i] * b[i];
    }

    magnitudeA = Math.sqrt(magnitudeA);
    magnitudeB = Math.sqrt(magnitudeB);

    if (magnitudeA === 0 || magnitudeB === 0) {
        return 0;
    }

    return dotProduct / (magnitudeA * magnitudeB);
}

/**
 * Find the best matching category from a list
 */
export function findBestMatch<T extends { embedding?: number[] }>(
    queryEmbedding: number[],
    candidates: T[],
    minThreshold = 0.3
): { match: T | null; similarity: number } {
    let bestMatch: T | null = null;
    let bestSimilarity = 0;

    for (const candidate of candidates) {
        if (!candidate.embedding) continue;

        const similarity = cosineSimilarity(queryEmbedding, candidate.embedding);
        if (similarity > bestSimilarity && similarity >= minThreshold) {
            bestSimilarity = similarity;
            bestMatch = candidate;
        }
    }

    return { match: bestMatch, similarity: bestSimilarity };
}

/**
 * Classification thresholds
 * Based on context-guard.template.ts
 */
export const THRESHOLDS = {
    // Classification confidence
    HIGH_CONFIDENCE: 0.8,
    MEDIUM_CONFIDENCE: 0.5,
    LOW_CONFIDENCE: 0.3,

    // Context continuity
    CONTINUE_THRESHOLD: 0.7,  // >= 0.7: Strong CONTINUE
    SWITCH_THRESHOLD: 0.4,   // < 0.4: Strong SWITCH
    // 0.4-0.7: Needs further analysis
};

/**
 * Determine context decision based on similarity
 */
export function determineContextDecision(
    similarity: number
): 'CONTINUE' | 'SWITCH' | 'UNCERTAIN' {
    if (similarity >= THRESHOLDS.CONTINUE_THRESHOLD) {
        return 'CONTINUE';
    }
    if (similarity < THRESHOLDS.SWITCH_THRESHOLD) {
        return 'SWITCH';
    }
    return 'UNCERTAIN';
}
