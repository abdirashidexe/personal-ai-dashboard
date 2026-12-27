/**
 * XSS safety test.
 *
 * Verifies that user-supplied strings are always rendered as React text nodes
 * (HTML-escaped), never as raw HTML. This provides a regression guard against
 * accidental dangerouslySetInnerHTML or innerHTML usage on user input.
 */

import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

// ---- Mock the database layer so components can be imported in Node ----
vi.mock("@/db/database", () => ({ db: {} }));
vi.mock("@/db/repositories/items", () => ({
  createItem: vi.fn(),
  markDone: vi.fn(),
  deleteItem: vi.fn(),
  postponeItem: vi.fn(),
  setItemStatus: vi.fn(),
  updateItem: vi.fn(),
}));

import { ItemRow } from "@/components/ItemRow";
import { TaskBoard } from "@/components/TaskBoard";
import type { Item } from "@/lib/schemas";

// ---- XSS payloads ----

const XSS_PAYLOADS = [
  '<img src="x" onerror="alert(1)">',
  "<script>alert(1)</script>",
  '"><svg onload="alert(1)">',
  "javascript:alert(1)",
];

// ---- Helpers ----

function makeItem(title: string): Item {
  return {
    id: "item-id",
    type: "task",
    title,
    status: "open",
    sourceText: title,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

/** Check for a raw (un-escaped) opening tag for a tag that OUR components never produce. */
function containsRawTag(html: string, tag: string): boolean {
  return new RegExp(`<${tag}[\\s>]`, "i").test(html);
}

/**
 * Returns true when the HTML string contains a live (unescaped) XSS attribute.
 *
 * We check for `on*=<literal-quote>` — an actual event-handler attribute.
 * Entity-encoded text like `onerror=&quot;alert(1)&quot;` does NOT match because
 * `&quot;` is not a literal `"` or `'` character.
 *
 * We also check for `javascript:` in href/src/action attributes.
 *
 * We do NOT check for raw `<svg>` because lucide-react icons legitimately use SVG.
 */
function hasXssAttribute(html: string): boolean {
  // Event-handler attribute with an actual (un-encoded) quote after the `=`
  if (/\bon\w+\s*=\s*['"]/.test(html)) return true;
  // javascript: protocol in a href/src/action attribute value
  if (/\b(?:href|src|action)\s*=\s*['"]javascript:/i.test(html)) return true;
  return false;
}

// ---- TaskBoard tests ----

describe("TaskBoard — XSS safety", () => {
  for (const payload of XSS_PAYLOADS) {
    it(`renders task and condition text "${payload.slice(0, 30)}…" as escaped text`, () => {
      const waitingTask: Item = {
        ...makeItem(payload),
        id: "waiting-id",
        condition: { text: payload, status: "unresolved" },
      };
      const html = renderToStaticMarkup(
        <TaskBoard
          todo={[{ key: "someday", label: "Someday", items: [makeItem(payload)] }]}
          waiting={[waitingTask]}
          inProgress={[]}
          doneToday={[]}
          use12h
          onEdit={vi.fn()}
        />
      );

      // No raw XSS-trigger attributes
      expect(hasXssAttribute(html)).toBe(false);
      // No raw <img> or <script> (components never render those)
      expect(containsRawTag(html, "img")).toBe(false);
      expect(containsRawTag(html, "script")).toBe(false);
      // The escaped version must be present (React escapes < as &lt;)
      if (payload.includes("<")) {
        expect(html).toContain("&lt;");
      }
    });
  }
});

// ---- ItemRow tests ----

describe("ItemRow — XSS safety", () => {
  for (const payload of XSS_PAYLOADS) {
    it(`renders item title "${payload.slice(0, 30)}…" as escaped text`, () => {
      const item = makeItem(payload);
      const html = renderToStaticMarkup(
        <ItemRow item={item} use12h showComplete={false} />
      );
      expect(containsRawTag(html, "img")).toBe(false);
      expect(containsRawTag(html, "script")).toBe(false);
      expect(hasXssAttribute(html)).toBe(false);
      if (payload.includes("<")) {
        expect(html).toContain("&lt;");
      }
    });
  }

  it("renders condition text safely in ItemRow", () => {
    const payload = '<img src="x" onerror="alert(1)">';
    const item: Item = {
      ...makeItem("Go to gym"),
      condition: { text: payload, status: "unresolved" },
    };
    const html = renderToStaticMarkup(
      <ItemRow item={item} use12h={false} showComplete />
    );
    expect(containsRawTag(html, "img")).toBe(false);
    expect(hasXssAttribute(html)).toBe(false);
  });
});
