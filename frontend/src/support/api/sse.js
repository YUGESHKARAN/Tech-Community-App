export class SseParser {
  constructor(onEvent) {
    this.onEvent = onEvent;
    this.buffer = "";
    this.eventName = "";
    this.dataLines = [];
    this.atStart = true;
  }

  push(chunk) {
    if (this.atStart && chunk) {
      this.atStart = false;
      if (chunk.startsWith("\uFEFF")) chunk = chunk.slice(1);
    }
    this.buffer += chunk;
    this.processLines(false);
  }

  finish() {
    this.processLines(true);
    this.buffer = "";
    this.eventName = "";
    this.dataLines = [];
  }

  processLines(final) {
    let start = 0;
    for (let index = 0; index < this.buffer.length; index += 1) {
      const character = this.buffer[index];
      if (character !== "\r" && character !== "\n") continue;
      if (character === "\r" && index === this.buffer.length - 1 && !final) break;

      this.processLine(this.buffer.slice(start, index));
      if (character === "\r" && this.buffer[index + 1] === "\n") index += 1;
      start = index + 1;
    }
    this.buffer = this.buffer.slice(start);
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
  const decoder = new TextDecoder("utf-8", { ignoreBOM: true });

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    parser.push(decoder.decode(value, { stream: true }));
  }

  parser.push(decoder.decode());
  parser.finish();
};
