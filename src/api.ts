/**
 * OpenRouter Usage Checker - Pi Extension
 * API interaction functions using pi-usage-lib utilities
 */

import { buildAuthHeaders, safeFetch, safeParseJson } from "@alexanderfortin/pi-usage-lib"
import type { ModelRegistry } from "@earendil-works/pi-coding-agent"

const OPENROUTER_CREDITS_API_URL = "https://openrouter.ai/api/v1/credits"

// --- API types ---

export interface OpenRouterCreditsResponse {
  data: {
    total_credits: number
    total_usage: number
  }
}

export interface OpenRouterCreditsData {
  totalCredits: number
  totalUsage: number
  remainingCredits: number
}

/**
 * Fetch OpenRouter credit balance from the API
 */
export async function getOpenRouterCredits(
  modelRegistry: Pick<ModelRegistry, "getApiKeyForProvider">,
): Promise<OpenRouterCreditsData> {
  const headers = await buildAuthHeaders(modelRegistry, "openrouter")
  const response = await safeFetch(OPENROUTER_CREDITS_API_URL, { headers })
  const data = await safeParseJson<OpenRouterCreditsResponse>(response)

  const totalCredits = data.data.total_credits
  const totalUsage = data.data.total_usage

  return {
    totalCredits,
    totalUsage,
    remainingCredits: totalCredits - totalUsage,
  }
}
