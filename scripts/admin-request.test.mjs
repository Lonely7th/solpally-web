import assert from "node:assert/strict";
import { test } from "node:test";
import { createAdminClient } from "../public/admin-request.js";
const json = (value, status = 200) =>
  new Response(JSON.stringify(value), { status });
const gateway = () =>
  new Response("<html>Bad Gateway</html>", {
    status: 502,
    headers: { "x-vercel-id": "test-trace" },
  });

test("gateway responses retry reads and preserve diagnostics after bounded exhaustion", async () => {
  let calls = 0;
  const delays = [];
  const request = createAdminClient({
    fetchImpl: async () => (++calls < 3 ? gateway() : json({ ok: true })),
    sleep: async (ms) => delays.push(ms),
  });
  assert.deepEqual(await request("/stats/trends"), { ok: true });
  assert.equal(calls, 3);
  assert.deepEqual(delays, [500, 1000]);
  calls = 0;
  const failed = createAdminClient({
    fetchImpl: async () => {
      calls++;
      return gateway();
    },
    sleep: async () => {},
  });
  await assert.rejects(
    failed("/auth/session"),
    (e) =>
      e.status === 502 &&
      e.trace === "test-trace" &&
      !e.uncertain &&
      e.message.includes("502"),
  );
  assert.equal(calls, 3);
});

test("search POST is read-only; login and account writes are never automatically replayed", async () => {
  for (const [path, method, expected] of [
    ["/users/search", "POST", 3],
    ["/auth/login", "POST", 1],
    ["/users/id/profile", "PATCH", 1],
    ["/users/id/status", "POST", 1],
    ["/auth/logout", "POST", 1],
  ]) {
    let calls = 0;
    const request = createAdminClient({
      fetchImpl: async () => {
        calls++;
        return gateway();
      },
      sleep: async () => {},
    });
    await assert.rejects(
      request(path, {}, method),
      (e) => e.uncertain === (expected === 1),
    );
    assert.equal(calls, expected);
  }
});

test("timeouts and response-body timeouts abort reads; writes remain uncertain without replay", async () => {
  for (const method of ["GET", "POST"]) {
    let calls = 0;
    const request = createAdminClient({
      timeoutMs: 5,
      readRetries: 1,
      sleep: async () => {},
      fetchImpl: async (_, options) => {
        calls++;
        return {
          ok: true,
          status: 200,
          headers: new Headers(),
          json: () =>
            new Promise((_, reject) =>
              options.signal.addEventListener("abort", () =>
                reject(new DOMException("Aborted", "AbortError")),
              ),
            ),
        };
      },
    });
    await assert.rejects(
      request("/auth/login", method === "POST" ? {} : undefined, method),
      (e) => e.code === "TIMEOUT" && e.uncertain === (method === "POST"),
    );
    assert.equal(calls, method === "POST" ? 1 : 2);
  }
});

test("authentication, CSRF, validation and rate-limit errors do not retry or become network errors", async () => {
  for (const [status, code] of [
    [401, "UNAUTHENTICATED"],
    [403, "ADMIN_CSRF_INVALID"],
    [409, "STATE_CONFLICT"],
    [422, "INVALID_REQUEST"],
    [429, "RATE_LIMITED"],
  ]) {
    let calls = 0;
    const request = createAdminClient({
      fetchImpl: async () => {
        calls++;
        return json({ error: { code, requestId: "request-test" } }, status);
      },
    });
    await assert.rejects(
      request("/users/search", {}),
      (e) =>
        e.status === status && e.code === code && !e.retryable && !e.uncertain,
    );
    assert.equal(calls, 1);
  }
});

test("malformed responses never expose HTML or masquerade as confirmed session expiry", async () => {
  const request = createAdminClient({
    fetchImpl: async () =>
      new Response("<script>secret HTML</script>", { status: 401 }),
  });
  await assert.rejects(
    request("/auth/session"),
    (e) => e.code === "INVALID_RESPONSE" && !e.message.includes("secret"),
  );
});

test("same-origin credentials and CSRF accompany search retries without mutating the request body", async () => {
  const received = [];
  const request = createAdminClient({
    getCsrfToken: () => "test-csrf",
    sleep: async () => {},
    fetchImpl: async (url, options) => {
      received.push([url, options]);
      return received.length === 1 ? gateway() : json({ items: [] });
    },
  });
  await request("/users/search", { query: "test" });
  assert.equal(received.length, 2);
  for (const [url, opts] of received) {
    assert.equal(url, "/admin-api/users/search");
    assert.equal(opts.credentials, "same-origin");
    assert.equal(opts.headers["X-CSRF-Token"], "test-csrf");
    assert.equal(opts.body, '{"query":"test"}');
  }
});
