import { describe, expect, it, vi } from "vitest";
import { SseParser } from "./sse";
import { applyMessageEvent } from "../chat/messageParts";

describe("SSE parsing", () => {
  it("reassembles frames split across chunks", () => {
    const onEvent = vi.fn();
    const parser = new SseParser(onEvent);

    parser.push('event: token\ndata: {"te');
    parser.push('xt":"hello"}\n\nevent: sources\ndata: {"items":[]}');
    parser.push("\n\n");
    parser.finish();

    expect(onEvent).toHaveBeenNthCalledWith(1, {
      type: "token",
      data: '{"text":"hello"}',
    });
    expect(onEvent).toHaveBeenNthCalledWith(2, {
      type: "sources",
      data: '{"items":[]}',
    });
  });

  it("ignores unknown events and replaces keyed parts without moving them", () => {
    let parts = [];
    parts = applyMessageEvent(parts, "token", { text: "First " });
    parts = applyMessageEvent(parts, "sources", { items: [{ title: "Doc" }] });
    parts = applyMessageEvent(parts, "unknown_future_event", { title: "ignored" });
    parts = applyMessageEvent(parts, "token", { text: "answer" });
    parts = applyMessageEvent(parts, "sources", { items: [{ title: "New doc" }] });

    expect(parts.map((part) => part.key)).toEqual(["text", "sources"]);
    expect(parts[0].text).toBe("First answer");
    expect(parts[1].items[0].title).toBe("New doc");
  });
});
