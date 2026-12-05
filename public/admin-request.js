// Same-origin transport. Only explicitly read-only operations may be replayed.
export class AdminRequestError extends Error {
  constructor(message, details = {}) {
    super(message);
    this.name = "AdminRequestError";
    Object.assign(this, details);
  }
}

export function createAdminClient({
  fetchImpl = globalThis.fetch,
  getCsrfToken = () => "",
  errorMessages = {},
  timeoutMs = 10000,
  readRetries = 2,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
} = {}) {
  return async function request(path, body, method) {
    const verb = method || (body ? "POST" : "GET");
    const pathname = path.split("?")[0];
    const readOnly =
      verb === "GET" || (verb === "POST" && pathname === "/users/search");
    for (let attempt = 0; ; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      let error;
      try {
        const csrf = getCsrfToken();
        const response = await fetchImpl("/admin-api" + path, {
          method: verb,
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
          headers: {
            ...(body ? { "Content-Type": "application/json" } : {}),
            ...(csrf ? { "X-CSRF-Token": csrf } : {}),
          },
          ...(body ? { body: JSON.stringify(body) } : {}),
        });
        let value;
        try {
          value = await response.json();
        } catch (cause) {
          if (controller.signal.aborted) throw cause;
          // Do not display HTML error pages or guess login state from their contents.
        }
        const trace =
          value?.error?.requestId ||
          response.headers.get("x-request-id") ||
          response.headers.get("x-vercel-id");
        const valid =
          value !== null && typeof value === "object" && !Array.isArray(value);
        if (response.ok && valid) return value;
        const code = value?.error?.code || "INVALID_RESPONSE";
        const retryable = [408, 502, 503, 504].includes(response.status);
        let message;
        if (retryable)
          message = `管理服务网关暂时不可用（HTTP ${response.status}），请重试。`;
        else if (!valid)
          message = `管理服务返回了无法识别的响应（HTTP ${response.status}），请重试。`;
        else
          message =
            errorMessages[code] ||
            `操作失败（HTTP ${response.status}），请重试。`;
        if (response.status === 429)
          message += ` ${response.headers.get("Retry-After") || 60} 秒后再试。`;
        if (trace) message += `（追踪：${trace}）`;
        throw new AdminRequestError(message, {
          status: response.status,
          code,
          trace,
          retryable,
          uncertain:
            !readOnly &&
            (response.status >= 500 || response.ok || response.status === 408),
        });
      } catch (cause) {
        error =
          cause instanceof AdminRequestError
            ? cause
            : new AdminRequestError(
                controller.signal.aborted
                  ? "管理请求超时，请检查连接后重试。"
                  : "无法连接管理服务，请检查网络后重试。",
                {
                  code: controller.signal.aborted ? "TIMEOUT" : "NETWORK_ERROR",
                  status: 0,
                  retryable: true,
                  uncertain: !readOnly,
                },
              );
      } finally {
        clearTimeout(timer);
      }
      if (!readOnly || !error.retryable || attempt >= readRetries) {
        if (error.uncertain && pathname !== "/auth/login")
          error.message += " 操作结果尚未确认，请先刷新查询，避免重复操作。";
        throw error;
      }
      await sleep(500 * 2 ** attempt);
    }
  };
}
