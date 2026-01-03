import type { LLMRequest, LLMResponse } from '../types/llm';
import { formatLLMValidationError, parseLLMResponse, logLLMValidationError } from '../utils/llmValidation';
import { debugLogger } from './debugLogger';

const API_ENDPOINT = import.meta.env.VITE_API_ENDPOINT || '/api/turn';
const USE_MOCK_API = import.meta.env.VITE_USE_MOCK_API === 'true';

// Global debug flag - can be toggled in DevTools console: window.STORYLINER_DEBUG = true
declare global {
  interface Window {
    STORYLINER_DEBUG?: boolean;
    STORYLINER_DATA_COLLECTOR?: DataCollector;
  }
}

export interface DataCollectorEntry {
  turnIndex: number;
  timestamp: string;
  playerInput: string;
  llmRequest: LLMRequest;
  llmRawResponse: unknown;
  llmCleanResponse: LLMResponse;
  gameStateAfter: unknown;
}

export class DataCollector {
  private turns: DataCollectorEntry[] = [];
  
  addTurn(entry: DataCollectorEntry) {
    this.turns.push(entry);
    this.saveToStorage();
  }
  
  private saveToStorage() {
    try {
      localStorage.setItem('STORYLINER_DATA_COLLECTION', JSON.stringify(this.turns, null, 2));
    } catch (e) {
      console.warn('[DataCollector] localStorage full:', e);
    }
  }
  
  getTurns(): DataCollectorEntry[] {
    return this.turns;
  }
  
  exportAsJSON(): string {
    return JSON.stringify(this.turns, null, 2);
  }
  
  clear() {
    this.turns = [];
    localStorage.removeItem('STORYLINER_DATA_COLLECTION');
  }
}

export interface LLMAPIResult {
  raw: unknown;
  response: LLMResponse;
}

/**
 * Call the LLM API with exponential backoff retry logic
 * @param request - The LLM request
 * @param maxRetries - Maximum number of retry attempts (default: 3)
 * @param turnIndex - Optional turn index for data collection
 * @param playerInput - Optional player input for data collection
 */
export async function callLLMAPIWithRetry(
  request: LLMRequest, 
  maxRetries: number = 3,
  turnIndex?: number, 
  playerInput?: string
): Promise<LLMAPIResult> {
  const DEBUG = typeof window !== 'undefined' && window.STORYLINER_DEBUG;
  
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      if (DEBUG && attempt > 0) {
        console.log(`[API RETRY] Attempt ${attempt + 1}/${maxRetries}`);
      }
      return await callLLMAPI(request, turnIndex, playerInput);
    } catch (error) {
      const isLastAttempt = attempt === maxRetries - 1;
      
      if (isLastAttempt) {
        // Last attempt failed - throw the error
        throw error;
      }
      
      // Calculate exponential backoff: 1s, 2s, 4s
      const delayMs = Math.pow(2, attempt) * 1000;
      if (DEBUG) {
        console.log(`[API RETRY] Failed, waiting ${delayMs}ms before retry...`);
      }
      
      // Wait before retrying
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  }
  
  // Should never reach here, but satisfy TypeScript
  throw new Error('Unexpected error: exhausted retry attempts');
}

/**
 * Call the LLM API (with mock fallback support)
 */
export async function callLLMAPI(request: LLMRequest, turnIndex?: number, playerInput?: string): Promise<LLMAPIResult> {
  const DEBUG = typeof window !== 'undefined' && window.STORYLINER_DEBUG;
  const collector = typeof window !== 'undefined' ? (window.STORYLINER_DATA_COLLECTOR ||= new DataCollector()) : undefined;

  const requestId = `turn-${Date.now()}`;
  
  // Log the request
  debugLogger.logRequest(
    requestId,
    'main-turn',
    `Turn ${turnIndex || '?'}: ${playerInput || 'No input'}`,
    request
  );

  // Use mock API if enabled in dev mode
  if (USE_MOCK_API) {
    const { callMockLLMAPI } = await import('./mockApiService');
    try {
      if (DEBUG) console.log('[MOCK API] Processing request:', request);
      const raw: unknown = await callMockLLMAPI(request);
      const response = parseLLMResponse(raw);
      if (DEBUG) console.log('[MOCK API] ✅ Response validated:', response);
      
      // Log the response
      debugLogger.logResponse(
        requestId,
        'main-turn',
        'Mock LLM Response',
        { raw, validated: response }
      );
      
      return { raw, response };
    } catch (error) {
      console.error('[MOCK API] ❌ Error:', error);
      if (DEBUG) logLLMValidationError(error);
      
      // Log the error
      debugLogger.logError(
        requestId,
        'main-turn',
        'Mock API Error',
        error
      );
      
      throw error;
    }
  }

  // Use real API with abort controller for timeout handling
  try {
    if (DEBUG) console.log('[API] Calling endpoint:', API_ENDPOINT);
    
    // Create abort controller for timeout (90 seconds - increased from default 30s)
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 90000);
    
    const response = await fetch(API_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const error = new Error(errorData.message || `API error: ${response.status}`);
      
      // Log the error
      debugLogger.logError(
        requestId,
        'main-turn',
        'API HTTP Error',
        error
      );
      
      throw error;
    }

    const raw: unknown = await response.json();
    if (DEBUG) console.log('[API] Raw response received:', raw);

    try {
      const validated = parseLLMResponse(raw);
      if (DEBUG) console.log('[API] ✅ Response validated:', validated);
      
      // Log the response
      debugLogger.logResponse(
        requestId,
        'main-turn',
        'LLM Response',
        { raw, validated }
      );
      
      // Collect data if in debug mode
      if (DEBUG && collector && turnIndex !== undefined && playerInput !== undefined) {
        collector.addTurn({
          turnIndex,
          timestamp: new Date().toISOString(),
          playerInput,
          llmRequest: request,
          llmRawResponse: raw,
          llmCleanResponse: validated,
          gameStateAfter: undefined, // Will be filled later
        });
      }
      
      return { raw, response: validated };
    } catch (validationError) {
      const details = formatLLMValidationError(validationError);
      if (DEBUG) logLLMValidationError(validationError);
      
      // Log the validation error
      debugLogger.logError(
        requestId,
        'main-turn',
        'Response Validation Error',
        validationError
      );
      
      throw new Error(`Réponse IA invalide (schéma): ${details}`);
    }
  } catch (error) {
    console.error('LLM API call failed:', error);
    if (DEBUG) logLLMValidationError(error);
    
    // Log the error if not already logged
    if (!(error instanceof Error && error.message.includes('API error:'))) {
      debugLogger.logError(
        requestId,
        'main-turn',
        'API Call Failed',
        error
      );
    }
    
    throw error;
  }
}
