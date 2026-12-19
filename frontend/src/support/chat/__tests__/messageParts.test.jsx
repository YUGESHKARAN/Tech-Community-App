import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cwd } from "node:process";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { AssistantParts, SourcesPart } from "../messageParts";

const styles = readFileSync(resolve(cwd(), "src", "support", "support.css"), "utf8");

afterEach(cleanup);

describe("console message parts", () => {
  it("keeps source titles collapsed until toggled and preserves non-interactive titles", () => {
    render(<SourcesPart part={{ items: [
      { title: "Guide", scope: "global", doc_id: "hidden-id", version: "v1", page: 17 },
      { title: "Handbook", scope: "tenant", doc_id: "hidden-id-2", version: "v2" },
    ] }} />);
    const toggle = screen.getByRole("button", { name: "sources (2)" });
    const list = document.getElementById(toggle.getAttribute("aria-controls"));
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(list).not.toBeVisible();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(list).toBeVisible();
    expect(within(list).getByText("Guide")).toBeInTheDocument();
    expect(within(list).getByText("Handbook")).toBeInTheDocument();
    expect(list).not.toHaveTextContent(/Platform|Your university|hidden-id|v1|17/);
    expect(within(list).queryByRole("link")).not.toBeInTheDocument();
    fireEvent.click(within(list).getByText("Guide"));
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(list).not.toBeVisible();
  });

  it("renders no source toggle when there are no sources", () => {
    const { container } = render(<SourcesPart part={{ items: [] }} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("uses the reduced-motion static spinner for the immediate Thinking status", () => {
    render(<AssistantParts parts={[]} streaming retryDisabled={false} />);
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Thinking…");
    expect(status.querySelector(".support-spinner")).toHaveAttribute("aria-hidden", "true");
    const reducedStyles = styles.slice(styles.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reducedStyles).toMatch(/\.support-spinner::before\s*\{\s*content:\s*["']●["']/);
    expect(reducedStyles).toMatch(/animation:\s*none\s*!important/);
  });

  it("only shows Thinking while streaming an empty turn", () => {
    const { rerender } = render(<AssistantParts parts={[]} retryDisabled={false} />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    rerender(<AssistantParts parts={[{ key: "text", type: "text", text: "Answer" }]} streaming retryDisabled={false} />);
    expect(screen.queryByText("Thinking…")).not.toBeInTheDocument();
    expect(screen.getByTestId("assistant-bubble").querySelector(".support-caret")).toBeInTheDocument();
    rerender(<AssistantParts parts={[{ key: "error", type: "error", message: "Failed" }]} streaming retryDisabled={false} />);
    expect(screen.queryByText("Thinking…")).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Failed");
  });

  it("keeps status glyphs decorative and defines static reduced-motion spinner and caret", () => {
    const { rerender } = render(<AssistantParts parts={[
      { key: "tool_status", type: "tool_status", name: "kb_search", status: "started" },
    ]} retryDisabled={false} onRetry={vi.fn()} />);
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Searching documentation");
    expect(status.querySelector(".support-spinner")).toHaveAttribute("aria-hidden", "true");
    expect(styles).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)/);
    const reducedStyles = styles.slice(styles.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reducedStyles).toMatch(/\.support-spinner::before\s*\{\s*content:\s*["']●["']/);
    expect(reducedStyles).toMatch(/animation:\s*none\s*!important/);
    expect(styles).toMatch(/\.support-caret\s*\{\s*animation:/);
    expect(styles).toMatch(/animation-delay:\s*-0\.35s/);
    rerender(<AssistantParts parts={[
      { key: "tool_status", type: "tool_status", name: "kb_search", status: "finished" },
    ]} retryDisabled={false} onRetry={vi.fn()} />);
    expect(screen.getByRole("status")).toHaveTextContent("✓ Searching documentation");
  });
});
