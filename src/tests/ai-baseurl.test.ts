import { describe, it, expect } from "vitest";
import { validateBaseUrl } from "@/lib/ai/baseUrl";

describe("validateBaseUrl — accepted loopback URLs", () => {
  const accepted = [
    "http://127.0.0.1:11434",
    "http://localhost:11434",
    "http://[::1]:11434",
    "https://127.0.0.1:11434",
    "https://localhost:443",
    "http://127.0.0.1",   // no port
    "http://localhost",   // no port
  ];

  for (const url of accepted) {
    it(`accepts "${url}"`, () => {
      const result = validateBaseUrl(url);
      expect(result.ok).toBe(true);
    });
  }

  it("returns the canonicalised origin for http://localhost:11434", () => {
    const result = validateBaseUrl("http://localhost:11434");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.origin).toBe("http://localhost:11434");
  });

  it("strips trailing slash — same origin returned", () => {
    const result = validateBaseUrl("http://127.0.0.1:11434/");
    // URL with trailing slash has pathname "/", which is acceptable.
    expect(result.ok).toBe(true);
  });
});

describe("validateBaseUrl — rejected URLs", () => {
  const rejected: Array<[string, string]> = [
    ["", "empty string"],
    ["not-a-url", "non-URL string"],
    ["http://192.168.1.1:11434", "LAN address"],
    ["http://10.0.0.1:11434", "private 10.x address"],
    ["http://example.com:11434", "external hostname"],
    ["http://0.0.0.0:11434", "0.0.0.0"],
    ["ftp://127.0.0.1:11434", "wrong scheme (ftp)"],
    ["file:///home/user/model", "file: scheme"],
    ["http://127.0.0.1:11434/api", "URL with non-root path"],
    ["http://user:pass@127.0.0.1:11434", "URL with credentials"],
    ["http://127.0.0.1:11434?foo=bar", "URL with query params"],
  ];

  for (const [url, label] of rejected) {
    it(`rejects ${label}: "${url}"`, () => {
      const result = validateBaseUrl(url);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(typeof result.reason).toBe("string");
    });
  }
});
