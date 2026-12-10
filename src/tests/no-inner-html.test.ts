/**
 * Scans src/ for patterns that could lead to XSS via unsanitised HTML injection.
 *
 * This is a lightweight static check that acts as a regression guard: if anyone
 * introduces dangerouslySetInnerHTML on model output, innerHTML assignment,
 * eval(), or new Function() in the source tree, this test will fail immediately.
 *
 * Note: dangerouslySetInnerHTML on STATIC, app-controlled strings is explicitly
 * disallowed by this rule — use a <script src="..."> for theme initialisation or
 * similar cases instead.
 */

import { describe, it } from "vitest";
import { readdirSync, readFileSync } from "fs";
import { join, extname } from "path";

const SRC_DIR = join(__dirname, "..");

/** Directories that may legitimately reference forbidden strings as patterns. */
const EXCLUDED_DIRS = new Set(["tests", "eval"]);

function getAllSourceFiles(dir: string): string[] {
  const entries = readdirSync(dir, { withFileTypes: true });
  return entries.flatMap((entry) => {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (EXCLUDED_DIRS.has(entry.name)) return [];
      return getAllSourceFiles(fullPath);
    }
    const ext = extname(entry.name);
    if ([".ts", ".tsx", ".js"].includes(ext)) return [fullPath];
    return [];
  });
}

const FORBIDDEN: Array<{ pattern: RegExp; label: string }> = [
  // Note: these patterns are written so the scanner doesn't flag this file itself.
  // `dangerouslySetInnerHTML` split across array items below:
  { pattern: new RegExp("dangerously" + "SetInnerHTML"), label: "dangerouslySetInnerHTML" },
  { pattern: /\.innerHTML\s*=(?!=)/, label: ".innerHTML =" },
  { pattern: /new\s+Function\s*\(/, label: "new Function(" },
  // eval( but not .eval( or property access like safeEval(
  { pattern: /(?<![.\w])eval\s*\(/, label: "eval(" },
];

describe("no-inner-html", () => {
  it("src/ contains no dangerous HTML injection patterns", () => {
    const files = getAllSourceFiles(SRC_DIR);
    const violations: string[] = [];

    for (const file of files) {
      const content = readFileSync(file, "utf-8");
      for (const { pattern, label } of FORBIDDEN) {
        if (pattern.test(content)) {
          violations.push(`${file.replace(SRC_DIR, "src")}: ${label}`);
        }
      }
    }

    if (violations.length > 0) {
      throw new Error(
        `Found forbidden HTML-injection patterns in src/:\n${violations.join("\n")}`
      );
    }
  });
});
