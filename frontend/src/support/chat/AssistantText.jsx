import { createElement, Fragment } from "react";
import PropTypes from "prop-types";

const literalTokenLength = (text, index) => {
  const remaining = text.slice(index);
  const link = remaining.match(/^!?\[[^\]\n]*\]\([^\n)]*\)/);
  if (link) return link[0].length;

  if (remaining[0] === "`") {
    const ticks = remaining.match(/^`+/)[0];
    const end = remaining.indexOf(ticks, ticks.length);
    return end < 0 ? remaining.length : end + ticks.length;
  }

  if (remaining[0] === "<") {
    const end = remaining.indexOf(">");
    if (end >= 0) return end + 1;
  }
  return 0;
};

const parseInline = (text, start = 0, closing = null, active = []) => {
  const nodes = [];
  let buffer = "";
  const flush = () => {
    if (buffer) {
      nodes.push(buffer);
      buffer = "";
    }
  };

  for (let index = start; index < text.length;) {
    const literalLength = literalTokenLength(text, index);
    if (literalLength) {
      buffer += text.slice(index, index + literalLength);
      index += literalLength;
      continue;
    }

    if (closing === "**" && text.startsWith("**", index)) {
      flush();
      return nodes.length ? { nodes, end: index + 2 } : null;
    }

    if (text[index] === "*") {
      const isBold = text.startsWith("**", index);
      const type = isBold ? "strong" : "em";
      if (!active.includes(type)) {
        const marker = isBold ? "**" : "*";
        const nested = parseInline(text, index + marker.length, marker, [...active, type]);
        if (nested) {
          flush();
          nodes.push(createElement(type, { key: index }, nested.nodes));
          index = nested.end;
          continue;
        }
      }

      if (closing === "*") {
        flush();
        return nodes.length ? { nodes, end: index + 1 } : null;
      }
      const marker = isBold ? "**" : "*";
      buffer += marker;
      index += marker.length;
      continue;
    }

    buffer += text[index];
    index += 1;
  }

  if (closing) return null;
  flush();
  return { nodes };
};

const literalLine = (line) =>
  /^\s*(?:#{1,6}(?:\s|$)|>)/.test(line) || /^\s*\|.*\|\s*$/.test(line);

export default function AssistantText({ text }) {
  if (!text.trim()) return null;

  const blocks = [];
  const lines = text.split(/\r\n|\r|\n/);
  const tableLines = new Set();
  lines.forEach((line, index) => {
    if (
      index > 0 &&
      lines[index - 1].includes("|") &&
      /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line)
    ) {
      tableLines.add(index - 1);
      tableLines.add(index);
      for (let row = index + 1; row < lines.length && lines[row].trim() && lines[row].includes("|"); row += 1) {
        tableLines.add(row);
      }
    }
  });
  let paragraph = [];
  let list = null;
  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push({ type: "paragraph", lines: paragraph });
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list) {
      blocks.push(list);
      list = null;
    }
  };

  lines.forEach((line, index) => {
    if (!line.trim()) {
      flushParagraph();
      flushList();
      return;
    }
    const match = tableLines.has(index) ? null : line.match(/^ {0,3}(?:(\d+)\. |([-*]) )(.+)$/);
    if (match) {
      flushParagraph();
      const type = match[1] ? "ol" : "ul";
      if (list && list.type !== type) flushList();
      if (!list) {
        const start = Number(match[1]);
        list = { type, items: [], start: start >= 1 && start <= 9999 ? start : undefined };
      }
      list.items.push({
        text: match[3].replace(/ {2}$/, ""),
        lineBreak: / {2}$/.test(line) && index < lines.length - 1,
      });
    } else {
      flushList();
      paragraph.push({ text: line.replace(/ {2}$/, ""), literal: tableLines.has(index) });
    }
  });
  flushParagraph();
  flushList();

  const inline = (line) => literalLine(line) ? line : parseInline(line).nodes;
  return (
    <>
      {blocks.map((block, index) => {
        const spacing = index ? "mt-2 " : "";
        if (block.type === "paragraph") {
          return (
            <p key={index} className={`${spacing}whitespace-pre-wrap break-words text-sm leading-6 text-slate-200`}>
              {block.lines.map((line, lineIndex) => (
                <Fragment key={lineIndex}>
                  {lineIndex > 0 && <br />}
                  {line.literal ? line.text : inline(line.text)}
                </Fragment>
              ))}
            </p>
          );
        }
        const List = block.type;
        return (
          <List key={index} start={block.type === "ol" ? block.start : undefined} className={`${spacing}${block.type === "ol" ? "list-decimal" : "list-disc"} space-y-1 whitespace-pre-wrap break-words pl-5 text-sm leading-6 text-slate-200`}>
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex}>
                {inline(item.text)}
                {item.lineBreak && <br />}
              </li>
            ))}
          </List>
        );
      })}
    </>
  );
}

AssistantText.propTypes = {
  text: PropTypes.string.isRequired,
};
