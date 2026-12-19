import { afterEach, describe, expect, it, vi } from "vitest";
import { handleExpiredSession } from "../../../utils/expiredSession";

vi.mock("../../../utils/expiredSession", () => ({
  handleExpiredSession: vi.fn(),
}));

vi.mock("../../../utils/authToken", () => ({
  getAuthToken: () => "test-token",
}));

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("support authentication failures", () => {
  it("rejects support 401 responses without logging out, while platform 401 handling remains intact", async () => {
    vi.stubEnv("VITE_SUPPORT_API_URL", "http://localhost:8001");
    const { supportClient } = await import("../supportClient");
    const { default: platformClient } = await import("../../../instances/Axiosinstances");
    const error = { response: { status: 401 } };

    await expect(supportClient.get("/test", {
      adapter: (config) => {
        expect(config.headers.Authorization).toBe("Bearer test-token");
        return Promise.reject(error);
      },
    })).rejects.toBe(error);
    expect(handleExpiredSession).not.toHaveBeenCalled();

    const platformError = { response: { status: 401, data: { error: "TOKEN_EXPIRED" } } };
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await expect(platformClient.interceptors.response.handlers[0].rejected(platformError))
      .rejects.toBe(platformError);
    expect(handleExpiredSession).toHaveBeenCalledOnce();
  });

  it("maps a streamed 401 even when its error body has no unauthorized code", async () => {
    const { streamChat, supportClient } = await import("../supportClient");
    const { getErrorMessage } = await import("../supportErrors");
    const bytes = new TextEncoder().encode('{"error":{"code":"internal"}}');
    let read = false;
    vi.spyOn(supportClient, "post").mockRejectedValue({
      response: {
        status: 401,
        data: { getReader: () => ({ read: async () => {
          if (read) return { done: true };
          read = true;
          return { done: false, value: bytes };
        } }) },
      },
    });

    try {
      await streamChat({ message: "Hello", idempotencyKey: "key" });
      throw new Error("Expected the stream request to fail.");
    } catch (error) {
      expect(error.status).toBe(401);
      expect(getErrorMessage(error)).toBe("Your chat session is invalid. Please try again later.");
    }
    expect(handleExpiredSession).not.toHaveBeenCalled();
  });
});
