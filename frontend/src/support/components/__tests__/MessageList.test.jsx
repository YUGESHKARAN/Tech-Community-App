import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import MessageList, { EmptyState } from "../MessageList";

const state = vi.hoisted(() => ({
  messages: [
    { id: "question", role: "user", text: "Question" },
    { id: "answer", role: "assistant", parts: [], stopped: true },
  ],
  streaming: false,
  offline: false,
  startEditing: vi.fn(),
  replaceTurn: vi.fn(),
}));

vi.mock("../../chat/SupportChatContext", () => ({
  useSupportChat: () => state,
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  state.streaming = false;
  state.messages = [
    { id: "question", role: "user", text: "Question" },
    { id: "answer", role: "assistant", parts: [], stopped: true },
  ];
});

describe("last question controls", () => {
  it("renders a responsive pencil and keeps Regenerate visible as text", () => {
    render(<MessageList />);
    const bubble = screen.getByText("Question").closest("article");
    const edit = within(bubble).getByRole("button", { name: "Edit message" });
    expect(edit.querySelector("svg")).toBeInTheDocument();
    expect(edit.textContent).toBe("");
    expect(bubble).toHaveClass("group");
    expect(edit).toHaveClass(
      "opacity-100", "lg:opacity-0", "lg:group-hover:opacity-100",
      "lg:focus-visible:opacity-100", "lg:group-focus-within:opacity-100",
      "h-11", "w-11", "lg:h-8", "lg:w-8",
    );
    const regenerate = within(bubble).getByRole("button", { name: "Regenerate" });
    expect(regenerate).toHaveTextContent("Regenerate");
    expect(regenerate).not.toHaveClass("lg:opacity-0");
  });

  it("shows icon-free starter cards and a decorative caret", () => {
    render(<EmptyState />);
    const cards = screen.getAllByRole("button");
    expect(cards.length).toBeGreaterThan(0);
    cards.forEach((card) => expect(card.querySelector("svg")).toBeNull());
    const decoration = screen.getByTestId("support-ready-box");
    expect(decoration).toHaveAttribute("aria-hidden", "true");
    expect(decoration.querySelector(".support-caret")).toHaveTextContent("▍");
  });

  it("shows a decorative caret only while the last answer is streaming", () => {
    state.streaming = true;
    state.messages[1].parts = [{ key: "text", type: "text", text: "Answer" }];
    const { rerender } = render(<MessageList />);
    const answer = screen.getByText("Stopped").closest("article");
    expect(answer.querySelector(".support-caret")).toHaveAttribute("aria-hidden", "true");
    state.streaming = false;
    rerender(<MessageList />);
    expect(answer.querySelector(".support-caret")).toBeNull();
  });

  it("shows Thinking immediately, then replaces it with tool status and streamed text", () => {
    state.streaming = true;
    state.messages[1].stopped = false;
    const { rerender } = render(<MessageList />);
    const status = screen.getByRole("status");
    const article = status.closest("article");
    expect(status).toHaveTextContent("Thinking…");
    expect(status).toHaveClass("support-mono", "text-[var(--sc-warn)]");
    expect(status.querySelector(".support-spinner")).toHaveAttribute("aria-hidden", "true");
    expect(within(article).queryByTestId("assistant-bubble")).not.toBeInTheDocument();
    expect(article.querySelector(".support-caret")).toBeNull();

    state.messages[1].parts = [
      { key: "status", type: "tool_status", name: "kb_search", status: "started" },
    ];
    rerender(<MessageList />);
    expect(screen.queryByText("Thinking…")).not.toBeInTheDocument();
    expect(within(article).getByRole("status")).toHaveTextContent("Searching documentation");
    expect(within(article).queryByTestId("assistant-bubble")).not.toBeInTheDocument();

    state.messages[1].parts.push({ key: "text", type: "text", text: "Answer" });
    rerender(<MessageList />);
    const bubble = within(article).getByTestId("assistant-bubble");
    expect(bubble).toHaveTextContent("Answer");
    expect(bubble.querySelector(".support-caret")).toHaveAttribute("aria-hidden", "true");
    expect(screen.queryByText("Thinking…")).not.toBeInTheDocument();
  });

  it("types the ready text at a fixed width and finishes once", () => {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    render(<EmptyState />);
    const box = screen.getByTestId("support-ready-box");
    const checkWidth = () => {
      const lines = box.textContent.split("\n");
      expect(lines).toHaveLength(3);
      expect(lines[1].length).toBe(lines[0].length);
      expect(lines[2].length).toBe(lines[0].length);
    };
    checkWidth();
    expect(box).not.toHaveTextContent("> support_ready");
    for (let index = 0; index < "> support_ready".length; index += 1) {
      act(() => vi.advanceTimersByTime(70));
      expect(box.textContent.split("\n")[1]).toContain(`| ${"> support_ready".slice(0, index + 1)}▍`);
      if ([0, 6, 14].includes(index)) checkWidth();
    }
    expect(box).toHaveTextContent("> support_ready");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("shows the full ready text immediately with reduced motion", () => {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", () => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    render(<EmptyState />);
    const box = screen.getByTestId("support-ready-box");
    expect(box).toHaveTextContent("> support_ready");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("renders ordered status, error and sources outside answer bubbles", () => {
    state.messages[1].parts = [
      { key: "status", type: "tool_status", name: "kb_search", status: "started" },
      { key: "text1", type: "text", text: "First answer" },
      { key: "text2", type: "text", text: "More answer" },
      { key: "error", type: "error", message: "Example error" },
      { key: "text3", type: "text", text: "Later answer" },
      { key: "sources", type: "sources", items: [{ title: "Guide", doc_id: "1", version: "1" }] },
    ];
    render(<MessageList />);
    const article = screen.getByText("First answer").closest("article");
    const [bubble, laterBubble] = within(article).getAllByTestId("assistant-bubble");
    const status = within(article).getByRole("status");
    const error = within(article).getByRole("alert");
    const sources = within(article).getByRole("button", { name: "sources (1)" });
    expect(within(article).getAllByTestId("assistant-bubble")).toHaveLength(2);
    expect(bubble).toHaveTextContent("More answer");
    expect(bubble).not.toContainElement(status);
    expect(bubble).not.toContainElement(error);
    expect(bubble).not.toContainElement(sources);
    expect(laterBubble).not.toContainElement(status);
    expect(laterBubble).not.toContainElement(error);
    expect(laterBubble).not.toContainElement(sources);
    expect(status.compareDocumentPosition(bubble) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(bubble.compareDocumentPosition(error) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(error.compareDocumentPosition(laterBubble) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(laterBubble.compareDocumentPosition(sources) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(sources);
    expect(within(article).getByText("Guide")).toBeInTheDocument();
  });

  it("shows status and a caret without a bubble until text arrives", () => {
    state.streaming = true;
    state.messages[1].stopped = false;
    state.messages[1].parts = [
      { key: "status", type: "tool_status", name: "kb_search", status: "started" },
    ];
    const { rerender } = render(<MessageList />);
    const article = screen.getByRole("status").closest("article");
    const caret = article.querySelector(".support-caret");
    expect(within(article).queryByTestId("assistant-bubble")).not.toBeInTheDocument();
    expect(within(article).queryByText("bytesbase")).not.toBeInTheDocument();
    expect(screen.getByRole("status").compareDocumentPosition(caret) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    state.messages[1].parts.push({ key: "text", type: "text", text: "Answer" });
    rerender(<MessageList />);
    const bubble = within(article).getByTestId("assistant-bubble");
    expect(bubble).toHaveTextContent("Answer");
    expect(bubble.querySelector(".support-caret")).toBeInTheDocument();
  });
});
