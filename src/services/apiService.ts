import type { LLMRequest, LLMResponse } from '../types/llm';

const API_ENDPOINT = import.meta.env.VITE_API_ENDPOINT || '/api/turn';
const USE_MOCK_API = import.meta.env.VITE_USE_MOCK_API === 'true';

/**
 * Call the LLM API (with mock fallback support)
 */
export async function callLLMAPI(request: LLMRequest): Promise<LLMResponse> {
  // Use mock API if enabled in dev mode
  if (USE_MOCK_API) {
    const { callMockLLMAPI } = await import('./mockApiService');
    try {
      console.log('[MOCK API] Processing request...');
      const response = await callMockLLMAPI(request);
      console.log('[MOCK API] Response:', response);
      return response;
    } catch (error) {
      console.error('[MOCK API] Error:', error);
      throw error;
    }
  }

  // Use real API
  try {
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

    const data = await response.json();
    return data as LLMResponse;
  } catch (error) {
    console.error('LLM API call failed:', error);
    throw error;
  }
}
