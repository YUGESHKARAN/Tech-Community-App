import { afterEach, describe, expect, it, vi } from "vitest";
import { deleteConversation, supportClient } from "../supportClient";

afterEach(() => vi.restoreAllMocks());

describe("deleteConversation", () => {
  it("uses the support client and accepts 204", async () => {
    const request = vi.spyOn(supportClient, "delete").mockResolvedValue({ status: 204 });
    await expect(deleteConversation("id/1")).resolves.toBeUndefined();
    expect(request).toHaveBeenCalledWith("/v1/chat/conversations/id%2F1");
  });

  it("treats a not_found 404 as success", async () => {
    vi.spyOn(supportClient, "delete").mockRejectedValue({
      response: { status: 404, data: { error: { code: "not_found" } } },
    });
    await expect(deleteConversation("id")).resolves.toBeUndefined();
  });

  it("does not hide other errors or unexpected success statuses", async () => {
    const request = vi.spyOn(supportClient, "delete")
      .mockRejectedValueOnce({ response: { status: 409 } })
      .mockResolvedValueOnce({ status: 200 });
    await expect(deleteConversation("id")).rejects.toMatchObject({ response: { status: 409 } });
    await expect(deleteConversation("id")).rejects.toThrow("Unexpected conversation deletion response.");
    expect(request).toHaveBeenCalledTimes(2);
  });

});
