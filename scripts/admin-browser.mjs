// Optional browser QA: point PLAYWRIGHT_MODULE_PATH to an installed @playwright/test.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFile, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { buildSite } from "./build.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require(
  process.env.PLAYWRIGHT_MODULE_PATH || "@playwright/test",
);
const outputDir = await mkdtemp(path.join(tmpdir(), "solpally-admin-browser-"));
await buildSite({ outputDir, sync: false });
const config = JSON.parse(
  await readFile(new URL("../vercel.json", import.meta.url), "utf8"),
);
const csp = config.headers
  .flatMap((x) => x.headers)
  .find((x) => x.key === "Content-Security-Policy").value;
let cacheFixture = null;
const server = createServer(async (req, res) => {
  try {
    if (
      cacheFixture &&
      (req.url.startsWith("/admin-api/") ||
        req.url.startsWith("/public/assets/"))
    ) {
      const url = new URL(req.url, "http://localhost");
      if (url.pathname.startsWith("/public/assets/")) {
        cacheFixture.loads++;
        res.writeHead(200, {
          "content-type": "image/png",
          "cache-control": "public, max-age=86400",
          "cdn-cache-control": "no-store",
        });
        res.end(
          Buffer.from(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2ioAAAAASUVORK5CYII=",
            "base64",
          ),
        );
        return;
      }
      res.writeHead(200, {
        "content-type": "application/json",
        "cache-control": "private, no-store",
      });
      res.end(
        JSON.stringify(
          url.pathname.endsWith("/auth/session")
            ? auth
            : {
                items: [
                  {
                    id: "cache-person",
                    name: "缓存人物",
                    characterLanguage: "en",
                    published: true,
                    plazaVisible: true,
                    revision: 0,
                    avatarVersion: cacheFixture.version,
                    avatarUrl: `${base}/public/assets/avatar?v=${cacheFixture.version}`,
                  },
                ],
                total: 1,
                page: 1,
                pageSize: 20,
              },
        ),
      );
      return;
    }
    let name = decodeURIComponent(
      new URL(req.url, "http://localhost").pathname,
    );
    if (/^\/admin\/users\/[a-f0-9-]{36}$/.test(name))
      name = "/admin/user-detail";
    const file = path.resolve(
      outputDir,
      "." + name + (path.extname(name) ? "" : ".html"),
    );
    if (!file.startsWith(outputDir + path.sep)) throw Error("invalid path");
    const body = await readFile(file);
    res.writeHead(200, {
      "content-type":
        {
          ".html": "text/html;charset=utf-8",
          ".js": "text/javascript;charset=utf-8",
          ".css": "text/css",
        }[path.extname(file)] || "application/octet-stream",
      "content-security-policy": csp,
    });
    res.end(body);
  } catch {
    res.writeHead(404).end("not found");
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch(
  process.env.ADMIN_BROWSER_EXECUTABLE
    ? { executablePath: process.env.ADMIN_BROWSER_EXECUTABLE }
    : {},
);
const stats = {
  users: 11,
  newUsers: 1,
  activeUsers: 1,
  paidUsers: 0,
  completed: 3,
  failed: 0,
  queued: 0,
  cancelled: 0,
  failureRate: 0,
  suspendedUsers: 0,
  chatActiveUsers: 1,
  newPaidUsers: 0,
  usage: {
    prompt_tokens: 12,
    completion_tokens: 3,
    chargedPoints: 24,
    prompt_cache_hit_tokens: 0,
    prompt_cache_miss_tokens: 12,
    unknownEnvironmentCalls: 0,
    unknownUsageCalls: 0,
  },
  transactions: [],
  unknownAmountTransactions: 0,
  generatedAt: 1796430000,
  activityCoverageFrom: 1796430000,
  timeZone: "Asia/Shanghai",
};
const trend = {
  items: [{ day: "2026-12-05", newUsers: 1, activeUsers: 1, completed: 3 }],
};
const auth = {
  adminId: "test-admin",
  expiresAt: 1797030000,
  csrfToken: "test-csrf",
};
const json = (value) => ({
  status: 200,
  contentType: "application/json",
  body: JSON.stringify(value),
});
const gateway = {
  status: 502,
  contentType: "text/html",
  body: "<html>Bad Gateway</html>",
  headers: { "x-vercel-id": "browser-test-trace" },
};
const unauth = {
  status: 401,
  contentType: "application/json",
  body: JSON.stringify({ error: { code: "UNAUTHENTICATED" } }),
};
let checks = 0;
async function scenario(name, handler, verify, route = "/admin/overview") {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const errors = [],
    calls = [];
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await context.route(
    "https://open.aibusgo.com:8467/public/assets/**",
    async (r) => {
      calls.push(new URL(r.request().url()).pathname);
      await r.fulfill({
        status: 200,
        contentType: "image/png",
        body: Buffer.from(
          "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2ioAAAAASUVORK5CYII=",
          "base64",
        ),
      });
    },
  );
  await context.route("**/admin-api/**", async (r) => {
    const p = new URL(r.request().url()).pathname.replace("/admin-api", "");
    calls.push(p);
    const value = await handler(p, calls, r.request());
    await r.fulfill(
      value ||
        json(
          p === "/auth/session"
            ? auth
            : p === "/stats/overview"
              ? stats
              : p === "/stats/trends"
                ? trend
                : p === "/auth/bootstrap"
                  ? { csrfToken: "pre-test" }
                  : {},
        ),
    );
  });
  try {
    await page.goto(base + route);
    await verify(page, calls);
    assert.deepEqual(errors, []);
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth + 1,
      ),
      false,
    );
    checks++;
    console.log("PASS", name);
  } finally {
    await context.close();
  }
}
const waitCards = (p) =>
  p.locator('[data-module="overview"] .card').first().waitFor();
const count = (calls, p) => calls.filter((x) => x === p).length;
const fillLogin = async (p) => {
  await p.getByLabel("账号", { exact: true }).fill("test-admin");
  await p.getByLabel("密码", { exact: true }).fill("test-only-password");
  await p.getByRole("button", { name: "登录", exact: true }).click();
};
try {
  // Routing/interception disables Chromium's HTTP cache. Use a real HTTP server
  // and a separate un-intercepted context to verify repeat visits transfer no image.
  cacheFixture = { version: "version-1", loads: 0 };
  const cacheContext = await browser.newContext();
  try {
    const p = await cacheContext.newPage();
    const waitAvatar = async () => {
      await p.locator(".character-avatar").waitFor();
      await p.waitForFunction(() => {
        const img = document.querySelector(".character-avatar");
        return img?.complete && img.naturalWidth > 0;
      });
    };
    await p.goto(base + "/admin/characters");
    await waitAvatar();
    assert.equal(cacheFixture.loads, 1);
    await p.getByRole("button", { name: "刷新", exact: true }).click();
    await waitAvatar();
    assert.equal(cacheFixture.loads, 1);
    await p.reload();
    await waitAvatar();
    assert.equal(cacheFixture.loads, 1);
    cacheFixture.version = "version-2";
    await p.getByRole("button", { name: "刷新", exact: true }).click();
    await p.waitForFunction(() =>
      document.querySelector(".character-avatar")?.src.endsWith("v=version-2"),
    );
    await waitAvatar();
    assert.equal(cacheFixture.loads, 2);
    checks++;
    console.log(
      "PASS avatar browser cache reused across refresh and reload; new version downloads once",
    );
  } finally {
    cacheFixture = null;
    await cacheContext.close();
  }
  const people = Array.from({ length: 21 }, (_, i) => ({
    id: `person-${i}`,
    name: `测试人物 ${i}`,
    characterLanguage: "en",
    published: i !== 0,
    avatarUrl: `https://open.aibusgo.com:8467/public/assets/person-${i}?v=content-digest`,
    plazaVisible: true,
    revision: 0,
  }));
  let conflict = false;
  await scenario(
    "character pagination, visibility toggle and stale revision recovery",
    (p, calls, request) => {
      if (p === "/characters") {
        const query = new URL(request.url()).searchParams;
        const page = Number(query.get("page"));
        const size = Number(query.get("pageSize"));
        return json({
          items: people.slice((page - 1) * size, page * size),
          total: people.length,
          page,
          pageSize: size,
        });
      }
      if (p.endsWith("/avatar")) return { status: 404, body: "" };
      if (p.endsWith("/visibility")) {
        const body = request.postDataJSON();
        assert.equal(request.method(), "PATCH");
        assert.equal(request.headers()["x-csrf-token"], auth.csrfToken);
        if (conflict)
          return {
            status: 409,
            contentType: "application/json",
            body: JSON.stringify({ error: { code: "STATE_CONFLICT" } }),
          };
        const person = people.find(
          (c) => p === `/characters/${c.id}/visibility`,
        );
        assert.equal(body.revision, person.revision);
        person.plazaVisible = body.plazaVisible;
        person.revision++;
        return json(person);
      }
    },
    async (p, calls) => {
      await p.getByRole("cell", { name: "测试人物 0", exact: true }).waitFor();
      await p.waitForFunction(
        () => document.querySelector(".character-avatar")?.naturalWidth > 0,
      );
      assert(calls.includes("/public/assets/person-0"));
      assert(!calls.some((path) => /^\/characters\/[^/]+\/avatar$/.test(path)));
      assert.equal(await p.locator("tbody tr").count(), 20);
      await p.getByRole("button", { name: "下一页", exact: true }).click();
      await p.getByRole("cell", { name: "测试人物 20", exact: true }).waitFor();
      await p.getByRole("button", { name: "设为不显示", exact: true }).click();
      await p.getByRole("button", { name: "设为显示", exact: true }).waitFor();
      assert.equal(people[20].plazaVisible, false);
      conflict = true;
      await p.getByRole("button", { name: "设为显示", exact: true }).click();
      await p
        .getByText("资料已被修改，请刷新后重新编辑。", { exact: true })
        .waitFor();
      assert.equal(people[20].plazaVisible, false);
      await p.getByLabel("每页", { exact: true }).selectOption("50");
      await p.getByRole("cell", { name: "测试人物 0", exact: true }).waitFor();
      assert.equal(await p.locator("tbody tr").count(), 21);
      await p.screenshot({
        path: path.join(outputDir, "admin-characters-mobile.png"),
        fullPage: true,
      });
      console.log(
        "Character screenshot:",
        path.join(outputDir, "admin-characters-mobile.png"),
      );
    },
    "/admin/characters",
  );
  await scenario(
    "transient session 502 retries without showing login",
    (p, c) => (p === "/auth/session" && count(c, p) === 1 ? gateway : null),
    async (p, c) => {
      await waitCards(p);
      assert.equal(count(c, "/auth/session"), 2);
      assert.equal(count(c, "/auth/login"), 0);
      assert.equal(new URL(p.url()).pathname, "/admin/overview");
    },
  );
  let sessionWorks = false;
  await scenario(
    "persistent session gateway failure keeps route and offers reconnect",
    (p) => (p === "/auth/session" && !sessionWorks ? gateway : null),
    async (p, c) => {
      await p.getByRole("button", { name: "重试连接", exact: true }).waitFor();
      assert.equal(count(c, "/auth/session"), 3);
      assert.equal(await p.getByLabel("密码", { exact: true }).count(), 0);
      assert.equal(new URL(p.url()).pathname, "/admin/overview");
      sessionWorks = true;
      await p.getByRole("button", { name: "重试连接", exact: true }).click();
      await waitCards(p);
    },
  );
  let trendsWork = false;
  await scenario(
    "failed trends retain overview and retry only trends",
    (p) => (p === "/stats/trends" && !trendsWork ? gateway : null),
    async (p, c) => {
      await waitCards(p);
      await p.getByRole("button", { name: "重试趋势", exact: true }).waitFor();
      assert.equal(count(c, "/stats/overview"), 1);
      assert.equal(count(c, "/stats/trends"), 3);
      assert(
        (await p.locator('[data-module="overview"]').textContent()).includes(
          "11",
        ),
      );
      trendsWork = true;
      await p.getByRole("button", { name: "重试趋势", exact: true }).click();
      await p.getByRole("heading", { name: "聊天趋势", exact: true }).waitFor();
      assert.equal(count(c, "/stats/overview"), 1);
      assert.equal(count(c, "/stats/trends"), 4);
    },
  );
  let overviewWorks = false;
  await scenario(
    "failed overview retains trends and retry only overview",
    (p) => (p === "/stats/overview" && !overviewWorks ? gateway : null),
    async (p, c) => {
      await p.getByRole("heading", { name: "聊天趋势", exact: true }).waitFor();
      await p.getByRole("button", { name: "重试概览", exact: true }).waitFor();
      overviewWorks = true;
      await p.getByRole("button", { name: "重试概览", exact: true }).click();
      await waitCards(p);
      assert.equal(count(c, "/stats/trends"), 1);
    },
  );
  let loggedIn = false;
  await scenario(
    "uncertain login response probes session without reposting password",
    (p) => {
      if (p === "/auth/session") return loggedIn ? json(auth) : unauth;
      if (p === "/auth/login") {
        loggedIn = true;
        return gateway;
      }
    },
    async (p, c) => {
      await fillLogin(p);
      await p.waitForURL("**/admin/overview");
      await waitCards(p);
      assert.equal(count(c, "/auth/login"), 1);
    },
    "/admin",
  );
  await scenario(
    "lost login cookie refreshes challenge only after confirmed 401",
    (p) =>
      p === "/auth/session" ? unauth : p === "/auth/login" ? gateway : null,
    async (p, c) => {
      await fillLogin(p);
      await p
        .getByText("未确认到有效登录，验证已刷新。请重新输入密码后登录。", {
          exact: true,
        })
        .waitFor();
      assert.equal(count(c, "/auth/login"), 1);
      assert.equal(count(c, "/auth/bootstrap"), 2);
      assert.equal(
        await p.getByLabel("密码", { exact: true }).inputValue(),
        "",
      );
      assert.equal(
        await p.getByRole("button", { name: "登录", exact: true }).isEnabled(),
        true,
      );
    },
    "/admin",
  );
  let loginAttempted = false,
    networkRecovered = false;
  await scenario(
    "unconfirmed login blocks another submission until session check recovers",
    (p) => {
      if (p === "/auth/login") {
        loginAttempted = true;
        return gateway;
      }
      if (p === "/auth/session")
        return loginAttempted && !networkRecovered ? gateway : unauth;
    },
    async (p, c) => {
      await fillLogin(p);
      await p
        .getByRole("button", { name: "重新检查登录状态", exact: true })
        .waitFor();
      assert.equal(
        await p.getByRole("button", { name: "登录", exact: true }).isEnabled(),
        false,
      );
      assert.equal(count(c, "/auth/login"), 1);
      networkRecovered = true;
      await p
        .getByRole("button", { name: "重新检查登录状态", exact: true })
        .click();
      await p
        .getByText("未确认到有效登录，验证已刷新。请重新输入密码后登录。", {
          exact: true,
        })
        .waitFor();
      assert.equal(count(c, "/auth/login"), 1);
    },
    "/admin",
  );
  console.log(
    `Passed ${checks} browser fault-injection scenarios with production CSP and mobile layout.`,
  );
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
