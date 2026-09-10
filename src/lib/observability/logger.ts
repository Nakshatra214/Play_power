const SENSITIVE_PATTERNS = [
  /Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi,
  /sk_live_[A-Za-z0-9]+/gi,
  /sk_test_[A-Za-z0-9]+/gi,
  /whsec_[A-Za-z0-9]+/gi,
  /eyJ[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+/gi, // JWT
];

function sanitizeMessage(message: unknown): unknown {
  if (typeof message === "string") {
    let sanitized = message;
    for (const pattern of SENSITIVE_PATTERNS) {
      sanitized = sanitized.replace(pattern, "[REDACTED_SECRET]");
    }
    return sanitized;
  }

  if (message instanceof Error) {
    return {
      name: message.name,
      message: sanitizeMessage(message.message),
      stack: process.env.NODE_ENV === "development" ? message.stack : undefined,
    };
  }

  if (typeof message === "object" && message !== null) {
    if (Array.isArray(message)) {
      return message.map(sanitizeMessage);
    }

    const sanitizedObj: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(message)) {
      const lowerKey = k.toLowerCase();
      if (
        lowerKey.includes("password") ||
        lowerKey.includes("token") ||
        lowerKey.includes("secret") ||
        lowerKey.includes("cookie") ||
        lowerKey.includes("authorization")
      ) {
        sanitizedObj[k] = "[REDACTED]";
      } else {
        sanitizedObj[k] = sanitizeMessage(v);
      }
    }
    return sanitizedObj;
  }

  return message;
}

export const logger = {
  info: (msg: string, ...meta: unknown[]) => {
    console.log(`[INFO] ${sanitizeMessage(msg)}`, ...meta.map(sanitizeMessage));
  },
  warn: (msg: string, ...meta: unknown[]) => {
    console.warn(`[WARN] ${sanitizeMessage(msg)}`, ...meta.map(sanitizeMessage));
  },
  error: (msg: string, ...meta: unknown[]) => {
    console.error(`[ERROR] ${sanitizeMessage(msg)}`, ...meta.map(sanitizeMessage));
  },
  debug: (msg: string, ...meta: unknown[]) => {
    if (process.env.NODE_ENV === "development") {
      console.debug(`[DEBUG] ${sanitizeMessage(msg)}`, ...meta.map(sanitizeMessage));
    }
  },
};
