/**
 * XSS safety test.
 *
 * Verifies that model-produced strings are always rendered as React text nodes
 * (HTML-escaped), never as raw HTML. This provides a regression guard against
 * accidental dangerouslySetInnerHTML or innerHTML usage on model output.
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
}));

import { DraftCard } from "@/components/review/DraftCard";
import { NeedsReviewCard } from "@/components/review/NeedsReviewCard";
import { ItemRow } from "@/components/ItemRow";
import type { DraftItem, NeedsReview, Item } from "@/lib/schemas";

// ---- XSS payloads ----

const XSS_PAYLOADS = [
  '<img src="x" onerror="alert(1)">',
  "<script>alert(1)</script>",
  '"><svg onload="alert(1)">',
  "javascript:alert(1)",
];

// ---- Helpers ----

function makeDraft(title: string): DraftItem {
  return {
    id: "test-id",
    type: "task",
    title,
    sourceText: title,
    captureId: "cap1",
    origin: "ai",
  };
}

function makeNeedsReview(text: string): NeedsReview {
  return { sourceText: text, reason: text };
}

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

// ---- DraftCard tests ----

describe("DraftCard — XSS safety", () => {
  for (const payload of XSS_PAYLOADS) {
    it(`renders title "${payload.slice(0, 30)}…" as escaped text`, () => {
      const draft = makeDraft(payload);
      const html = renderToStaticMarkup(
        <DraftCard
          draft={draft}
          onChange={vi.fn()}
          onAccept={vi.fn()}
          onDiscard={vi.fn()}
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

  it("renders condition text safely", () => {
    const payload = '<img src="x" onerror="alert(1)">';
    const draft: DraftItem = {
      ...makeDraft("Call doctor"),
      condition: { text: payload, status: "unresolved" },
    };
    const html = renderToStaticMarkup(
      <DraftCard
        draft={draft}
        onChange={vi.fn()}
        onAccept={vi.fn()}
        onDiscard={vi.fn()}
      />
    );
    expect(containsRawTag(html, "img")).toBe(false);
    expect(hasXssAttribute(html)).toBe(false);
    expect(html).toContain("&lt;");
  });

  it("renders dependency text safely", () => {
    const payload = "<script>alert(1)</script>";
    const draft: DraftItem = {
      ...makeDraft("Study"),
      dependency: { text: payload },
    };
    const html = renderToStaticMarkup(
      <DraftCard
        draft={draft}
        onChange={vi.fn()}
        onAccept={vi.fn()}
        onDiscard={vi.fn()}
      />
    );
    expect(containsRawTag(html, "script")).toBe(false);
  });
});

// ---- NeedsReviewCard tests ----

describe("NeedsReviewCard — XSS safety", () => {
  for (const payload of XSS_PAYLOADS) {
    it(`renders reason "${payload.slice(0, 30)}…" as escaped text`, () => {
      const entry = makeNeedsReview(payload);
      const html = renderToStaticMarkup(
        <NeedsReviewCard
          entry={entry}
          captureId="cap1"
          onAccepted={vi.fn()}
        />
      );
      expect(containsRawTag(html, "img")).toBe(false);
      expect(containsRawTag(html, "script")).toBe(false);
      expect(hasXssAttribute(html)).toBe(false);
      if (payload.includes("<")) {
        expect(html).toContain("&lt;");
      }
    });
  }
});

describe("NeedsReviewCard — suggestion XSS safety", () => {
  it("renders suggestion.startTime safely even with a malicious value", () => {
    const entry: NeedsReview = {
      sourceText: "Call at 3pm",
      reason: "Has a time but no date context",
      suggestion: {
        type: "event",
        date: "2026-12-10",
        // Hypothetically malicious startTime — in practice always "HH:mm"
        startTime: '<script>alert(1)</script>',
        uncertain: true,
      },
    };
    const html = renderToStaticMarkup(
      <NeedsReviewCard entry={entry} captureId="cap1" onAccepted={vi.fn()} />
    );
    expect(containsRawTag(html, "script")).toBe(false);
    expect(hasXssAttribute(html)).toBe(false);
    expect(html).toContain("&lt;");
  });

  it("renders 'Accept as event' button when suggestion is present", () => {
    const entry: NeedsReview = {
      sourceText: "Call at 3pm",
      reason: "Has a time but no date context",
      suggestion: {
        type: "event",
        date: "2026-12-10",
        startTime: "15:00",
        uncertain: true,
      },
    };
    const html = renderToStaticMarkup(
      <NeedsReviewCard entry={entry} captureId="cap1" onAccepted={vi.fn()} />
    );
    expect(html).toContain("Accept as event");
  });

  it("does NOT render 'Accept as event' button when suggestion is absent", () => {
    const entry: NeedsReview = {
      sourceText: "???",
      reason: "Too short to process",
    };
    const html = renderToStaticMarkup(
      <NeedsReviewCard entry={entry} captureId="cap1" onAccepted={vi.fn()} />
    );
    expect(html).not.toContain("Accept as event");
  });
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
