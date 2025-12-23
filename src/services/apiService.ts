import type { LLMRequest, LLMResponse } from '../types/llm';
import { formatLLMValidationError, parseLLMResponse, logLLMValidationError } from '../utils/llmValidation';

const API_ENDPOINT = import.meta.env.VITE_API_ENDPOINT || '/api/turn';
const USE_MOCK_API = import.meta.env.VITE_USE_MOCK_API === 'true';

// Global debug flag - can be toggled in DevTools console: window.STORYLINER_DEBUG = true
declare global {
  interface Window {
    STORYLINER_DEBUG?: boolean;
  }
}

export interface LLMAPIResult {
  raw: unknown;
  response: LLMResponse;
}

/**
 * Call the LLM API (with mock fallback support)
 */
export async function callLLMAPI(request: LLMRequest): Promise<LLMAPIResult> {
  const DEBUG = typeof window !== 'undefined' && window.STORYLINER_DEBUG;

  // Use mock API if enabled in dev mode
  if (USE_MOCK_API) {
    const { callMockLLMAPI } = await import('./mockApiService');
    try {
      if (DEBUG) console.log('[MOCK API] Processing request:', request);
      const raw: unknown = await callMockLLMAPI(request);
      const response = parseLLMResponse(raw);
      if (DEBUG) console.log('[MOCK API] ✅ Response validated:', response);
      return { raw, response };
    } catch (error) {
      console.error('[MOCK API] ❌ Error:', error);
      if (DEBUG) logLLMValidationError(error);
      throw error;
    }
  }

  // Use real API
  try {
    if (DEBUG) console.log('[API] Calling endpoint:', API_ENDPOINT);
    const response = await fetch(API_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `API error: ${response.status}`);
    }

    const raw: unknown = await response.json();
    if (DEBUG) console.log('[API] Raw response received:', raw);

    try {
      const validated = parseLLMResponse(raw);
      if (DEBUG) console.log('[API] ✅ Response validated:', validated);
      return { raw, response: validated };
    } catch (validationError) {
      const details = formatLLMValidationError(validationError);
      if (DEBUG) logLLMValidationError(validationError);
      throw new Error(`Réponse IA invalide (schéma): ${details}`);
    }
  } catch (error) {
    console.error('LLM API call failed:', error);
    if (DEBUG) logLLMValidationError(error);
    throw error;
  }
}
