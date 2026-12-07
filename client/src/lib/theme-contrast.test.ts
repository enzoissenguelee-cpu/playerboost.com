import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const stylesheet = readFileSync(new URL("../index.css", import.meta.url), "utf8");

describe("dark theme contrast safeguards", () => {
  it("defines a dedicated high-contrast dark palette", () => {
    expect(stylesheet).toContain("html.dark {");
    expect(stylesheet).toContain("--ink: #f5f7f1");
    expect(stylesheet).toContain("--muted: #d0d8cf");
    expect(stylesheet).toContain("--line: #59675c");
    expect(stylesheet).toContain("color-scheme: dark");
  });

  it("covers forms and interactive surfaces used across the app", () => {
    expect(stylesheet).toContain("html.dark input::placeholder");
    expect(stylesheet).toContain("html.dark .message-bubble.mine");
    expect(stylesheet).toContain("html.dark .conversation-item.active");
    expect(stylesheet).toContain("html.dark .achievement-card.unlocked");
    expect(stylesheet).toContain("html.dark .challenge-panel");
  });

  it("defines cleaner light surfaces and responsive message feedback", () => {
    expect(stylesheet).toContain("color-scheme: light");
    expect(stylesheet).toContain("--paper: #f6f7f4");
    expect(stylesheet).toContain("--muted: #4f5c52");
    expect(stylesheet).toContain("html:not(.dark) .complete-button");
    expect(stylesheet).toContain("html.dark .complete-button");
    expect(stylesheet).toContain("html:not(.dark) .conversation-list");
    expect(stylesheet).toContain("@keyframes message-in");
    expect(stylesheet).toContain(".message-compose input:focus");
    expect(stylesheet).toContain(".message-search");
  });
});
