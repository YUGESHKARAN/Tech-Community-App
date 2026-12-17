export const ACTIVE_STREAM_CONFLICT_MESSAGE =
  "This conversation is responding. Try again when it finishes.";

export class SupportApiError extends Error {
  constructor(code, message, status = null, retryAfter = null) {
    super(message || "Support request failed.");
    this.name = "SupportApiError";
    this.code = code;
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

export const readSupportError = async (data) => {
  let text;

  if (typeof data === "string") {
    text = data;
  } else if (data && typeof data.getReader === "function") {
    const reader = data.getReader();
    const decoder = new TextDecoder();
    text = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      text += decoder.decode(value, { stream: true });
    }

    text += decoder.decode();
  } else if (data && typeof data === "object") {
    return {
      code: data.error?.code || "internal",
      message: data.error?.message || "",
    };
  } else {
    text = "";
  }

  try {
    const parsed = JSON.parse(text);
    return {
      code: parsed.error?.code || "internal",
      message: parsed.error?.message || "",
    };
  } catch {
    return { code: "internal", message: "" };
  }
};

export const getErrorMessage = (error) => {
  const code = error?.response?.data?.error?.code || error?.code || "internal";
  const status = error?.response?.status ?? error?.status;

  if (status === 401 || code === "unauthorized") {
    return "Your chat session is invalid. Please try again later.";
  }
  if (error?.message === "VITE_SUPPORT_API_URL is not configured.") {
    return "Support is not configured in this environment.";
  }
  if (code === "forbidden") return "You do not have access to this.";
  if (code === "not_found") return "We could not find that.";
  if (code === "validation") return "Check the highlighted fields.";
  if (code === "conflict") return "This was changed elsewhere. Reload to see the latest.";
  if (code === "rate_limited") {
    const header = typeof error?.response?.headers?.get === "function"
      ? error.response.headers.get("Retry-After")
      : error?.response?.headers?.["retry-after"] ??
        error?.response?.headers?.["Retry-After"];
    const wait = error.retryAfter || Number(header) || null;
    return wait
      ? `You are sending messages too quickly. Try again in ${wait} seconds.`
      : "You are sending messages too quickly. Try again in a moment.";
  }
  return "Something went wrong on our side. Try again, or ask for a person.";
};
