import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, within } from "@testing-library/react";
import AssistantText from "./AssistantText";

const fixture1 = "To bookmark a post for later reading:\n\n1. Open the post you want to keep.  \n2. Click the **“Save”** control on the post – this adds the post to your bookmarks (click it again to remove the bookmark).  \n3. When you want to view your saved posts, select **“Bookmark”** in the navigation bar and choose the **“Posts”** tab on the **My Bookmarks** page.  \n\nYour bookmarks are personal to your signed‑in account and are not shared with other members.";
const fixture2 = "1. Open the navigation menu and click **Analytics**.  \n2. Scroll down to the **“Top 10 Contributors”** section.\n\n*Only users with the **admin** role can access the institution‑level Analytics dashboard.*";

afterEach(cleanup);

describe("assistant answer text", () => {
  it("renders paragraphs, ordered list items, bold text and line breaks", () => {
    const { container } = render(<AssistantText text={fixture1} />);
    const paragraphs = container.querySelectorAll("p");
    const items = container.querySelectorAll("ol > li");
    expect(paragraphs).toHaveLength(2);
    expect(paragraphs[0]).toHaveTextContent("To bookmark a post for later reading:");
    expect(paragraphs[1]).toHaveTextContent("Your bookmarks are personal");
    expect(items).toHaveLength(3);
    expect(within(items[1]).getByText("“Save”").tagName).toBe("STRONG");
    expect([...items[2].querySelectorAll("strong")].map((element) => element.textContent))
      .toEqual(["“Bookmark”", "“Posts”", "My Bookmarks"]);
    expect(container.querySelectorAll("li > br")).toHaveLength(3);
  });

  it("supports italic with nested bold and bold with nested italic", () => {
    const { container, rerender } = render(<AssistantText text={fixture2} />);
    expect(container.querySelectorAll("ol > li")).toHaveLength(2);
    expect(container.querySelector("p > em > strong")).toHaveTextContent("admin");
    rerender(<AssistantText text="**Bold with *italic* inside**" />);
    expect(container.querySelector("p > strong > em")).toHaveTextContent("italic");
  });

  it("renders both unordered list markers and single newlines", () => {
    const { container } = render(<AssistantText text={"First\nSecond  \nThird\n\n- **One**\n* *Two*"} />);
    expect(container.querySelectorAll("p > br")).toHaveLength(2);
    expect(container.querySelectorAll("ul > li")).toHaveLength(2);
    expect(container.querySelector("li > strong")).toHaveTextContent("One");
    expect(container.querySelector("li > em")).toHaveTextContent("Two");
  });

  it("preserves numbering across blank lines and continuation paragraphs", () => {
    const { container, rerender } = render(<AssistantText text={"1. A\n\n2. B"} />);
    expect([...container.querySelectorAll("ol")].map((element) => element.getAttribute("start")))
      .toEqual(["1", "2"]);
    rerender(<AssistantText text={"1. A\n   detail line\n2. B"} />);
    expect([...container.querySelectorAll("ol")].map((element) => element.getAttribute("start")))
      .toEqual(["1", "2"]);
    expect(container.querySelector("p")).toHaveTextContent("detail line");
  });

  it("flattens markers indented by up to three spaces but leaves four-space lines as text", () => {
    const { container } = render(<AssistantText text={"- top\n   - sub\n    - four spaces\n   2. step\n    3. not a list"} />);
    expect([...container.querySelectorAll("ul > li")].map((item) => item.textContent))
      .toEqual(["top", "sub"]);
    expect(container.querySelector("ol")).toHaveAttribute("start", "2");
    expect(container.querySelector("ol > li")).toHaveTextContent("step");
    expect([...container.querySelectorAll("p")].map((paragraph) => paragraph.textContent))
      .toEqual(["    - four spaces", "    3. not a list"]);
  });

  it.each([
    ["0", null],
    ["0002", "2"],
    ["1", "1"],
    ["9999", "9999"],
    ["10000", null],
    ["999999999999999999999999", null],
  ])("uses a safe ordered-list start for %s", (number, expected) => {
    const { container } = render(<AssistantText text={`${number}. item`} />);
    const list = container.querySelector("ol");
    expect(list.getAttribute("start")).toBe(expected);
  });

  it("keeps unsupported and unsafe syntax as text without unsafe elements or attributes", () => {
    const text = [
      '<script>alert("x")</script>',
      '<img onerror=alert(1)>',
      "[unsafe](javascript:alert(1))",
      "[*link*](https://example.invalid)",
      "![image](https://example.invalid/image)",
      "# **Heading**",
      "`**code**`",
      "> **quote**",
      "| **table** | cell |",
      "**Header** | Value",
      "--- | ---",
      "**Row** | Value",
    ].join("\n");
    const { container } = render(<AssistantText text={text} />);
    expect(container.textContent).toBe(text.replaceAll("\n", ""));
    expect(container.querySelectorAll("script, img, a, h1, blockquote, table, code, strong, em")).toHaveLength(0);
    expect(container.querySelectorAll("[href], [src]")).toHaveLength(0);
    const list = render(<AssistantText text={'2. <img onerror=alert(1)> [unsafe](javascript:alert(1))'} />);
    expect(list.container.querySelector("ol")).toHaveAttribute("start", "2");
    for (const element of [...container.querySelectorAll("*"), ...list.container.querySelectorAll("*")]) {
      expect(["P", "BR", "STRONG", "EM", "UL", "OL", "LI"]).toContain(element.tagName);
      for (const attribute of element.attributes) {
        expect(attribute.name === "class" || (element.tagName === "OL" && attribute.name === "start")).toBe(true);
      }
    }
  });

  it("renders incomplete markers literally and formats them once closed", () => {
    const { container, rerender } = render(<AssistantText text="**" />);
    expect(container.textContent).toBe("**");
    rerender(<AssistantText text="*unfinished" />);
    expect(container.textContent).toBe("*unfinished");
    expect(container.querySelector("em")).toBeNull();
    rerender(<AssistantText text="*unfinished*" />);
    expect(container.querySelector("em")).toHaveTextContent("unfinished");
    rerender(<AssistantText text="1." />);
    expect(container.textContent).toBe("1.");
    expect(container.querySelector("ol")).toBeNull();
  });

  it("matches the complete DOM when streamed one character at a time", () => {
    const { container, rerender } = render(<AssistantText text="" />);
    let text = "";
    for (const character of fixture1) {
      text += character;
      expect(() => rerender(<AssistantText text={text} />)).not.toThrow();
    }
    const streamed = container.innerHTML;
    const complete = render(<AssistantText text={fixture1} />);
    expect(streamed).toBe(complete.container.innerHTML);
  });

  it.each(["", " \n  \t"])("renders no elements for empty or whitespace-only text", (text) => {
    const { container } = render(<AssistantText text={text} />);
    expect(container).toBeEmptyDOMElement();
  });
});
