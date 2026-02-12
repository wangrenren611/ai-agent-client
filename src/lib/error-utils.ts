const GENERIC_MESSAGE_PATTERNS: RegExp[] = [
  /^执行失败[。.!]?$/u,
  /^执行失败，请查看日志并重试[。.!]?$/u,
  /^任务失败[。.!]?$/u,
  /^failed[。.!]?$/iu,
  /^error[。.!]?$/iu,
];

function isGenericMessage(message: string): boolean {
  const trimmed = message.trim();
  if (!trimmed) {
    return true;
  }
  return GENERIC_MESSAGE_PATTERNS.some((pattern) => pattern.test(trimmed));
}

function safeStringify(value: unknown): string | null {
  try {
    const serialized = JSON.stringify(value);
    if (!serialized || serialized === "{}" || serialized === "[]") {
      return null;
    }
    return serialized;
  } catch {
    return null;
  }
}

function collectObjectDetails(errorObject: Record<string, unknown>): string[] {
  const details: string[] = [];
  const ctor =
    (errorObject.constructor as { name?: string } | undefined)?.name ?? "UnknownObject";
  const keys = Object.getOwnPropertyNames(errorObject);
  details.push(`ctor=${ctor}`);
  details.push(`keys=${keys.join(",") || "none"}`);

  if (keys.length > 0) {
    const picked: Record<string, unknown> = {};
    for (const key of keys.slice(0, 8)) {
      try {
        picked[key] = errorObject[key];
      } catch {
        picked[key] = "[unreadable]";
      }
    }
    const serialized = safeStringify(picked);
    if (serialized) {
      details.push(`data=${serialized}`);
    }
  }

  return details;
}

export function formatRuntimeError(error: unknown, fallback: string): string {
  const details: string[] = [];
  let message = "";

  if (typeof error === "string") {
    message = error.trim();
    if (message) {
      details.push(`raw=${message}`);
    }
  } else if (error instanceof Error) {
    message = error.message.trim();
    if (error.name && error.name !== "Error") {
      details.push(`name=${error.name}`);
    }
    const stackLine = error.stack?.split("\n")[1]?.trim();
    if (stackLine) {
      details.push(`stack=${stackLine}`);
    }
    const serialized = safeStringify(error);
    if (serialized) {
      details.push(`error=${serialized}`);
    }
  } else if (error && typeof error === "object") {
    const objectError = error as Record<string, unknown>;
    const maybeMessage = objectError.message;
    if (typeof maybeMessage === "string" && maybeMessage.trim()) {
      message = maybeMessage.trim();
    }
    details.push(...collectObjectDetails(objectError));
  } else if (error != null) {
    details.push(`value=${String(error)}`);
  } else {
    details.push(`value=${String(error)}`);
  }

  const effectiveMessage = message || fallback;
  const shouldAttachDetails = !message || isGenericMessage(message);
  if (!shouldAttachDetails || details.length === 0) {
    return effectiveMessage;
  }
  return `${effectiveMessage} (${details.join("; ")})`;
}
