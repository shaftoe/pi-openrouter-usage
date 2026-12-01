/**
 * OpenRouter Usage Checker - Pi Extension
 *
 * Uses pi-usage-lib's createUsageExtension factory to handle all
 * event registration, provider matching, caching, and footer lifecycle.
 */

import { createUsageExtension } from "@alexanderfortin/pi-usage-lib"
import { getOpenRouterCredits } from "./api"
import { renderOpenRouterStatus } from "./status"

export default createUsageExtension({
  providerPrefix: "openrouter",
  statusKey: "openrouter-usage",
  label: "OpenRouter",
  fetchUsage: getOpenRouterCredits,
  renderStatus: renderOpenRouterStatus,
})
