import { useState } from "react";
import PropTypes from "prop-types";

export const toolStatusText = (name) => ({
  kb_search: "Searching documentation",
  feature_lookup: "Checking features",
  find_similar_tickets: "Checking similar tickets",
  my_tickets: "Looking up your tickets",
  draft_ticket: "Preparing a draft",
  update_draft: "Updating the draft",
  escalate: "Contacting a maintainer",
}[name] || "Working");

const TextPart = ({ part }) => {
  const blocks = [];
  let paragraph = [];
  let list = [];
  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push({ type: "paragraph", value: paragraph.join("\n") });
      paragraph = [];
    }
  };
  TextPart.propTypes = {
    part: PropTypes.shape({ text: PropTypes.string }).isRequired,
  };
  const flushList = () => {
    if (list.length) {
      blocks.push({ type: "list", value: list });
      list = [];
    }
  };

  for (const line of part.text.split("\n")) {
    if (line.startsWith("- ")) {
      flushParagraph();
      list.push(line.slice(2));
    } else {
      flushList();
      if (line === "") {
        flushParagraph();
        blocks.push({ type: "blank", value: "" });
      } else {
        paragraph.push(line);
      }
    }
  }
  flushParagraph();
  flushList();

  return (
    <div className="space-y-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-200">
      {blocks.map((block, index) => {
        if (block.type === "list") {
          return (
            <ul className="list-disc space-y-1 pl-5" key={index}>
              {block.value.map((item, itemIndex) => (
                <li key={itemIndex}>{item}</li>
              ))}
            </ul>
          );
        }
        if (block.type === "blank") {
          return <div aria-hidden="true" className="h-2" key={index} />;
        }
        return <p key={index}>{block.value}</p>;
      })}
    </div>
  );
};

export const SourcesPart = ({ part }) => {
  const [expanded, setExpanded] = useState(false);
  const items = Array.isArray(part.items) ? part.items : [];
  return (
    <div className="mt-3 border-t border-white/[0.08] pt-2">
      <button
        className="min-h-11 rounded-lg text-left text-xs font-medium text-violet-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40"
        onClick={() => setExpanded((value) => !value)}
        aria-expanded={expanded}
      >
        Sources ({items.length})
      </button>
      {expanded && (
        <ul className="space-y-2 pb-2 text-xs text-slate-300">
          {items.map((item, index) => (
            <li key={`${item.doc_id}-${item.version}-${index}`}>
              <span className="font-medium text-slate-200">{item.title}</span>
              <span className="ml-2 text-slate-400">
                {item.scope === "global" ? "Platform" : "Your university"}
              </span>
              {item.page != null && (
                <span className="ml-2 text-slate-500">Page {item.page}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
SourcesPart.propTypes = {
  part: PropTypes.shape({
    items: PropTypes.arrayOf(PropTypes.object),
  }).isRequired,
};

const ToolStatusPart = ({ part }) => (
  <p className="mt-2 text-xs text-slate-400" role="status">
    {toolStatusText(part.name)}
  </p>
);
ToolStatusPart.propTypes = {
  part: PropTypes.shape({ name: PropTypes.string }).isRequired,
};

const ErrorPart = ({ part, onRetry, retryDisabled }) => (
  <div className="mt-2 text-sm text-rose-300" role="alert">
    <p>{part.message}</p>
    {part.retry && onRetry && (
      <button
        className="mt-2 min-h-11 rounded-lg px-3 text-violet-300 hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40 disabled:opacity-50"
        disabled={retryDisabled}
        onClick={() => onRetry(part.retry)}
      >
        Retry
      </button>
    )}
  </div>
);
ErrorPart.propTypes = {
  part: PropTypes.shape({ message: PropTypes.string, retry: PropTypes.object }).isRequired,
  onRetry: PropTypes.func,
  retryDisabled: PropTypes.bool,
};

const ReservedPart = () => null;

export const MESSAGE_PART_REGISTRY = {
  token: { partType: "text", Component: TextPart },
  sources: { partType: "sources", Component: SourcesPart },
  tool_status: { partType: "tool_status", Component: ToolStatusPart },
  error: { partType: "error", Component: ErrorPart },
  draft_ticket: { partType: "draft_ticket", Component: ReservedPart, future: true },
  similar_tickets: { partType: "similar_tickets", Component: ReservedPart, future: true },
  escalated: { partType: "escalation", Component: ReservedPart, future: true },
};

export const applyMessageEvent = (parts, eventType, data) => {
  const registryEntry = MESSAGE_PART_REGISTRY[eventType];
  if (!registryEntry || registryEntry.future) return parts;
  const nextPart = {
    ...data,
    key: registryEntry.partType,
    type: registryEntry.partType,
  };
  const existingIndex = parts.findIndex((part) => part.key === nextPart.key);
  if (existingIndex < 0) return [...parts, nextPart];

  const updated = [...parts];
  updated[existingIndex] = eventType === "token"
    ? { ...updated[existingIndex], text: `${updated[existingIndex].text || ""}${data.text || ""}` }
    : { ...updated[existingIndex], ...nextPart };
  return updated;
};

export const AssistantParts = ({ parts, onRetry, retryDisabled }) => (
  <div>
    {parts.map((part) => {
      const entry = Object.values(MESSAGE_PART_REGISTRY).find(
        (candidate) => candidate.partType === part.type,
      );
      AssistantParts.propTypes = {
        parts: PropTypes.arrayOf(PropTypes.object).isRequired,
        onRetry: PropTypes.func,
        retryDisabled: PropTypes.bool,
      };
      if (!entry || entry.future) return null;
      const Component = entry.Component;
      return <Component key={part.key} part={part} onRetry={onRetry} retryDisabled={retryDisabled} />;
    })}
  </div>
);

export const removeToolStatus = (parts) =>
  parts.filter((part) => part.type !== "tool_status");
