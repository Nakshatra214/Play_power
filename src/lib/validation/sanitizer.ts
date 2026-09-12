/**
 * Core Input Sanitization & Security Cleansing Library
 *
 * Provides defensive cleansing functions to protect against:
 * 1. Stored & Reflected Cross-Site Scripting (XSS)
 * 2. Control character & null-byte injection attacks
 * 3. Unicode directionality (Bidi) spoofing attacks
 * 4. Dangerous URL scheme injection (javascript:, data:, vbscript:)
 * 5. SQL pattern & wildcard injection (% and _ in ILIKE queries)
 * 6. Malformed UUID parameter exploitation
 */

const UUID_REGEX = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

// Matches ASCII control characters except \t, \n, \r
const DANGEROUS_CONTROL_CHARS = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g;

// Matches all ASCII control characters including newlines
const ALL_CONTROL_CHARS = /[\x00-\x1F\x7F]/g;

// Matches Unicode bidirectional override & invisible formatting characters
const BIDI_AND_INVISIBLE_CHARS = /[\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;

// Matches HTML tags, doctypes, comments, and unclosed script/style blocks
const SCRIPT_REGEX = /<script\b[^>]*>[\s\S]*?<\/script>/gi;
const STYLE_REGEX = /<style\b[^>]*>[\s\S]*?<\/style>/gi;
const HTML_COMMENTS_REGEX = /<!--[\s\S]*?-->/g;
const BLOCK_TAGS_REGEX = /<\/(?:p|div|h[1-6]|li|tr|blockquote|section|article)>/gi;
const BREAK_TAGS_REGEX = /<(?:br|hr)\s*\/?>/gi;
const HTML_TAGS_REGEX = /<[^>]+>/g;

/**
 * Validates canonical UUID v4/v5 format.
 */
export function isValidUuid(id: unknown): id is string {
  if (typeof id !== "string") return false;
  return UUID_REGEX.test(id.trim());
}

/**
 * Strips HTML tags, script/style blocks, and comments from a string.
 */
export function stripHtml(input: string): string {
  if (!input || typeof input !== "string") return "";
  let text = input
    .replace(HTML_COMMENTS_REGEX, "")
    .replace(SCRIPT_REGEX, "")
    .replace(STYLE_REGEX, "")
    .replace(BLOCK_TAGS_REGEX, " ")
    .replace(BREAK_TAGS_REGEX, " ")
    .replace(HTML_TAGS_REGEX, "");

  // Safely decode benign common entities without re-introducing tag delimiters
  text = text
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ");

  return text.replace(/[ \t]+/g, " ").trim();
}

/**
 * Encodes special HTML entities to prevent HTML execution in raw contexts.
 */
export function escapeHtml(input: string): string {
  if (!input || typeof input !== "string") return "";
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;")
    .replace(/\//g, "&#x2F;");
}

/**
 * Strips ASCII control characters and dangerous Unicode directionality overrides.
 */
export function stripControlChars(
  input: string,
  options: { allowNewlines?: boolean } = {}
): string {
  if (!input || typeof input !== "string") return "";
  const allowNewlines = options.allowNewlines ?? true;
  const pattern = allowNewlines ? DANGEROUS_CONTROL_CHARS : ALL_CONTROL_CHARS;
  return input.replace(pattern, "").replace(BIDI_AND_INVISIBLE_CHARS, "");
}

/**
 * Sanitizes arbitrary user-submitted text by:
 * 1. Stripping control characters & null bytes
 * 2. Stripping HTML tags & script constructs
 * 3. Normalizing whitespace (preventing excessive blank lines or spaces)
 * 4. Trimming and truncating to optional maxLength
 */
export function sanitizeText(
  input: string | null | undefined,
  options: {
    allowMultiline?: boolean;
    maxLength?: number;
  } = {}
): string {
  if (input === null || input === undefined) return "";
  if (typeof input !== "string") return String(input);

  // 1. Remove dangerous control chars
  let cleaned = stripControlChars(input, { allowNewlines: options.allowMultiline });

  // 2. Strip HTML tags
  cleaned = stripHtml(cleaned);

  // 3. Normalize whitespace
  if (options.allowMultiline) {
    // Standardize line breaks
    cleaned = cleaned.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    // Collapse horizontal whitespace on lines
    cleaned = cleaned.replace(/[^\S\n]+/g, " ");
    // Collapse more than 2 consecutive newlines
    cleaned = cleaned.replace(/\n{3,}/g, "\n\n");
  } else {
    // Collapse all whitespace into a single space
    cleaned = cleaned.replace(/\s+/g, " ");
  }

  cleaned = cleaned.trim();

  // 4. Bounded length
  if (options.maxLength && options.maxLength > 0) {
    cleaned = cleaned.slice(0, options.maxLength);
  }

  return cleaned;
}

/**
 * Sanitizes and strictly validates external URLs.
 * Enforces http:// or https:// scheme only; rejects javascript:, data:, vbscript:, etc.
 */
export function sanitizeSafeUrl(url: string | null | undefined): string | null {
  if (!url || typeof url !== "string") return null;

  const trimmed = stripControlChars(url.trim());
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    // Check for host presence
    if (!parsed.hostname || parsed.hostname.includes(" ")) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Cleanses search destination and keyword terms:
 * Strips SQL wildcard tokens (% and _) and dangerous characters to prevent ILIKE DoS.
 */
export function sanitizeSearchTerm(term: string | null | undefined): string {
  if (!term || typeof term !== "string") return "";

  return sanitizeText(term)
    .replace(/[%_,]/g, "") // Strip SQL wildcards
    .replace(/[;'"\\]/g, "") // Strip SQL quotes and escapes
    .slice(0, 100)
    .trim();
}

/**
 * Normalizes email address to trimmed lowercase without control chars.
 */
export function sanitizeEmail(email: string | null | undefined): string {
  if (!email || typeof email !== "string") return "";
  return stripControlChars(email.trim().toLowerCase());
}

/**
 * Sanitizes phone numbers, permitting only standard international dialing characters.
 */
export function sanitizePhone(phone: string | null | undefined): string | null {
  if (!phone || typeof phone !== "string") return null;

  const stripped = stripControlChars(phone.trim());
  // Only allow digits, +, -, (, ), ., and spaces
  const sanitized = stripped.replace(/[^0-9+\-().\s]/g, "");

  // Must have between 7 and 20 valid characters, and at least 7 digits
  const digitCount = (sanitized.match(/\d/g) || []).length;
  if (digitCount < 7 || sanitized.length > 25) {
    return null;
  }

  return sanitized;
}
