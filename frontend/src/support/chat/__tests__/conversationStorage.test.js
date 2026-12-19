import { afterEach, describe, expect, it } from "vitest";
import { migrateSessionStorage } from "../../../utils/encode";

afterEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});

describe("support conversation storage", () => {
  it("keeps the active conversation id in session storage during app startup", () => {
    sessionStorage.setItem("support_conversation_id", "conversation-1");

    migrateSessionStorage();

    expect(sessionStorage.getItem("support_conversation_id")).toBe("conversation-1");
    expect(localStorage.getItem("support_conversation_id")).toBeNull();
  });
});
