/**
 * Unit tests for status.ts
 *
 * Color selection for the remaining-credit amount is delegated to
 * colorForCredit (from the shared library), whose thresholds are loaded
 * from the user-managed ~/.pi/agent/usage-lib.json and fall back to
 * built-in defaults. Rather than hardcoding accent/warning/error, the
 * expected color is derived from the same function so the assertions
 * hold for any configured thresholds.
 */

import type { Theme } from "@alexanderfortin/pi-usage-lib"
import { colorForCredit, loadColorThresholds } from "@alexanderfortin/pi-usage-lib"
import { describe, expect, it } from "vitest"
import type { OpenRouterCreditsData } from "../src/api"
import { formatMoney, renderOpenRouterStatus } from "../src/status"

// Mock theme for testing
const mockTheme = {
  fg: (color: string, text: string) => `${color}:${text}`,
}

/**
 * Return the color token renderOpenRouterStatus will emit for a credit value.
 *
 * Mirrors renderOpenRouterStatus by delegating to colorForCredit (from the
 * shared library), capturing which color is selected for the currently-loaded
 * thresholds.
 */
function colorFor(credit: number): string {
  let color = ""
  const probe = {
    fg: (c: string) => {
      color = c
      return ""
    },
  } as unknown as Theme
  colorForCredit(credit, probe)("")
  return color
}

// --- Pure function tests ---

describe("formatMoney", () => {
  it("should format positive USD amounts", () => {
    expect(formatMoney(15.5)).toBe("$15.50")
  })

  it("should format negative USD amounts with leading minus", () => {
    expect(formatMoney(-2.3)).toBe("-$2.30")
  })

  it("should handle zero", () => {
    expect(formatMoney(0)).toBe("$0.00")
  })
})

describe("renderOpenRouterStatus", () => {
  // Credit values chosen relative to the active thresholds (loaded from
  // ~/.pi/agent/usage-lib.json, falling back to defaults) so each color
  // branch is exercised regardless of the user's settings file.
  const { warning, critical } = loadColorThresholds().credit
  const highCredit = warning // at/above the warning threshold → accent
  const midCredit = (warning + critical) / 2 // strictly between the thresholds → warning
  const lowCredit = critical // at/below the critical threshold → error
  const midBucketReachable = warning > critical

  it("should render remaining and total credits", () => {
    const data: OpenRouterCreditsData = {
      totalCredits: 25.0,
      totalUsage: 9.5,
      remainingCredits: 15.5,
    }
    const result = renderOpenRouterStatus(data, mockTheme as any)
    expect(result).toBe(`muted:OpenRouter:${colorFor(15.5)}:$15.50 / $25.00`)
  })

  it("should handle zero remaining credits", () => {
    const data: OpenRouterCreditsData = {
      totalCredits: 10.0,
      totalUsage: 10.0,
      remainingCredits: 0,
    }
    const result = renderOpenRouterStatus(data, mockTheme as any)
    expect(result).toBe(`muted:OpenRouter:${colorFor(0)}:$0.00 / $10.00`)
  })

  it("should handle negative remaining credits", () => {
    const data: OpenRouterCreditsData = {
      totalCredits: 5.0,
      totalUsage: 6.25,
      remainingCredits: -1.25,
    }
    const result = renderOpenRouterStatus(data, mockTheme as any)
    expect(result).toBe(`muted:OpenRouter:${colorFor(-1.25)}:-$1.25 / $5.00`)
  })

  it("should use theme colors for formatting", () => {
    const data: OpenRouterCreditsData = {
      totalCredits: 25.0,
      totalUsage: 9.5,
      remainingCredits: 15.5,
    }
    const result = renderOpenRouterStatus(data, mockTheme as any)
    expect(result).toContain("muted:")
    expect(result).toContain(`${colorFor(15.5)}:`)
  })

  // --- Credit threshold coloring ---

  it("should render accent color at or above the warning threshold", () => {
    const data: OpenRouterCreditsData = {
      totalCredits: highCredit * 2,
      totalUsage: highCredit,
      remainingCredits: highCredit,
    }
    const result = renderOpenRouterStatus(data, mockTheme as any)
    expect(result).toBe(
      `muted:OpenRouter:accent:${formatMoney(highCredit)} / ${formatMoney(highCredit * 2)}`,
    )
  })

  ;(midBucketReachable ? it : it.skip)(
    "should render warning color for a credit between the thresholds",
    () => {
      const data: OpenRouterCreditsData = {
        totalCredits: midCredit * 2,
        totalUsage: midCredit,
        remainingCredits: midCredit,
      }
      const result = renderOpenRouterStatus(data, mockTheme as any)
      expect(result).toBe(
        `muted:OpenRouter:warning:${formatMoney(midCredit)} / ${formatMoney(midCredit * 2)}`,
      )
    },
  )

  it("should render error color at or below the critical threshold", () => {
    const data: OpenRouterCreditsData = {
      totalCredits: lowCredit * 2,
      totalUsage: lowCredit,
      remainingCredits: lowCredit,
    }
    const result = renderOpenRouterStatus(data, mockTheme as any)
    expect(result).toBe(
      `muted:OpenRouter:error:${formatMoney(lowCredit)} / ${formatMoney(lowCredit * 2)}`,
    )
  })
})
