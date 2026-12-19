import { describe, expect, it } from "vitest";
import { getErrorMessage, SupportApiError } from "../supportErrors";
import { readRetryAfter } from "../supportClient";

describe("support error messages", () => {
  it("maps unauthorized errors to a chat-specific message", () => {
    expect(getErrorMessage(new SupportApiError("unauthorized"))).toBe(
      "Your chat session is invalid. Please try again later.",
    );
    expect(getErrorMessage(new SupportApiError("internal", "", 401))).toBe(
      "Your chat session is invalid. Please try again later.",
    );
    expect(getErrorMessage({ response: { status: 401 } })).toBe(
      "Your chat session is invalid. Please try again later.",
    );
  });

  it("includes the Retry-After wait for rate limits", () => {
    expect(getErrorMessage(new SupportApiError("rate_limited", "", 429, 17))).toBe(
      "You are sending messages too quickly. Try again in 17 seconds.",
    );
  });

  it("maps internal errors to the documented generic message", () => {
    expect(getErrorMessage(new SupportApiError("internal"))).toBe(
      "Something went wrong on our side. Try again, or ask for a person.",
    );
  });

  it("reads Retry-After as seconds", () => {
    expect(readRetryAfter({ "retry-after": "21" })).toBe(21);
  });
});
