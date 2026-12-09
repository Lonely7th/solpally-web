/* Administrator data stays in memory. No analytics, localStorage or credential defaults. */
import { createAdminClient } from "./admin-request.js";
(() => {
  const $ = (s) => document.querySelector(s);
  const content = $("#content"),
    notice = $("#notice");
  let csrf = "",
    environment = "Production",
    days = 7,
    session,
    dirty = false,
    viewVersion = 0;
  const labels = {
    free: "免费体验",
    expired: "体验已结束",
    not_started: "尚未开始",
    lite: "轻量",
    luna: "Luna",
    plus: "Plus",
    pro: "Pro",
  };
  const errors = {
    UNAUTHENTICATED: "登录已过期，请重新登录。",
    INVALID_CREDENTIALS: "账号或密码错误。",
    RATE_LIMITED: "尝试过于频繁，请稍后重试。",
    ADMIN_CSRF_INVALID: "页面验证已过期，请刷新后重新操作。",
    ADMIN_ORIGIN_DENIED: "当前网址未获准访问管理服务。",
    INVALID_REQUEST: "请检查填写的字段。",
    STATE_CONFLICT: "资料已被修改，请刷新后重新编辑。",
    NOT_FOUND: "后台未启用或记录不存在。",
  };
  function node(tag, text, attrs = {}) {
    const e = document.createElement(tag);
    if (text !== undefined && text !== null) e.textContent = String(text);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    return e;
  }
  function msg(text = "", error = false) {
    notice.textContent = text;
    notice.className = error ? "error" : "";
    if (error) content.setAttribute("aria-busy", "false");
  }
  function ready() {
    content.setAttribute("aria-busy", "false");
    msg();
  }
  function date(n) {
    return n == null
      ? "—"
      : new Intl.DateTimeFormat("zh-CN", {
          dateStyle: "short",
          timeStyle: "short",
          timeZone: "Asia/Shanghai",
        }).format(new Date(n * 1000));
  }
  function number(n) {
    return n == null ? "无数据" : Number(n).toLocaleString("zh-CN");
  }
  const request = createAdminClient({
    getCsrfToken: () => csrf,
    errorMessages: errors,
  });
  function expired(error) {
    return error.status === 401 && error.code === "UNAUTHENTICATED";
  }
  async function api(path, body, method) {
    try {
      return await request(path, body, method);
    } catch (error) {
      if (expired(error) && !["/auth/login", "/auth/session"].includes(path)) {
        session = null;
        csrf = "";
        dirty = false;
        location.replace("/admin");
      }
      throw error;
    }
  }
  function button(text, fn, quiet = false) {
    const b = node("button", text, {
      type: "button",
      ...(quiet ? { class: "quiet" } : {}),
    });
    b.onclick = async () => {
      b.disabled = true;
      try {
        await fn();
      } catch (e) {
        msg(e.message, true);
      } finally {
        b.disabled = false;
      }
    };
    return b;
  }
  function field(title, input) {
    const l = node("label", title);
    l.append(input);
    return l;
  }
  function select(options, value) {
    const s = node("select");
    for (const [v, t] of options) s.append(node("option", t, { value: v }));
    s.value = value;
    return s;
  }
  function section(title, parent = content) {
    const e = node("section", null, { class: "panel" });
    e.append(node("h2", title));
    parent.append(e);
    return e;
  }
  function table(headers, rows) {
    const wrap = node("div", null, { class: "table-wrap" }),
      t = node("table"),
      head = node("thead"),
      tr = node("tr");
    for (const h of headers) tr.append(node("th", h, { scope: "col" }));
    head.append(tr);
    t.append(head);
    const b = node("tbody");
    for (const row of rows) {
      const r = node("tr");
      for (const v of row) {
        const td = node("td");
        td.append(
          v instanceof Node ? v : document.createTextNode(String(v ?? "—")),
        );
        r.append(td);
      }
      b.append(r);
    }
    t.append(b);
    wrap.append(t);
    if (!rows.length) wrap.append(node("p", "暂无数据", { class: "empty" }));
    return wrap;
  }
  function reset(title) {
    $("h1").textContent = title;
    document.title = title + " · Solpally Admin";
    content.replaceChildren();
    content.setAttribute("aria-busy", "true");
    msg("正在加载…");
    return ++viewVersion;
  }
  function confirmation(title, text) {
    return new Promise((resolve) => {
      const d = $("#modal");
      $("#modal-title").textContent = title;
      $("#modal-message").textContent = text;
      $("#modal-reason").value = "";
      $("#modal-error").textContent = "";
      $("#modal-cancel").onclick = () => d.close();
      $("#modal-confirm").onclick = () => {
        const reason = $("#modal-reason").value.trim();
        if (!reason) {
          $("#modal-error").textContent = "请填写操作原因。";
          return;
        }
        d.returnValue = reason;
        d.close(reason);
      };
      d.returnValue = "";
      d.onclose = () => resolve(d.returnValue || null);
      d.oncancel = () => {
        d.returnValue = "";
      };
      d.showModal();
    });
  }
  function envControl(onchange) {
    const s = select(
      [
        ["Production", "生产环境"],
        ["Sandbox", "沙盒测试"],
      ],
      environment,
    );
    s.onchange = () => {
      if (dirty && !confirm("有未保存的资料，是否放弃修改并切换环境？")) {
        s.value = environment;
        return;
      }
      dirty = false;
      environment = s.value;
      onchange().catch((e) => msg(e.message, true));
    };
    return field("数据环境", s);
  }
  async function login() {
    reset("管理员登录");
    let bootstrap = await api("/auth/bootstrap");
    let uncertain = false;
    const f = node("form", null, { class: "login" }),
      u = node("input", null, {
        autocomplete: "username",
        required: "",
        maxlength: "80",
        name: "username",
      }),
      p = node("input", null, {
        type: "password",
        autocomplete: "current-password",
        required: "",
        maxlength: "128",
        name: "password",
        "aria-label": "密码",
      });
    const pass = node("div", null, { class: "password" });
    pass.append(
      p,
      button(
        "显示",
        () => {
          p.type = p.type === "password" ? "text" : "password";
          pass.lastChild.textContent = p.type === "password" ? "显示" : "隐藏";
        },
        true,
      ),
    );
    const submit = node("button", "登录", { type: "submit" });
    const check = button("重新检查登录状态", recover, true);
    check.hidden = true;
    f.append(field("账号", u), field("密码", pass), submit, check);
    content.append(f);
    ready();
    async function recover() {
      msg("正在确认登录状态，请勿重复提交密码…");
      submit.disabled = true;
      check.disabled = true;
      try {
        session = await api("/auth/session");
        csrf = session.csrfToken;
        p.value = "";
        location.replace("/admin/overview");
      } catch (error) {
        if (expired(error)) {
          // A lost login response may have consumed the previous challenge.
          // Only prepare a fresh form after a confirmed unauthenticated response.
          try {
            bootstrap = await api("/auth/bootstrap");
            uncertain = false;
            check.hidden = true;
            submit.disabled = false;
            msg("未确认到有效登录，验证已刷新。请重新输入密码后登录。", true);
          } catch (refreshError) {
            check.hidden = false;
            msg(refreshError.message + " 请先重新检查登录状态。", true);
          }
        } else {
          check.hidden = false;
          msg(error.message + " 登录结果尚未确认，请重新检查登录状态。", true);
        }
      } finally {
        check.disabled = false;
      }
    }
    f.onsubmit = async (event) => {
      event.preventDefault();
      if (submit.disabled || uncertain) return;
      submit.disabled = true;
      submit.textContent = "正在登录…";
      msg();
      try {
        await api("/auth/login", {
          username: u.value,
          password: p.value,
          csrfToken: bootstrap.csrfToken,
        });
        p.value = "";
        location.replace("/admin/overview");
      } catch (error) {
        if (error.uncertain) {
          uncertain = true;
          p.value = "";
          submit.textContent = "正在确认登录…";
          await recover();
        } else if (error.code === "ADMIN_CSRF_INVALID") {
          uncertain = true;
          p.value = "";
          await recover();
        } else msg(error.message, true);
      } finally {
        submit.disabled = uncertain;
        submit.textContent = "登录";
      }
    };
  }
  async function overview() {
    const view = reset("数据概览");
    const filters = node("div", null, { class: "filters" });
    const d = select(
      [
        ["1", "今天"],
        ["7", "近 7 天"],
        ["30", "近 30 天"],
        ["90", "近 90 天"],
      ],
      String(days),
    );
    d.onchange = () => {
      days = Number(d.value);
      overview().catch((e) => msg(e.message, true));
    };
    filters.append(
      envControl(overview),
      field("时间范围", d),
      button("刷新", overview, true),
    );
    content.append(filters);
    const cardsTarget = node("div", null, { "data-module": "overview" });
    const trendTarget = node("div", null, { "data-module": "trends" });
    const detailsTarget = node("div");
    content.append(cardsTarget, trendTarget, detailsTarget);
    const query = `?days=${days}&environment=${environment}`;
    const state = new Map([
      ["overview", "loading"],
      ["trends", "loading"],
    ]);
    function status(key, value) {
      if (view !== viewVersion) return;
      state.set(key, value);
      const loading = [...state.values()].includes("loading");
      const failed = [...state.values()].includes("failed");
      msg(
        failed
          ? "部分数据暂未加载，可在对应模块单独重试。"
          : loading
            ? "正在加载管理数据…"
            : "",
        failed,
      );
      content.setAttribute("aria-busy", String(loading));
    }
    async function load(key, target, title, render) {
      if (view !== viewVersion) return;
      if (key === "overview") detailsTarget.replaceChildren();
      target.replaceChildren(
        node("p", `正在加载${title}…`, { role: "status", class: "muted" }),
      );
      target.setAttribute("aria-busy", "true");
      status(key, "loading");
      try {
        const data = await api(`/stats/${key}${query}`);
        if (view !== viewVersion) return;
        target.replaceChildren();
        render(data);
        status(key, "ready");
      } catch (error) {
        if (view !== viewVersion) return;
        if (key === "overview") detailsTarget.replaceChildren();
        const panel = node("section", null, { class: "panel" });
        panel.append(
          node("h2", `${title}加载失败`),
          node("p", error.message, { role: "alert" }),
          button(`重试${title}`, () => load(key, target, title, render), true),
        );
        target.replaceChildren(panel);
        status(key, "failed");
      } finally {
        target.setAttribute("aria-busy", "false");
      }
    }
    await Promise.allSettled([
      load("overview", cardsTarget, "概览", (data) =>
        renderOverview(data, cardsTarget, detailsTarget),
      ),
      load("trends", trendTarget, "趋势", (data) =>
        renderTrend(data, trendTarget),
      ),
    ]);
  }
  function renderOverview(data, cardsTarget, detailsTarget) {
    const cards = node("div", null, { class: "cards" });
    for (const [title, value] of [
      ["当前用户", data.users],
      ["新增用户", data.newUsers],
      ["活跃用户", data.activeUsers],
      ["当前付费用户", data.paidUsers],
      ["成功聊天轮次", data.completed],
      ["失败任务", data.failed],
      ["输入 Token", data.usage.prompt_tokens],
      ["输出 Token", data.usage.completion_tokens],
    ]) {
      const c = node("div", null, { class: "card" });
      c.append(
        node("p", title),
        node("strong", number(value), { class: "value" }),
      );
      cards.append(c);
    }
    cardsTarget.append(cards);
    section("用量与任务", detailsTarget).append(
      table(
        ["指标", "数值"],
        [
          ["体力消耗", number(data.usage.chargedPoints)],
          ["缓存命中输入 Token", number(data.usage.prompt_cache_hit_tokens)],
          ["缓存未命中输入 Token", number(data.usage.prompt_cache_miss_tokens)],
          ["环境未知模型调用", number(data.usage.unknownEnvironmentCalls)],
          ["用量未知调用", number(data.usage.unknownUsageCalls)],
          ["失败率", data.failureRate + "%"],
          ["处理中", data.queued],
          ["已取消", data.cancelled],
          ["停用用户", data.suspendedUsers],
          ["对话活跃用户", data.chatActiveUsers],
          ["新增付费用户", data.newPaidUsers],
        ],
      ),
    );
    section("已记录订阅交易", detailsTarget).append(
      table(
        ["币种", "状态", "交易数", "记录金额"],
        data.transactions.map((x) => [
          x.currency,
          x.revoked ? "已撤销" : "有效",
          x.count,
          x.recordedAmount ?? "金额未知",
        ]),
      ),
      node(
        "p",
        `金额按币种分列，不代表 Apple 实际结算或净收入。金额未知交易：${data.unknownAmountTransactions}。`,
        { class: "muted" },
      ),
    );
    detailsTarget.append(
      node(
        "p",
        `时间：${data.timeZone} · 更新于 ${date(data.generatedAt)} · 活跃数据自 ${date(data.activityCoverageFrom)} 起记录。账号统计不区分支付环境；聊天和计费统计按所选环境显示。`,
        { class: "muted" },
      ),
    );
  }
  function renderTrend(trend, target) {
    const panel = section("聊天趋势", target);
    const ns = "http://www.w3.org/2000/svg",
      svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 600 150");
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("class", "trend");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "每日成功聊天轮次趋势");
    const line = document.createElementNS(ns, "polyline"),
      max = Math.max(1, ...trend.items.map((x) => x.completed));
    line.setAttribute(
      "points",
      trend.items
        .map(
          (x, i) =>
            `${10 + (i * 580) / Math.max(1, trend.items.length - 1)},${140 - (x.completed / max) * 125}`,
        )
        .join(" "),
    );
    svg.append(line);
    panel.append(svg);
    const cl = node("div", null, { class: "chart-label" });
    cl.append(
      node("span", trend.items[0]?.day),
      node("span", trend.items.at(-1)?.day),
    );
    panel.append(
      cl,
      table(
        ["日期", "新增用户", "活跃用户", "成功聊天"],
        trend.items.map((x) => [
          x.day,
          number(x.newUsers),
          number(x.activeUsers),
          number(x.completed),
        ]),
      ),
    );
  }
  let searchState = {
    query: "",
    field: "name",
    status: "all",
    locale: "all",
    plan: "all",
    page: 1,
    pageSize: 20,
  };
  async function users() {
    const view = reset("用户管理");
    const form = node("form", null, { class: "filters" });
    const q = node("input", null, {
      type: "search",
      maxlength: "254",
      placeholder: "输入查询内容",
    });
    q.value = searchState.query;
    const type = select(
        [
          ["name", "昵称包含"],
          ["id", "用户 ID"],
          ["email", "Apple 邮箱精确"],
        ],
        searchState.field,
      ),
      st = select(
        [
          ["all", "全部"],
          ["active", "正常"],
          ["suspended", "停用"],
        ],
        searchState.status,
      ),
      locale = select(
        [
          ["all", "全部"],
          ["en", "英文"],
          ["zh-Hant", "繁体中文"],
          ["ja", "日文"],
        ],
        searchState.locale,
      ),
      plan = select(
        [["all", "全部"], ...Object.entries(labels)],
        searchState.plan,
      ),
      size = select(
        [
          ["20", "20 人"],
          ["50", "50 人"],
        ],
        String(searchState.pageSize),
      );
    const after = node("input", null, { type: "date" }),
      before = node("input", null, { type: "date" });
    after.value = searchState.after || "";
    before.value = searchState.before || "";
    form.append(
      envControl(async () => {
        searchState.page = 1;
        await users();
      }),
      field("查询方式", type),
      field("查询内容", q),
      field("账号状态", st),
      field("语言", locale),
      field("套餐", plan),
      field("注册起始日（上海）", after),
      field("注册截止日（上海，含当天）", before),
      field("每页", size),
    );
    const submit = node("button", "查询", { type: "submit" });
    form.append(submit);
    content.append(form);
    form.onsubmit = async (e) => {
      e.preventDefault();
      searchState = {
        query: q.value,
        field: type.value,
        status: st.value,
        locale: locale.value,
        plan: plan.value,
        page: 1,
        pageSize: Number(size.value),
        after: after.value,
        before: before.value,
      };
      try {
        await users();
      } catch (e) {
        msg(e.message, true);
      }
    };
    const { after: af, before: bf, ...params } = searchState;
    const data = await api("/users/search", {
      ...params,
      environment,
      ...(af
        ? {
            registeredAfter: Math.floor(
              new Date(af + "T00:00:00+08:00").getTime() / 1000,
            ),
          }
        : {}),
      ...(bf
        ? {
            registeredBefore:
              Math.floor(new Date(bf + "T00:00:00+08:00").getTime() / 1000) +
              86400,
          }
        : {}),
    });
    if (view !== viewVersion) return;
    content.append(
      table(
        [
          "用户",
          "昵称",
          "Apple 邮箱",
          "注册时间",
          "最近活跃",
          "状态",
          "套餐",
          "到期",
        ],
        data.items.map((u) => [
          node("a", u.id, { href: "/admin/users/" + encodeURIComponent(u.id) }),
          u.displayName || "未设置",
          u.email || "未提供",
          date(u.createdAt),
          date(u.lastActiveAt),
          u.suspendedAt ? "停用" : "正常",
          labels[u.energy.plan] || u.energy.plan,
          date(u.energy.expiresAt),
        ]),
      ),
    );
    const pager = node("div", null, { class: "actions" });
    pager.append(
      node(
        "span",
        `共 ${data.total} 人 · 第 ${data.page} / ${Math.max(1, Math.ceil(data.total / data.pageSize))} 页`,
        { class: "muted" },
      ),
    );
    const prev = button(
        "上一页",
        async () => {
          searchState.page--;
          await users();
        },
        true,
      ),
      next = button(
        "下一页",
        async () => {
          searchState.page++;
          await users();
        },
        true,
      );
    prev.disabled = data.page <= 1;
    next.disabled = data.page * data.pageSize >= data.total;
    pager.append(prev, next);
    content.append(pager);
    ready();
  }
  let characterPage = 1;
  let characterPageSize = 20;
  async function characters() {
    const view = reset("AI 人物管理");
    content.append(
      node(
        "p",
        "显示状态仅影响后续广场随机选取，不影响当前已展示角色及对话。",
        { class: "muted" },
      ),
    );
    const controls = node("div", null, { class: "filters" });
    const size = select(
      [
        ["20", "20 人"],
        ["50", "50 人"],
      ],
      String(characterPageSize),
    );
    size.setAttribute("aria-label", "每页");
    size.onchange = async () => {
      characterPageSize = Number(size.value);
      characterPage = 1;
      try {
        await characters();
      } catch (e) {
        msg(e.message, true);
      }
    };
    controls.append(field("每页", size), button("刷新", characters, true));
    content.append(controls);
    const data = await api(
      `/characters?page=${characterPage}&pageSize=${characterPageSize}`,
    );
    if (view !== viewVersion) return;
    content.append(
      table(
        ["头像", "名称", "角色 ID", "语言", "目录状态", "显示状态", "操作"],
        data.items.map((c) => {
          const avatar = c.avatarUrl
            ? node("img", null, {
                src: c.avatarUrl,
                alt: `${c.name}的头像`,
                width: "192",
                height: "192",
                loading: "lazy",
                class: "character-avatar",
                referrerpolicy: "no-referrer",
              })
            : node("span", "暂无头像");
          if (c.avatarUrl)
            avatar.onerror = () => avatar.replaceWith(node("span", "暂无头像"));
          const state = node("span", c.plazaVisible ? "显示" : "不显示");
          const action = button(
            c.plazaVisible ? "设为不显示" : "设为显示",
            async () => {
              try {
                const updated = await api(
                  `/characters/${encodeURIComponent(c.id)}/visibility`,
                  { revision: c.revision, plazaVisible: !c.plazaVisible },
                  "PATCH",
                );
                Object.assign(c, updated);
                state.textContent = c.plazaVisible ? "显示" : "不显示";
                action.textContent = c.plazaVisible ? "设为不显示" : "设为显示";
                msg("已保存，仅影响后续广场随机选取。");
              } catch (e) {
                // Refresh after an uncertain write or a stale revision before allowing another toggle.
                await characters();
                throw e;
              }
            },
            true,
          );
          return [
            avatar,
            c.name,
            c.id,
            { en: "英文", ja: "日文", "zh-Hant": "繁体中文" }[
              c.characterLanguage
            ] || c.characterLanguage,
            c.published ? "已发布" : "未发布（不参与选取）",
            state,
            action,
          ];
        }),
      ),
    );
    const pager = node("div", null, { class: "actions" });
    const prev = button(
      "上一页",
      async () => {
        characterPage--;
        await characters();
      },
      true,
    );
    const next = button(
      "下一页",
      async () => {
        characterPage++;
        await characters();
      },
      true,
    );
    prev.disabled = data.page <= 1;
    next.disabled = data.page * data.pageSize >= data.total;
    pager.append(
      node(
        "span",
        `共 ${data.total} 人 · 第 ${data.page} / ${Math.max(1, Math.ceil(data.total / data.pageSize))} 页`,
      ),
      prev,
      next,
    );
    content.append(pager);
    ready();
  }
  async function detail(id) {
    const view = reset("用户详情");
    const filters = node("div", null, { class: "filters" });
    filters.append(
      node("a", "← 返回用户列表", { href: "/admin/users" }),
      envControl(() => detail(id)),
    );
    content.append(filters);
    const u = await api(
        `/users/${encodeURIComponent(id)}?environment=${environment}`,
      ),
      audits = await api(`/users/${encodeURIComponent(id)}/audit`);
    if (view !== viewVersion) return;
    const base = section("账号信息"),
      dl = node("dl");
    for (const [k, v] of [
      ["用户 ID", u.id],
      ["注册时间", date(u.createdAt)],
      ["最近活跃", date(u.lastActiveAt)],
      ["账号状态", u.suspendedAt ? "已停用" : "正常"],
      ["Apple 邮箱", u.email || "未提供"],
    ])
      dl.append(node("dt", k), node("dd", v));
    base.append(
      dl,
      button(
        "查看完整邮箱",
        async () => {
          const r = await api(
            `/users/${encodeURIComponent(id)}/reveal-email`,
            {},
          );
          dl.lastChild.textContent = r.email || "未提供";
        },
        true,
      ),
    );
    if (u.suspendedAt) base.append(node("p", "停用原因：" + u.suspendedReason));
    base.append(
      button(
        u.suspendedAt ? "恢复账号" : "停用账号",
        async () => {
          const reason = await confirmation(
            u.suspendedAt ? "恢复账号" : "停用账号",
            u.suspendedAt
              ? "恢复后用户需要重新登录。"
              : "将撤销登录并取消待发送消息。此操作不会取消 Apple 订阅，也不会停止 Apple 扣费。",
          );
          if (!reason) return;
          await api(`/users/${encodeURIComponent(id)}/status`, {
            revision: u.revision,
            suspended: !u.suspendedAt,
            reason,
          });
          await detail(id);
          msg("账号状态已更新。");
        },
        true,
      ),
    );
    const form = node("form", null, { class: "form-grid" }),
      inputs = {};
    for (const [k, title, max] of [
      ["displayName", "昵称", 30],
      ["age", "年龄", 3],
      ["persona", "个人介绍", 100],
      ["timeZone", "IANA 时区", 100],
    ]) {
      const input = node(k === "persona" ? "textarea" : "input", null, {
        maxlength: String(max),
        ...(k === "age" ? { type: "number", min: "1", max: "120" } : {}),
      });
      input.value = u.profile[k] ?? "";
      inputs[k] = input;
      form.append(field(title, input));
    }
    for (const [k, title, opts] of [
      [
        "gender",
        "性别",
        [
          ["", "未设置"],
          ["female", "女"],
          ["male", "男"],
        ],
      ],
      [
        "uiLocaleMode",
        "语言模式",
        [
          ["system", "跟随系统"],
          ["manual", "手动"],
        ],
      ],
      [
        "uiLocale",
        "界面语言",
        [
          ["en", "英文"],
          ["zh-Hant", "繁体中文"],
          ["ja", "日文"],
        ],
      ],
    ]) {
      inputs[k] = select(opts, u.profile[k] ?? "");
      form.append(field(title, inputs[k]));
    }
    const save = node("button", "保存资料", { type: "submit" });
    form.append(save);
    form.oninput = () => {
      dirty = true;
    };
    form.onsubmit = async (e) => {
      e.preventDefault();
      const changes = {};
      for (const [k, input] of Object.entries(inputs)) {
        const v =
          k === "age"
            ? input.value === ""
              ? null
              : Number(input.value)
            : k === "gender"
              ? input.value || null
              : input.value;
        if (v !== (u.profile[k] ?? (k === "age" || k === "gender" ? null : "")))
          changes[k] = v;
      }
      if (!Object.keys(changes).length) {
        msg("没有需要保存的修改。");
        dirty = false;
        return;
      }
      const reason = await confirmation(
        "保存用户资料",
        "将保存变更字段，并记录操作原因。请勿在原因中填写聊天正文或敏感资料。",
      );
      if (!reason) return;
      save.disabled = true;
      try {
        await api(
          `/users/${encodeURIComponent(id)}/profile`,
          { revision: u.revision, changes, reason },
          "PATCH",
        );
        dirty = false;
        await detail(id);
        msg("用户资料已保存。");
      } catch (e) {
        msg(e.message, true);
      } finally {
        save.disabled = false;
      }
    };
    section("编辑资料").append(form);
    section("当前体力与权益").append(
      table(
        ["指标", "数值"],
        [
          ["套餐", labels[u.energy.plan] || u.energy.plan],
          ["剩余体力", u.energy.percent + "%"],
          ["当前额度", number(u.energy.dailyPoints)],
          ["已消耗", number(u.energy.usedPoints)],
          ["预占", number(u.energy.reservedPoints)],
          ["下次重置", date(u.energy.nextResetAt)],
          ["订阅到期", date(u.energy.expiresAt)],
          ["自动续订", u.energy.autoRenew ? "开启" : "关闭"],
        ],
      ),
    );
    section("已核验订阅记录").append(
      table(
        ["套餐", "Apple 状态码", "到期", "自动续订", "最近核验"],
        u.subscriptions.map((s) => [
          labels[s.plan] || s.plan,
          s.status,
          date(s.expiresAt),
          s.autoRenew ? "开启" : "关闭",
          date(s.checkedAt),
        ]),
      ),
    );
    section("近 30 天使用概况").append(
      table(
        ["指标", "数值"],
        [
          ["用户发言次数", u.usage.userMessages],
          ["成功回复", u.usage.completed],
          ["失败任务", u.usage.failed],
          ["模型调用", u.usage.calls],
          ["输入 Token", number(u.usage.prompt_tokens)],
          ["输出 Token", number(u.usage.completion_tokens)],
          ["体力消耗", number(u.usage.chargedPoints)],
          ["环境未知调用", u.usage.unknownEnvironmentCalls],
        ],
      ),
    );
    section("最近管理操作").append(
      table(
        ["时间（上海）", "动作", "字段", "原因"],
        audits.items.map((a) => [
          date(a.createdAt),
          a.action,
          a.fields.join("、") || "—",
          a.reason || "—",
        ]),
      ),
    );
    ready();
  }
  addEventListener("beforeunload", (e) => {
    if (dirty) {
      e.preventDefault();
      e.returnValue = "";
    }
  });
  $("#logout").onclick = async () => {
    try {
      await api("/auth/logout", {});
      dirty = false;
      location.replace("/admin");
    } catch (e) {
      msg(e.message, true);
    }
  };
  async function main() {
    try {
      session = await api("/auth/session");
      csrf = session.csrfToken;
    } catch (e) {
      if (!expired(e)) throw e;
      if (location.pathname !== "/admin" && location.pathname !== "/admin/") {
        location.replace("/admin");
        return;
      }
      await login();
      return;
    }
    if (location.pathname === "/admin" || location.pathname === "/admin/") {
      location.replace("/admin/overview");
      return;
    }
    $("#nav").hidden = false;
    $("#session").hidden = false;
    $("#expires").textContent =
      "登录有效至 " + date(session.expiresAt) + "（上海）";
    for (const a of $("#nav").querySelectorAll("a"))
      if (location.pathname.startsWith(a.getAttribute("href")))
        a.setAttribute("aria-current", "page");
    if (location.pathname === "/admin/overview") await overview();
    else if (location.pathname === "/admin/users") await users();
    else if (location.pathname === "/admin/characters") await characters();
    else {
      const m = location.pathname.match(/^\/admin\/users\/([a-f0-9-]{36})$/);
      if (m) await detail(m[1]);
      else throw new Error("管理页面不存在。");
    }
  }
  function startupError(error) {
    content.setAttribute("aria-busy", "false");
    msg(error.message, true);
    const panel = node("section", null, { class: "panel" });
    panel.append(
      node("p", "暂时无法确认管理会话。请重试连接，无需重新输入账号密码。"),
      button(
        "重试连接",
        async () => {
          panel.remove();
          msg("正在连接管理服务…");
          try {
            await main();
          } catch (error) {
            startupError(error);
          }
        },
        true,
      ),
    );
    content.append(panel);
  }
  main().catch(startupError);
})();
