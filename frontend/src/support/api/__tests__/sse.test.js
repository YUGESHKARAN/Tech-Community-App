import { describe, expect, it, vi } from "vitest";
import { parseSseStream, SseParser } from "../sse";
import { applyMessageEvent } from "../../chat/messageParts";

describe("SSE parsing", () => {
  it.each([
    ["LF", "\n"],
    ["CRLF", "\r\n"],
    ["CR", "\r"],
  ])("parses every event at every byte split with %s endings", async (_name, newline) => {
    const lines = [
      "\uFEFF: comment",
      "event: conversation", 'data: {"conversation_id":"c-1"}', "",
      "event: tool_status", 'data: {"name":"kb_search","status":"started"}', "",
      "event: token", 'data: {"text":"caf\u00e9"}', "",
      "event: sources", 'data: {"items":[]}', "",
      "event: done", 'data: {"message_id":"m-1"}', "",
      "event: error", 'data: {"code":"internal",', 'data: "message":"failed"}', "",
      "",
    ];
    const expected = [
      { type: "conversation", data: '{"conversation_id":"c-1"}' },
      { type: "tool_status", data: '{"name":"kb_search","status":"started"}' },
      { type: "token", data: '{"text":"caf\u00e9"}' },
      { type: "sources", data: '{"items":[]}' },
      { type: "done", data: '{"message_id":"m-1"}' },
      { type: "error", data: '{"code":"internal",\n"message":"failed"}' },
    ];
    const bytes = new TextEncoder().encode(lines.join(newline));

    for (let split = 0; split <= bytes.length; split += 1) {
      const chunks = [bytes.slice(0, split), bytes.slice(split)];
      const stream = {
        getReader: () => ({
          read: async () => chunks.length
            ? { done: false, value: chunks.shift() }
            : { done: true },
        }),
      };
      const events = [];
      await parseSseStream(stream, (event) => events.push(event));
      expect(events, `byte split ${split}`).toEqual(expected);
    }
  });

  it("strips only the initial BOM and discards an unfinished event", () => {
    const onEvent = vi.fn();
    const parser = new SseParser(onEvent);
    parser.push("");
    parser.push("\uFEFFevent: token\ndata: \uFEFFtext\n\n");
    parser.push("event: token\ndata: unfinished\n");
    parser.finish();
    expect(onEvent).toHaveBeenCalledOnce();
    expect(onEvent).toHaveBeenCalledWith({ type: "token", data: "\uFEFFtext" });
  });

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

  it("ignores keep-alive comment lines between and inside chunks without changing the answer", async () => {
    const frames = [
      ": keep-alive\n\n",
      'event: token\ndata: {"text":"Hello "}\n\n',
      ": keep-alive\n\n",
      ": keep-alive\n\n",
      'event: token\ndata: {"text":"world"}\n\n',
      ": keep-alive\n\n",
      'event: done\ndata: {"message_id":"m-1"}\n\n',
      ": keep-alive\n\n",
    ].join("");
    const bytes = new TextEncoder().encode(frames);
    // Split in the middle of the first keep-alive and in the middle of a later one.
    const cuts = [4, frames.indexOf("alive", 30) + 2];
    const chunks = [bytes.slice(0, cuts[0]), bytes.slice(cuts[0], cuts[1]), bytes.slice(cuts[1])];
    const stream = {
      getReader: () => ({
        read: async () => chunks.length
          ? { done: false, value: chunks.shift() }
          : { done: true },
      }),
    };

    const events = [];
    await parseSseStream(stream, (event) => events.push(event));
    expect(events.map((event) => event.type)).toEqual(["token", "token", "done"]);

    let parts = [];
    events.forEach((event) => {
      parts = applyMessageEvent(parts, event.type, JSON.parse(event.data));
    });
    expect(parts.map((part) => part.type)).toEqual(["text"]);
    expect(parts[0].text).toBe("Hello world");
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
