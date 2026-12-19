import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { SupportChatProvider } from "../../chat/SupportChatContext";
import SupportComposer from "../../components/SupportComposer";
import { supportClient } from "../supportClient";

vi.hoisted(() => {
  vi.stubEnv("VITE_SUPPORT_API_URL", "http://localhost:8001");
});

vi.mock("../../../AuthContext", () => ({
  useAuth: () => ({ isAuthenticated: true }),
}));

vi.mock("../../../utils/authToken", () => ({
  getAuthToken: () => "test-token",
}));

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

describe("support stream transport", () => {
  it("sends two messages through the fetch adapter with distinct keys and no identity fields", async () => {
    const requests = [];
    const configs = [];
    const mockFetch = vi.fn(async (request) => {
      requests.push({
        method: request.method,
        url: request.url,
        headers: Object.fromEntries(request.headers.entries()),
        body: JSON.parse(await request.clone().text()),
      });
      return new Response('event: done\ndata: {}\n\n', {
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
      });
    });
    const originalEnv = supportClient.defaults.env;
    supportClient.defaults.env = { fetch: mockFetch };
    vi.stubGlobal("fetch", mockFetch);
    const interceptor = supportClient.interceptors.request.use((config) => {
      configs.push({ adapter: config.adapter, responseType: config.responseType });
      return config;
    });

    try {
      render(
        <MemoryRouter>
          <SupportChatProvider>
            <SupportComposer />
          </SupportChatProvider>
        </MemoryRouter>,
      );
      const composer = screen.getByRole("textbox", { name: "Message Support" });
      for (const message of ["First question", "Second question"]) {
        fireEvent.change(composer, { target: { value: message } });
        fireEvent.click(screen.getByRole("button", { name: "Send message" }));
        await waitFor(() => expect(composer).not.toBeDisabled());
      }

      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect(configs).toEqual([
        { adapter: "fetch", responseType: "stream" },
        { adapter: "fetch", responseType: "stream" },
      ]);
      for (const [index, request] of requests.entries()) {
        expect(request.method).toBe("POST");
        expect(request.url).toBe("http://localhost:8001/v1/chat/stream");
        expect(request.body).toEqual({
          message: ["First question", "Second question"][index],
        });
        expect(request.headers.authorization).toBe("Bearer test-token");
        expect(request.headers.accept).toBe("text/event-stream");
        expect(request.headers["content-type"]).toMatch(/^application\/json/);
        expect(request.headers["idempotency-key"].length).toBeGreaterThanOrEqual(1);
        expect(request.headers["idempotency-key"].length).toBeLessThanOrEqual(128);
        for (const field of ["role", "tenant_id", "user_id"]) {
          expect(request.body).not.toHaveProperty(field);
          expect(request.headers).not.toHaveProperty(field);
        }
      }
      expect(requests[0].headers["idempotency-key"])
        .not.toBe(requests[1].headers["idempotency-key"]);
    } finally {
      supportClient.interceptors.request.eject(interceptor);
      supportClient.defaults.env = originalEnv;
    }
  });
});
