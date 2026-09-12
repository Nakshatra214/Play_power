import { describe, it, expect } from "vitest";
import {
  isValidUuid,
  stripHtml,
  escapeHtml,
  stripControlChars,
  sanitizeText,
  sanitizeSafeUrl,
  sanitizeSearchTerm,
  sanitizeEmail,
  sanitizePhone,
} from "@/lib/validation/sanitizer";
import { uuidParamSchema } from "@/lib/validation/schemas";

describe("Input Validation & Sanitization: sanitizer.ts", () => {
  describe("isValidUuid", () => {
    it("returns true for valid standard UUIDs", () => {
      expect(isValidUuid("123e4567-e89b-12d3-a456-426614174000")).toBe(true);
      expect(isValidUuid("c3059b04-7a13-41c4-a5e1-872f05a5a1f6")).toBe(true);
      expect(isValidUuid("00000000-0000-0000-0000-000000000000")).toBe(true);
    });

    it("returns false for non-UUID strings or SQL injection attempts", () => {
      expect(isValidUuid("")).toBe(false);
      expect(isValidUuid("not-a-uuid")).toBe(false);
      expect(isValidUuid("123e4567-e89b-12d3-a456-42661417400")).toBe(false); // short
      expect(isValidUuid("123e4567-e89b-12d3-a456-4266141740000")).toBe(false); // long
      expect(isValidUuid("123e4567-e89b-12d3-a456-42661417400g")).toBe(false); // non-hex
      expect(isValidUuid("123e4567-e89b-12d3-a456-426614174000' OR '1'='1")).toBe(false);
      expect(isValidUuid("../../etc/passwd")).toBe(false);
      expect(isValidUuid(null as unknown as string)).toBe(false);
      expect(isValidUuid(undefined as unknown as string)).toBe(false);
    });
  });

  describe("stripHtml", () => {
    it("removes basic HTML tags", () => {
      expect(stripHtml("<p>Hello <b>World</b>!</p>")).toBe("Hello World!");
      expect(stripHtml("<h1>Header</h1><div>Body content</div>")).toBe("Header Body content");
    });

    it("strips harmful script and style tags along with their contents", () => {
      expect(stripHtml("<script>alert('xss');</script>Safe text")).toBe("Safe text");
      expect(stripHtml("<style>body { display: none; }</style>Content")).toBe("Content");
      expect(stripHtml("<SCRIPT SRC='malicious.js'></SCRIPT>Allowed")).toBe("Allowed");
    });

    it("strips HTML comments", () => {
      expect(stripHtml("Visible<!-- hidden malicious comment -->Visible")).toBe("VisibleVisible");
    });

    it("decodes benign HTML entities correctly without creating tags", () => {
      expect(stripHtml("&amp; &quot; &#39; &nbsp;")).toBe("& \" '");
      expect(stripHtml("Bed &amp; Breakfast")).toBe("Bed & Breakfast");
    });

    it("handles unclosed or malformed tags gracefully", () => {
      expect(stripHtml("<img src=x onerror=alert(1)>Photo")).toBe("Photo");
      expect(stripHtml("<a href='javascript:void(0)'>Click me</a>")).toBe("Click me");
    });
  });

  describe("escapeHtml", () => {
    it("escapes all five critical HTML special characters", () => {
      expect(escapeHtml("<script>alert('XSS & more \"quotes\"');</script>")).toBe(
        "&lt;script&gt;alert(&#x27;XSS &amp; more &quot;quotes&quot;&#x27;);&lt;&#x2F;script&gt;"
      );
    });

    it("leaves regular alphanumeric text unchanged", () => {
      expect(escapeHtml("Clean alphanumeric 123 text.")).toBe("Clean alphanumeric 123 text.");
    });
  });

  describe("stripControlChars", () => {
    it("strips null bytes and non-printable ASCII control characters", () => {
      const dirty = "Null\x00byte and bell\x07 character and escape\x1B character";
      expect(stripControlChars(dirty)).toBe("Nullbyte and bell character and escape character");
    });

    it("preserves newlines and carriage returns by default", () => {
      const multiline = "Line 1\r\nLine 2\nLine 3\tTabbed";
      expect(stripControlChars(multiline)).toBe("Line 1\r\nLine 2\nLine 3\tTabbed");
    });

    it("strips newlines when allowNewlines is false", () => {
      const multiline = "Line 1\r\nLine 2\nLine 3\tTabbed";
      expect(stripControlChars(multiline, { allowNewlines: false })).toBe("Line 1Line 2Line 3Tabbed");
    });

    it("strips Unicode bidirectional override characters (Trojan Source)", () => {
      // \u202E is RIGHT-TO-LEFT OVERRIDE
      const bidi = "Normal\u202Ereversed\u202Ctext";
      expect(stripControlChars(bidi)).toBe("Normalreversedtext");
    });
  });

  describe("sanitizeText", () => {
    it("combines control char stripping, HTML stripping, and whitespace normalization", () => {
      const untrusted = "  <p>Hello \x00 <b>World!</b>   How are   you? </p>  ";
      expect(sanitizeText(untrusted)).toBe("Hello World! How are you?");
    });

    it("preserves paragraphs when allowMultiline is true", () => {
      const untrusted = "<p>First paragraph.</p>\n\n<p>Second paragraph.</p>";
      const result = sanitizeText(untrusted, { allowMultiline: true });
      expect(result).toContain("First paragraph.");
      expect(result).toContain("Second paragraph.");
    });

    it("enforces maxLength truncation when configured", () => {
      const text = "A".repeat(50);
      expect(sanitizeText(text, { maxLength: 10 })).toBe("A".repeat(10));
    });

    it("handles non-string or empty inputs", () => {
      expect(sanitizeText("")).toBe("");
      expect(sanitizeText(null as unknown as string)).toBe("");
      expect(sanitizeText(undefined as unknown as string)).toBe("");
    });
  });

  describe("sanitizeSafeUrl", () => {
    it("allows valid https and http URLs", () => {
      expect(sanitizeSafeUrl("https://example.com/avatar.jpg")).toBe("https://example.com/avatar.jpg");
      expect(sanitizeSafeUrl("http://localhost:3000/listing.png")).toBe("http://localhost:3000/listing.png");
    });

    it("strictly blocks javascript:, data:, vbscript: schemes", () => {
      expect(sanitizeSafeUrl("javascript:alert(document.cookie)")).toBeNull();
      expect(sanitizeSafeUrl("JAVASCRIPT:alert(1)")).toBeNull();
      expect(sanitizeSafeUrl("data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==")).toBeNull();
      expect(sanitizeSafeUrl("vbscript:msgbox(1)")).toBeNull();
    });

    it("rejects malformed or relative URLs", () => {
      expect(sanitizeSafeUrl("/relative/path/image.jpg")).toBeNull();
      expect(sanitizeSafeUrl("not-a-url")).toBeNull();
      expect(sanitizeSafeUrl("")).toBeNull();
      expect(sanitizeSafeUrl(null)).toBeNull();
    });
  });

  describe("sanitizeSearchTerm", () => {
    it("strips SQL ILIKE wildcards (% and _) to prevent wildcard attacks", () => {
      expect(sanitizeSearchTerm("%Goa%")).toBe("Goa");
      expect(sanitizeSearchTerm("M_mb_i")).toBe("Mmbi");
      expect(sanitizeSearchTerm("%%%")).toBe("");
    });

    it("strips quotes and backslashes", () => {
      expect(sanitizeSearchTerm("villa's \"luxury\"\\test")).toBe("villas luxurytest");
    });

    it("truncates search terms exceeding max length", () => {
      const longTerm = "a".repeat(150);
      expect(sanitizeSearchTerm(longTerm).length).toBe(100);
    });
  });

  describe("sanitizeEmail & sanitizePhone", () => {
    it("normalizes email addresses", () => {
      expect(sanitizeEmail("  USER@Example.COM  ")).toBe("user@example.com");
      expect(sanitizeEmail("  admin@playpower.com  ")).toBe("admin@playpower.com");
    });

    it("sanitizes phone numbers and rejects suspicious length", () => {
      expect(sanitizePhone("+91 98765 43210")).toBe("+91 98765 43210");
      expect(sanitizePhone("123")).toBeNull(); // too short
      expect(sanitizePhone("<script>+919876543210</script>")).toBe("+919876543210");
    });
  });

  describe("uuidParamSchema", () => {
    it("parses valid UUIDs successfully", () => {
      const uuid = "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d";
      expect(uuidParamSchema.safeParse(uuid).success).toBe(true);
    });

    it("rejects non-UUID strings with a readable error message", () => {
      const result = uuidParamSchema.safeParse("not-a-uuid");
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toMatch(/valid UUID/i);
      }
    });
  });
});
