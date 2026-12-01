/**
 * OpenRouter Usage Checker - Pi Extension
 * Credit formatting utilities
 */

import { colorForCredit, type Theme } from "@alexanderfortin/pi-usage-lib"
import type { OpenRouterCreditsData } from "./api"

/** Format a monetary value in USD with currency symbol */
export function formatMoney(amount: number): string {
  const symbol = "$"
  const abs = Math.abs(amount).toFixed(2)
  return amount < 0 ? `-${symbol}${abs}` : `${symbol}${abs}`
}

/** Render OpenRouter credit data into a themed footer string */
export function renderOpenRouterStatus(data: OpenRouterCreditsData, theme: Theme): string {
  const colored = colorForCredit(data.remainingCredits, theme)
  const displayRemaining = formatMoney(data.remainingCredits)
  const displayTotal = formatMoney(data.totalCredits)

  return theme.fg("muted", "OpenRouter:") + colored(`${displayRemaining} / ${displayTotal}`)
}
