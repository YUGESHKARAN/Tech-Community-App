import { useId, useState } from "react";
import PropTypes from "prop-types";
import AssistantText from "./AssistantText";

export const toolStatusText = (name) => ({
  kb_search: "Searching documentation",
  feature_lookup: "Checking features",
  find_similar_tickets: "Checking similar tickets",
  my_tickets: "Looking up your tickets",
  draft_ticket: "Preparing a draft",
  update_draft: "Updating the draft",
  escalate: "Contacting a maintainer",
}[name] || "Working");

const TextPart = ({ part }) => <AssistantText text={part.text} />;
TextPart.propTypes = {
  part: PropTypes.shape({ text: PropTypes.string.isRequired }).isRequired,
};

export const SourcesPart = ({ part }) => {
  const [expanded, setExpanded] = useState(false);
  const listId = useId();
  const items = Array.isArray(part.items) ? part.items : [];
  if (!items.length) return null;
  return (
    <div className="support-mono mt-3">
      <button
        className="min-h-11 text-left text-xs text-[var(--sc-text-muted)] hover:text-[var(--sc-text)]"
        onClick={() => setExpanded((value) => !value)}
        aria-expanded={expanded}
        aria-controls={listId}
      >
        <span aria-hidden="true">{expanded ? "▾" : "▸"} </span>sources ({items.length})
      </button>
        <ul id={listId} hidden={!expanded} className="space-y-2 text-xs">
          {items.map((item, index) => (
            <li key={`${item.doc_id}-${item.version}-${index}`}>
              <span className="mr-2 text-[var(--sc-text-muted)]">[{index + 1}]</span>
              <span className="text-[var(--sc-link)]">{item.title}</span>
            </li>
          ))}
        </ul>
    </div>
  );
};
SourcesPart.propTypes = {
  part: PropTypes.shape({
    items: PropTypes.arrayOf(PropTypes.object),
  }).isRequired,
};

const ToolStatusPart = ({ part }) => (
  <p className={`support-mono mt-2 text-xs ${part.status === "finished" ? "text-[var(--sc-ok)]" : "text-[var(--sc-warn)]"}`} role="status">
    {part.status === "finished"
      ? <span aria-hidden="true">✓ </span>
      : <><span className="support-spinner" aria-hidden="true" />{" "}</>}
    <span>{toolStatusText(part.name)}</span>{part.status === "finished" ? "" : "…"}
  </p>
);
ToolStatusPart.propTypes = {
  part: PropTypes.shape({ name: PropTypes.string, status: PropTypes.string }).isRequired,
};

const ErrorPart = ({ part, onRetry, retryDisabled }) => (
  <div className="support-mono mt-2 text-sm text-[var(--sc-danger)]" role="alert">
    {part.code === "rate_limited" && <p className="text-[var(--sc-warn)]"><span aria-hidden="true">● </span>busy right now. Try again in a moment.</p>}
    <p><span aria-hidden="true">✕ </span>{part.message}</p>
    {part.retry && onRetry && (
      <button
        className="mt-2 min-h-11 rounded-lg px-3 text-[var(--sc-accent)] hover:text-[var(--sc-text)] disabled:cursor-not-allowed"
        disabled={retryDisabled}
        onClick={() => onRetry(part.retry)}
      >
        Retry
      </button>
    )}
  </div>
);
ErrorPart.propTypes = {
  part: PropTypes.shape({ code: PropTypes.string, message: PropTypes.string, retry: PropTypes.object }).isRequired,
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

export const AssistantParts = ({ parts, onRetry, retryDisabled, streaming = false }) => {
  const groups = [];
  parts.forEach((part) => {
    const previous = groups[groups.length - 1];
    if (part.type === "text" && previous?.type === "text") {
      previous.parts.push(part);
    } else {
      groups.push(part.type === "text" ? { type: "text", parts: [part] } : { type: "part", part });
    }
  });
  let lastTextIndex = -1;
  groups.forEach((group, index) => {
    if (group.type === "text" && group.parts.some((part) => part.text?.trim())) lastTextIndex = index;
  });

  const thinking = streaming && parts.length === 0;
  const caret = <span aria-hidden="true" className="support-caret text-[var(--sc-accent)]">▍</span>;
  return (
    <div>
      {thinking && (
        <p className="support-mono mt-2 text-xs text-[var(--sc-warn)]" role="status">
          <span className="support-spinner" aria-hidden="true" />{" "}Thinking…
        </p>
      )}
      {groups.map((group, index) => {
        if (group.type === "text") {
          if (!group.parts.some((part) => part.text?.trim())) return null;
          return (
            <div key={`text-${group.parts[0].key}`} data-testid="assistant-bubble" className="max-w-[94%] rounded-[10px] rounded-bl-[2px] border border-[var(--sc-border)] bg-[var(--sc-surface)] px-4 py-3">
              <p className="support-mono mb-2 text-xs text-[var(--sc-text-muted)]">bytesbase</p>
              {group.parts.map((part) => <TextPart key={part.key} part={part} />)}
              {streaming && index === lastTextIndex && caret}
            </div>
          );
        }
        const { part } = group;
        const entry = Object.values(MESSAGE_PART_REGISTRY).find(
          (candidate) => candidate.partType === part.type,
        );
        if (!entry || entry.future) return null;
        const Component = entry.Component;
        return <Component key={part.key} part={part} onRetry={onRetry} retryDisabled={retryDisabled} />;
      })}
      {streaming && !thinking && lastTextIndex < 0 && <div>{caret}</div>}
    </div>
  );
};

AssistantParts.propTypes = {
  parts: PropTypes.arrayOf(PropTypes.object).isRequired,
  onRetry: PropTypes.func,
  retryDisabled: PropTypes.bool,
  streaming: PropTypes.bool,
};

export const removeToolStatus = (parts) =>
  parts.filter((part) => part.type !== "tool_status");
