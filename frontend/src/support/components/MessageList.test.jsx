import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import MessageList from "./MessageList";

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

vi.mock("../chat/SupportChatContext", () => ({
  useSupportChat: () => state,
}));

afterEach(cleanup);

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
});
