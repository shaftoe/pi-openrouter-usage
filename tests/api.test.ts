/**
 * Unit tests for api.ts
 */

import { UsageError } from "@alexanderfortin/pi-usage-lib"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { getOpenRouterCredits, type OpenRouterCreditsResponse } from "../src/api"

describe("getOpenRouterCredits", () => {
  let mockModelRegistry: any
  let mockFetch: any

  beforeEach(() => {
    // Create a fresh mock for each test
    mockModelRegistry = {
      getApiKeyForProvider: async () => "test-api-key",
    }

    // Mock global fetch
    mockFetch = vi.fn(() =>
      Promise.resolve({
        ok: true,
        json: async () => ({
          data: {
            total_credits: 25.0,
            total_usage: 9.5,
          },
        }),
      } as Response),
    )

    global.fetch = mockFetch
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("should throw UsageError with code http401 when API returns 401", async () => {
    mockFetch.mockImplementationOnce(() =>
      Promise.resolve({
        ok: false,
        status: 401,
      } as Response),
    )

    try {
      await getOpenRouterCredits(mockModelRegistry)
      expect.unreachable("Should have thrown")
    } catch (e) {
      expect(e).toBeInstanceOf(UsageError)
      expect((e as UsageError).code).toBe("http401")
      expect((e as UsageError).message).toContain("401")
    }
  })

  it("should throw UsageError with code http500 when API returns 500", async () => {
    mockFetch.mockImplementationOnce(() =>
      Promise.resolve({
        ok: false,
        status: 500,
      } as Response),
    )

    try {
      await getOpenRouterCredits(mockModelRegistry)
      expect.unreachable("Should have thrown")
    } catch (e) {
      expect(e).toBeInstanceOf(UsageError)
      expect((e as UsageError).code).toBe("http500")
    }
  })

  it("should throw UsageError with code fetch on network error", async () => {
    mockFetch.mockImplementationOnce(() => {
      throw new TypeError("Failed to fetch")
    })

    try {
      await getOpenRouterCredits(mockModelRegistry)
      expect.unreachable("Should have thrown")
    } catch (e) {
      expect(e).toBeInstanceOf(UsageError)
      expect((e as UsageError).code).toBe("fetch")
    }
  })

  it("should throw UsageError with code badjson on malformed JSON", async () => {
    mockFetch.mockImplementationOnce(() =>
      Promise.resolve({
        ok: true,
        json: async () => {
          throw new SyntaxError("Unexpected token")
        },
      } as unknown as Response),
    )

    try {
      await getOpenRouterCredits(mockModelRegistry)
      expect.unreachable("Should have thrown")
    } catch (e) {
      expect(e).toBeInstanceOf(UsageError)
      expect((e as UsageError).code).toBe("badjson")
    }
  })

  it("should return credits data with computed remaining", async () => {
    const mockResponse: OpenRouterCreditsResponse = {
      data: {
        total_credits: 25.0,
        total_usage: 9.5,
      },
    }

    mockFetch.mockImplementationOnce(() =>
      Promise.resolve({
        ok: true,
        json: async () => mockResponse,
      } as Response),
    )

    const result = await getOpenRouterCredits(mockModelRegistry)

    expect(result.totalCredits).toBe(25.0)
    expect(result.totalUsage).toBe(9.5)
    expect(result.remainingCredits).toBeCloseTo(15.5, 10)
  })

  it("should handle exhausted credits", async () => {
    const mockResponse: OpenRouterCreditsResponse = {
      data: {
        total_credits: 10.0,
        total_usage: 10.0,
      },
    }

    mockFetch.mockImplementationOnce(() =>
      Promise.resolve({
        ok: true,
        json: async () => mockResponse,
      } as Response),
    )

    const result = await getOpenRouterCredits(mockModelRegistry)

    expect(result.remainingCredits).toBe(0)
  })

  it("should handle usage exceeding credits (negative remaining)", async () => {
    const mockResponse: OpenRouterCreditsResponse = {
      data: {
        total_credits: 5.0,
        total_usage: 6.25,
      },
    }

    mockFetch.mockImplementationOnce(() =>
      Promise.resolve({
        ok: true,
        json: async () => mockResponse,
      } as Response),
    )

    const result = await getOpenRouterCredits(mockModelRegistry)

    expect(result.remainingCredits).toBeCloseTo(-1.25, 10)
  })

  it("should make request to correct API endpoint with auth headers", async () => {
    let fetchUrl: string | undefined
    let fetchOptions: RequestInit | undefined

    mockFetch.mockImplementationOnce((url: string, options: RequestInit) => {
      fetchUrl = url
      fetchOptions = options
      return Promise.resolve({
        ok: true,
        json: async () => ({ data: { total_credits: 1, total_usage: 0 } }),
      } as Response)
    })

    await getOpenRouterCredits(mockModelRegistry)

    expect(fetchUrl).toBe("https://openrouter.ai/api/v1/credits")
    expect(fetchOptions).toBeDefined()
    const headers = fetchOptions?.headers as Record<string, string>
    expect(headers.Authorization).toBe("Bearer test-api-key")
    // Should include Accept-Encoding: identity (from buildAuthHeaders)
    expect(headers["Accept-Encoding"]).toBe("identity")
  })

  it("should use the provided API key from model registry", async () => {
    const customApiKey = "custom-api-key-12345"
    mockModelRegistry.getApiKeyForProvider = async () => customApiKey

    let fetchOptions: RequestInit | undefined

    mockFetch.mockImplementationOnce((_url: string, options: RequestInit) => {
      fetchOptions = options
      return Promise.resolve({
        ok: true,
        json: async () => ({ data: { total_credits: 1, total_usage: 0 } }),
      } as Response)
    })

    await getOpenRouterCredits(mockModelRegistry)

    const headers = fetchOptions?.headers as Record<string, string>
    expect(headers.Authorization).toBe(`Bearer ${customApiKey}`)
  })

  it("should not include Authorization header when API key is missing", async () => {
    mockModelRegistry.getApiKeyForProvider = async () => null

    let fetchOptions: RequestInit | undefined

    mockFetch.mockImplementationOnce((_url: string, options: RequestInit) => {
      fetchOptions = options
      return Promise.resolve({
        ok: true,
        json: async () => ({ data: { total_credits: 1, total_usage: 0 } }),
      } as Response)
    })

    await getOpenRouterCredits(mockModelRegistry)

    const headers = fetchOptions?.headers as Record<string, string>
    expect(headers.Authorization).toBeUndefined()
  })

  it("should not include Authorization header when API key is proxy-managed sentinel", async () => {
    mockModelRegistry.getApiKeyForProvider = async () => "proxy-managed"

    let fetchOptions: RequestInit | undefined

    mockFetch.mockImplementationOnce((_url: string, options: RequestInit) => {
      fetchOptions = options
      return Promise.resolve({
        ok: true,
        json: async () => ({ data: { total_credits: 1, total_usage: 0 } }),
      } as Response)
    })

    await getOpenRouterCredits(mockModelRegistry)

    const headers = fetchOptions?.headers as Record<string, string>
    expect(headers.Authorization).toBeUndefined()
  })
})
