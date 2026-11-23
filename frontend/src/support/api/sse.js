export class SseParser {
  constructor(onEvent) {
    this.onEvent = onEvent;
    this.buffer = "";
    this.eventName = "";
    this.dataLines = [];
  }

  push(chunk) {
    this.buffer += chunk;
    const lines = this.buffer.split(/\r\n|\r|\n/);
    this.buffer = lines.pop() ?? "";

    for (const line of lines) {
      this.processLine(line);
    }
  }

  finish() {
    if (this.buffer) {
      this.processLine(this.buffer);
      this.buffer = "";
    }
    this.dispatch();
  }

  processLine(line) {
    if (line === "") {
      this.dispatch();
      return;
    }
    if (line.startsWith(":")) return;

    const separator = line.indexOf(":");
    const field = separator < 0 ? line : line.slice(0, separator);
    const value = separator < 0
      ? ""
      : line.slice(separator + 1).replace(/^ /, "");

    if (field === "event") {
      this.eventName = value;
    } else if (field === "data") {
      this.dataLines.push(value);
    }
  }

  dispatch() {
    if (this.dataLines.length) {
      this.onEvent({
        type: this.eventName || "message",
        data: this.dataLines.join("\n"),
      });
    }
    this.eventName = "";
    this.dataLines = [];
  }
}

export const parseSseStream = async (stream, onEvent) => {
  if (!stream || typeof stream.getReader !== "function") {
    throw new Error("The support stream was not readable.");
  }

  const parser = new SseParser(onEvent);
  const reader = stream.getReader();
  const decoder = new TextDecoder();

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    parser.push(decoder.decode(value, { stream: true }));
  }

  parser.push(decoder.decode());
  parser.finish();
};
