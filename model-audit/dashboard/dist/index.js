/* model-audit —— dashboard 页面（无构建、无 import；一切从 window.__HERMES_PLUGIN_SDK__ 取）
 * 四个视图：audit（对账） / groups（分组统计） / perf（性能） / admin（认可管理），用普通 button 切换。
 * 展示态两层：① 自证（响应头）→ ok / mismatch / new_route；② 体证（无自证头时看 body 的 model）
 * → body_only / body_mismatch；结构性无自证的 provider（如 commandcode / opencode-go）→ no_attestation（回声=没证据）。
 * 都写在查询期算（原始记录里没有这些状态）。 */
(function () {
  "use strict";
  var SDK = window.__HERMES_PLUGIN_SDK__;
  var React = SDK.React;
  var h = React.createElement;
  var C = SDK.components;
  var NAME = "model-audit";
  var API = "/api/plugins/model-audit";
  var PAGE_SIZE = 200;
  var STATUS_TEXT = {
    ok: "✅ 一致", approved: "🟢 已认可", mismatch: "❌ 不匹配",
    new_route: "⚠️ 新路由", body_mismatch: "⚠️ 体证不同", body_only: "○ 仅体证",
    no_attestation: "◌ 无自证", no_signal: "— 无信号",
  };
  var STATUS_CLASS = {
    ok: "text-muted-foreground", approved: "text-success", mismatch: "text-destructive",
    new_route: "text-warning", body_mismatch: "text-warning", body_only: "text-muted-foreground",
    no_attestation: "text-muted-foreground", no_signal: "text-muted-foreground",
  };
  var STATUS_TIP = {
    ok: "命中内置标准（或该 alias 最常见的组合）——model 与端点都对得上",
    approved: "命中自定义认可（对内置标准的例外）",
    mismatch: "上游 model 与期望不符（❌ 不一致）",
    new_route: "model 对得上，但端点不是期望的那个（⚠️ 新路由）",
    body_mismatch: "无自证头，只有响应体里的 model，且它与请求不同族 —— 对这个 provider 可能是真信号，建议人工确认",
    body_only: "无自证头，只有响应体里的 model，与请求同族（容忍版本后缀）。对「回声型」中转（body 原样回 alias）没有鉴别力",
    no_attestation: "该 provider 结构性不发自证：响应头没有上游 model，响应体里的 model 又是请求别名回声 → 拿不到任何上游凭据，掉包无法检测（信息缺口，不是采集故障）",
    no_signal: "既没有自证头、响应体也没有 model —— 这次调用拿不到任何上游信息",
  };
  var ANOMALY = { mismatch: true, new_route: true, body_mismatch: true };
  var GROUP_LABELS = { upstream: "上游 model", alias: "请求 alias", provider: "provider",
                       endpoint: "端点", profile: "profile", status: "状态" };
  // 原生 <select> 的弹出选项会跟随元素的 background/color：深色主题下若留 bg-transparent，
  // 弹出列表可能变成"浅字白底"看不清 —— 必须显式给底色（用主题变量，不写死颜色）。
  var SELECT_STYLE = { background: "var(--color-popover)", color: "var(--color-popover-foreground)" };
  // 表格布局：插件能用的 CSS 类名只有 SPA 已编译的那部分（任意值类如 max-w-[18rem] 压根不在
  // 编译产物里 → 等于没写），所以「不换行 / 截断宽度」这类布局关键项一律用内联 style。
  var TD_STYLE = { whiteSpace: "nowrap" };
  var TITLE_STYLE = { maxWidth: "16rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };
  var TABLE_WRAP_STYLE = { overflowX: "auto", border: "1px solid var(--color-border)",
                           borderRadius: "10px", marginTop: "2px" };
  // ---- 统一的阅读样式（只用主题变量；表格布局关键项一律内联，SPA 任意值类不可用）----
  var TABLE_STYLE = { width: "100%", borderCollapse: "separate", borderSpacing: 0, fontSize: "12px" };
  var TH_STYLE = { padding: "8px 10px", fontSize: "11px", fontWeight: 600, textAlign: "left",
                   color: "var(--color-muted-foreground)", whiteSpace: "nowrap",
                   borderBottom: "1px solid var(--color-border)",
                   background: "var(--color-card)", position: "sticky", top: 0, zIndex: 1 };
  var TD2 = { padding: "8px 10px", fontSize: "12px", verticalAlign: "top", whiteSpace: "nowrap" };
  var TD_NUM = { padding: "8px 10px", fontSize: "12px", verticalAlign: "top",
                 whiteSpace: "nowrap", textAlign: "right", fontVariantNumeric: "tabular-nums" };
  var ROW_STYLE = { borderBottom: "1px solid var(--color-border)" };
  var SUBTLE = { fontSize: "10px", color: "var(--color-muted-foreground)", marginTop: "2px" };
  var PANEL = { border: "1px solid var(--color-border)", borderRadius: "10px", padding: "10px 12px" };
  var BTN = { padding: "3px 10px", borderRadius: "6px", border: "1px solid var(--color-border)",
              background: "transparent", color: "var(--color-foreground)", cursor: "pointer", fontSize: "12px" };
  var BTN_PRIMARY = { padding: "4px 12px", borderRadius: "6px", border: "1px solid transparent",
                      background: "var(--color-primary)", color: "var(--color-primary-foreground)",
                      cursor: "pointer", fontSize: "12px", fontWeight: 600 };
  var INPUT = { padding: "4px 8px", borderRadius: "6px", border: "1px solid var(--color-border)",
                background: "transparent", color: "var(--color-foreground)", fontSize: "12px", height: "28px" };
  var METRIC_COLOR = { ok: "var(--color-success)", approved: "var(--color-success)",
                       mismatch: "var(--color-destructive)", new_route: "var(--color-warning)",
                       body_mismatch: "var(--color-warning)" };
  function statusPillStyle(status) {
    var color = METRIC_COLOR[status] || "var(--color-muted-foreground)";
    return { display: "inline-flex", alignItems: "center", gap: "4px", padding: "1px 8px",
             borderRadius: "999px", fontSize: "11px", lineHeight: "18px", whiteSpace: "nowrap",
             border: "1px solid " + color, color: color };
  }
  function metricTile(label, value, status, tip) {
    var color = METRIC_COLOR[status] || "var(--color-foreground)";
    return h("div", { key: label, title: tip || "", style: Object.assign({}, PANEL, { padding: "8px 12px" }) }, [
      h("div", { key: "l", style: { fontSize: "11px", color: "var(--color-muted-foreground)",
                                    display: "flex", alignItems: "center", gap: "6px" } }, [
        h("span", { key: "d", style: { width: "6px", height: "6px", borderRadius: "999px",
                                       background: color, display: "inline-block", flex: "0 0 auto" } }),
        label,
      ]),
      h("div", { key: "v", style: { fontSize: "20px", lineHeight: "26px", marginTop: "2px",
                                    fontVariantNumeric: "tabular-nums" } }, String(value)),
    ]);
  }

  function statusClass(status) { return STATUS_CLASS[status] || "text-muted-foreground"; }

  function when(unixSeconds) {
    if (!unixSeconds) return "-";
    try { if (SDK.utils && typeof SDK.utils.timeAgo === "function") return SDK.utils.timeAgo(unixSeconds); } catch (e) {}
    return new Date(unixSeconds * 1000).toLocaleString();
  }

  function absolute(unixSeconds) {
    if (!unixSeconds) return "";
    try { return new Date(unixSeconds * 1000).toLocaleString(); } catch (e) { return ""; }
  }

  function jsonInit(method, body) {
    return { method: method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
  }

  var UI_KEY = "model-audit:ui";
  function readUiState() {
    try { return JSON.parse(sessionStorage.getItem(UI_KEY) || "{}") || {}; } catch (e) { return {}; }
  }
  function writeUiState(k, v) {
    try {
      var cur = readUiState();
      cur[k] = v;
      sessionStorage.setItem(UI_KEY, JSON.stringify(cur));
    } catch (e) { /* sessionStorage 不可用就算了 */ }
  }

  function Page() {
    var st = SDK.hooks.useState({
      view: "audit", days: 7, onlyAnomaly: false, includeNoSignal: false, offset: 0,
      profile: "", profiles: [], groupBy: "upstream", groups: [],
      loading: true, error: null, rows: [], summary: null, health: null,
      approvals: [], retention: "90", toast: null, autoRefresh: true,
      perfDays: 7, perfHours: null, perfGroup: "provider_model",
      perf: null, perfLoading: false, perfError: null,
    });
    var s = st[0];
    // 定时器 / 异步回调要读"最新"状态：闭包里的 s 只是那一次渲染的快照，会过期。
    var sRef = SDK.hooks.useRef(s);
    sRef.current = s;
    function patch(part) {
      // **必须用函数式更新**：异步回调（fetch / setInterval）常在状态已变之后才 resolve，
      // 若按当次渲染的 s 展开写回，就会把旧快照整体盖回去 —— 实测症状：自动刷新把视图弹回对账页。
      st[1](function (prev) {
        var next = {};
        for (var k in prev) { next[k] = prev[k]; }
        for (var k2 in part) { next[k2] = part[k2]; }
        return next;
      });
      for (var k3 in part) {
        if (k3 === "view" || k3 === "days" || k3 === "onlyAnomaly" ||
            k3 === "includeNoSignal" || k3 === "autoRefresh" ||
            k3 === "profile" || k3 === "groupBy") {
          writeUiState(k3, part[k3]);        // 视图/筛选持久化：组件被重挂载也不丢
        }
      }
    }

    function loadAudit(days, onlyAnomaly, includeNoSignal, offset) {
      var off = offset || 0;
      patch({ days: days, onlyAnomaly: onlyAnomaly, includeNoSignal: includeNoSignal,
              offset: off, loading: true, error: null });
      var q = "?days=" + days + "&limit=" + PAGE_SIZE + "&offset=" + off
            + (onlyAnomaly ? "&only_anomaly=1" : "")
            + (onlyAnomaly && includeNoSignal ? "&include_no_signal=1" : "")
            + (s.profile ? "&profile=" + encodeURIComponent(s.profile) : "");
      Promise.all([
        SDK.fetchJSON(API + "/rows" + q),
        SDK.fetchJSON(API + "/summary?days=" + days + "&group_by=" + s.groupBy
                      + (s.profile ? "&profile=" + encodeURIComponent(s.profile) : "")),
        SDK.fetchJSON(API + "/health"),
      ]).then(function (res) {
        var page = (res[0] && res[0].rows) || [];
        patch({ loading: false, offset: off,
                rows: off > 0 ? s.rows.concat(page) : page,
                summary: res[1], health: res[2],
                profiles: (res[1] && res[1].profiles) || [],
                groups: (res[1] && res[1].groups) || [] });
      }).catch(function (err) {
        patch({ loading: false, error: String((err && err.message) || err), rows: [] });
      });
    }

    function loadPerf(days, hours, group) {
      patch({ perfDays: days, perfHours: hours, perfGroup: group, perfLoading: true, perfError: null });
      var q = "?days=" + days + "&group=" + encodeURIComponent(group)
            + (hours ? "&hours=" + hours : "")
            + (s.profile ? "&profile=" + encodeURIComponent(s.profile) : "");
      Promise.all([SDK.fetchJSON(API + "/perf" + q)]).then(function (res) {
        patch({ perf: res[0], perfLoading: false });
      }).catch(function (e) {
        patch({ perfError: String((e && e.message) || e), perfLoading: false });   // 失败要显示，不伪装空窗
      });
    }

    function loadAdmin() {
      Promise.all([SDK.fetchJSON(API + "/approvals"), SDK.fetchJSON(API + "/settings"),
                   SDK.fetchJSON(API + "/builtin")])
        .then(function (res) {
          patch({ approvals: (res[0] && res[0].approvals) || [],
                  retention: (res[1] && res[1].retention_days) || "90",
                  builtin: (res[2] && res[2].rules) || [] });
        })
        .catch(function (err) { patch({ error: String((err && err.message) || err) }); });
    }

    function approve(row, mode) {
      var served = row.upstream_model || row.body_model;   // 体证层行没有头值 → 用 body 值当认可键
      var ep = (mode === "model") ? "" : (row.endpoint_id || "");   // 仅模型 = 端点留空（任意）
      SDK.fetchJSON(API + "/approvals", jsonInit("POST", {
        requested_model: row.requested_model, upstream_model: served, endpoint_id: ep,
        provider: row.provider || "",
        note: (mode === "model") ? "从对账页认可（仅 model，端点任意）"
              : (row.upstream_model ? "从对账页认可" : "从对账页认可（体证层，键取 body 值）"),
      })).then(function () {
        patch({ toast: "已认可（仅视图标记）：" + row.requested_model + " → " + served
                       + (ep ? " @" + ep : "（端点任意）") });
        loadAudit(s.days, s.onlyAnomaly, s.includeNoSignal, 0);
      }).catch(function (err) { patch({ toast: "认可失败：" + ((err && err.message) || err) }); });
    }

    function removeApproval(a) {
      SDK.fetchJSON(API + "/approvals/" + a.id, { method: "DELETE" }).then(function () {
        patch({ toast: "已删除认可 #" + a.id });
        loadAdmin();
      }).catch(function (err) { patch({ toast: "删除失败：" + ((err && err.message) || err) }); });
    }

    function saveRetention() {
      SDK.fetchJSON(API + "/settings", jsonInit("PUT", { retention_days: Number(s.retention) }))
        .then(function () { patch({ toast: "保留天数已保存：" + s.retention + "（仅手动清理时生效）" }); })
        .catch(function (err) { patch({ toast: "保存失败：" + ((err && err.message) || err) }); });
    }

    function addApprovalManual() {
      var req = String(s.newReq || "").trim(), up = String(s.newUp || "").trim(), ep = String(s.newEp || "").trim();
      var prov = String(s.newProv || "").trim();
      if (!req) { patch({ toast: "请求 alias 必填" }); return; }
      if (!up && !ep) { patch({ toast: "上游 model 与端点至少填一项" }); return; }
      SDK.fetchJSON(API + "/approvals", jsonInit("POST", {
        requested_model: req, upstream_model: up, endpoint_id: ep, provider: prov, note: "管理页手动新增",
      })).then(function () {
        patch({ toast: "已新增认可：" + req + " → " + (up || "（任意 model）") + (ep ? " @" + ep : "（端点任意）"),
                newReq: "", newUp: "", newEp: "", newProv: "" });
        loadAdmin();
      }).catch(function (err) { patch({ toast: "新增失败：" + ((err && err.message) || err) }); });
    }

    function runPrune() {
      SDK.fetchJSON(API + "/maintenance/prune", { method: "POST" }).then(function (r) {
        patch({ toast: "清理完成：删除 " + ((r && r.deleted) || 0) + " 行（保留 " + ((r && r.retention_days) || "?") + " 天）" });
        loadAudit(s.days, s.onlyAnomaly, s.includeNoSignal, 0);
      }).catch(function (err) { patch({ toast: "清理失败：" + ((err && err.message) || err) }); });
    }

    SDK.hooks.useEffect(function () {
      var saved = readUiState();                       // 恢复上次的视图/筛选
      patch({ view: saved.view || "audit", days: saved.days || 7,
              autoRefresh: saved.autoRefresh !== false,
              profile: saved.profile || "", groupBy: saved.groupBy || "upstream" });
      loadAudit(saved.days || 7, saved.onlyAnomaly || false, saved.includeNoSignal || false, 0);
      var t = setInterval(function () {
        var cur = sRef.current;                        // 读最新状态，不用过期闭包
        if (cur.autoRefresh === false) return;         // 自动刷新可关（用户要求）
        if (cur.view === "admin") { loadAdmin(); }
        else if (cur.view === "perf") { loadPerf(cur.perfDays, cur.perfHours, cur.perfGroup); }
        else { loadAudit(cur.days, cur.onlyAnomaly, cur.includeNoSignal, 0); }
      }, 15000);
      return function () { clearInterval(t); };
    }, []);

    SDK.hooks.useEffect(function () {
      if (s.view === "admin") { loadAdmin(); }
    }, [s.view]);

    SDK.hooks.useEffect(function () {
      if (s.view === "perf" && !s.perf) { loadPerf(s.perfDays, s.perfHours, s.perfGroup); }
    }, [s.view]);

    var totals = (s.summary && s.summary.totals) ||
      { calls: 0, ok: 0, approved: 0, mismatch: 0, new_route: 0, body_mismatch: 0,
        body_only: 0, no_attestation: 0, no_signal: 0 };
    var cards = [
      ["近 " + s.days + " 天调用", totals.calls, "该时间窗内的全部调用（下面各卡之和 = 这张）", ""],
      ["✅ 一致", totals.ok, "命中内置标准；没有内置标准的 alias 则按「该 provider+alias 最常落到的组合」算", "ok"],
      ["🟢 已认可", totals.approved, "命中自定义认可规则（认可管理里加的例外）；内置标准命中计入「一致」，不计这里", "approved"],
      ["❌ 不匹配", totals.mismatch, "上游 model 与期望不符", "mismatch"],
      ["⚠️ 新路由", totals.new_route, "model 对得上，但端点不是期望的那个", "new_route"],
      ["⚠️ 体证不同", totals.body_mismatch, "无自证头，body 的 model 与请求不同族", "body_mismatch"],
      ["○ 仅体证", totals.body_only, "无自证头，只有 body 的 model（与请求同族）", ""],
      ["◌ 无自证", totals.no_attestation, "该 provider 结构性不发自证（无自证头 + body 是 alias 回声）——掉包无法检测；属信息缺口，不是采集故障", ""],
      ["— 无信号", totals.no_signal, "既无自证头、响应体也没有 model", ""],
    ];

    var header = h(C.CardHeader, { key: "h" }, [
      h(C.CardTitle, { key: "t" }, "模型对账 —— 请求 alias vs 上游实际返回"),
      h("p", { key: "d", className: "text-sm text-muted-foreground", style: { marginTop: "2px", lineHeight: "1.6" } },
        "原始记录只增不改；判定顺序：① 内置标准（provider+alias → 期望 model+端点）→ ② 自定义认可 → "
        + "③ 都不命中才分类：model 变了 = ❌不一致，只有端点变了 = ⚠️新路由。"
        + "🟢 绿标 = 命中自定义认可，删掉即恢复原判定。"),
    ]);

    var tabStyle = function (active) {
      return { padding: "5px 14px", borderRadius: "6px", border: "none", cursor: "pointer",
               fontSize: "12px", background: active ? "var(--color-muted)" : "transparent",
               color: active ? "var(--color-foreground)" : "var(--color-muted-foreground)",
               fontWeight: active ? 600 : 400 };
    };
    var viewButtons = h("div", { key: "v", style: { display: "flex", alignItems: "center", gap: "8px" } }, [
      h("div", { key: "tabs", style: { display: "inline-flex", gap: "2px", padding: "3px",
                                       border: "1px solid var(--color-border)", borderRadius: "8px" } }, [
        h("button", { key: "a", style: tabStyle(s.view === "audit"),
                      onClick: function () { patch({ view: "audit" }); } }, "对账"),
        h("button", { key: "g", style: tabStyle(s.view === "groups"),
                      onClick: function () { patch({ view: "groups" }); } }, "分组统计"),
        h("button", { key: "p", style: tabStyle(s.view === "perf"),
                      onClick: function () { patch({ view: "perf" }); } }, "性能"),
        h("button", { key: "b", style: tabStyle(s.view === "admin"),
                      onClick: function () { patch({ view: "admin" }); } }, "认可管理"),
      ]),
      s.toast ? h("span", { key: "c", style: { color: "var(--color-muted-foreground)", fontSize: "12px" } }, s.toast) : null,
    ]);

    var summaryRow = h("div", { key: "s", style: { display: "grid", gap: "8px",
                            gridTemplateColumns: "repeat(auto-fit, minmax(118px, 1fr))" } },
      cards.map(function (c) { return metricTile(c[0], c[1], c[3], c[2]); }));

    function checkboxLabel(key, text, checked, onChange, disabled, title) {
      return h("label", { key: key, title: title || "",
                          style: { display: "flex", alignItems: "center", gap: "6px",
                                   color: disabled ? "var(--color-muted-foreground)" : "var(--color-foreground)",
                                   cursor: disabled ? "not-allowed" : "pointer" } }, [
        h("input", { key: "i", type: "checkbox", checked: checked, disabled: !!disabled, onChange: onChange }),
        text,
      ]);
    }

    var controls = h("div", { key: "c", style: Object.assign({}, PANEL, {
        display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px", fontSize: "12px" }) }, [
      checkboxLabel("a", "只看异常", s.onlyAnomaly,
                    function (e) { loadAudit(s.days, e.target.checked, s.includeNoSignal, 0); }),
      checkboxLabel("b", "含未自证", s.includeNoSignal,
                    function (e) { loadAudit(s.days, s.onlyAnomaly, e.target.checked, 0); }, !s.onlyAnomaly,
                    s.onlyAnomaly ? "把「未自证」（无信号 + 仅体证 + 无自证）也纳入筛选" : "先勾选「只看异常」才生效"),
      h("span", { key: "sep1", style: { width: "1px", height: "18px", background: "var(--color-border)" } }),
      h("select", { key: "pf", style: Object.assign({}, INPUT, SELECT_STYLE, { height: "28px" }),
                    value: s.profile,
                    onChange: function (e) { patch({ profile: e.target.value }); loadAudit(s.days, s.onlyAnomaly, s.includeNoSignal, 0); } },
        [{ key: "", label: "全部 profile" }]
          .concat((s.profiles || []).map(function (p) { return { key: p.key, label: p.key + " (" + p.calls + ")" }; }))
          .map(function (o) { return h("option", { key: o.key, value: o.key }, o.label); })),
      h("select", { key: "d", style: Object.assign({}, INPUT, SELECT_STYLE, { height: "28px" }),
                    value: String(s.days),
                    onChange: function (e) { loadAudit(Number(e.target.value), s.onlyAnomaly, s.includeNoSignal, 0); } },
        [1, 7, 30, 90].map(function (d) { return h("option", { key: d, value: String(d) }, d + " 天"); })),
      h("span", { key: "sep2", style: { width: "1px", height: "18px", background: "var(--color-border)" } }),
      checkboxLabel("ar", "自动刷新", s.autoRefresh !== false,
                    function (e) { patch({ autoRefresh: e.target.checked }); }, false,
                    "每 15 秒自动拉一次数据；关掉后只有点「刷新」才更新（设置会记住）"),
      h("button", { key: "r", style: BTN,
                    onClick: function () { loadAudit(s.days, s.onlyAnomaly, s.includeNoSignal, 0); } }, "刷新"),
      (s.rows.length >= PAGE_SIZE || s.offset > 0)
        ? h("button", { key: "m", style: BTN,
                        onClick: function () { loadAudit(s.days, s.onlyAnomaly, s.includeNoSignal, s.rows.length); } }, "加载更多")
        : null,
      h("span", { key: "n", style: { marginLeft: "auto", color: "var(--color-muted-foreground)" } },
        "已显示 " + s.rows.length + " 行" + (s.loading ? " · 加载中…" : "")),
      s.health && s.health.meta && s.health.meta.patch_ok === "0"
        ? h("span", { key: "w", className: "text-destructive" }, "⚠️ 采集补丁未生效（上游 model 将为空）") : null,
      s.health && s.health.state_db_exists === false
        ? h("span", { key: "w2", style: { color: "var(--color-muted-foreground)" } }, "（未找到 state.db，标题列留空）") : null,
    ]);

    var auditTable = h("table", { key: "tb", style: TABLE_STYLE }, [
      h("thead", { key: "th" }, h("tr", null,
        ["时间", "会话", "provider", "请求 alias", "上游 model", "状态", "耗时", "操作"]
          .map(function (t) { return h("th", { key: t, style: TH_STYLE }, t); }))),
      h("tbody", { key: "tb2" }, s.rows.map(function (r) {
        var approveKey = r.upstream_model || r.body_model;   // 体证层行用 body 值当键
        var canApprove = !!ANOMALY[r.status] && !!approveKey;
        var viaTip = r.session_title_via === "parent"
          ? "子智能体会话（delegate_task）：标题取自父会话；" + (r.session_title || "")
          : (r.session_title_via === "compression"
             ? "压缩前的会话：标题取自压缩后的子会话；" + (r.session_title || "")
             : (r.session_title || ""));
        return h("tr", { key: r.id, style: ROW_STYLE }, [
          h("td", { key: "1", style: Object.assign({}, TD2, { color: "var(--color-muted-foreground)" }),
                    title: absolute(r.ts_start) }, when(r.ts_start)),
          h("td", { key: "2", style: TD2 }, [
            h("div", { key: "ti", style: TITLE_STYLE, title: viaTip },
              (r.session_title_via === "parent" ? "↳ " : "") + (r.session_title || "-")),
            h("div", { key: "meta", style: SUBTLE },
              (r.session_id || "-") + " · " + (r.profile_key || "-")),
          ]),
          h("td", { key: "3", style: TD2 }, [
            h("div", { key: "pv" }, r.provider || "-"),
            h("div", { key: "ep", style: SUBTLE, title: (r.base_url || "") + "  " + (r.api_mode || "") },
              r.endpoint_id || "—"),
          ]),
          h("td", { key: "4", style: TD2 }, r.requested_model || "-"),
          h("td", { key: "5", style: TD2 }, [
            h("div", { key: "uv",
                       style: { color: r.upstream_model ? "var(--color-foreground)" : "var(--color-muted-foreground)" },
                       title: r.upstream_model
                         ? "上游自证头（x-opencode-upstream-model-id / x-litellm-model-id）"
                         : (r.body_model
                            ? (r.status === "no_attestation"
                               ? "该 provider 结构性不发自证：这里显示的是响应体里的 model，且与请求同名（回声）→ 零鉴别力，掉包无法检测"
                               : "无自证头：这里显示的是响应体里的 model（仅体证）")
                            : "") },
              r.upstream_model || "—"),
            r.body_model
              ? h("div", { key: "bv", style: SUBTLE }, "body: " + r.body_model)
              : null,
          ]),
          h("td", { key: "6", style: TD2 }, [
            h("span", { key: "s", className: statusClass(r.status), style: statusPillStyle(r.status),
                        title: STATUS_TIP[r.status] || "" }, STATUS_TEXT[r.status] || r.status),
          ]),
          h("td", { key: "7", style: TD_NUM }, [
            h("div", { key: "dv" }, r.duration_s ? r.duration_s.toFixed(1) + "s" : "-"),
            h("div", { key: "fv", style: SUBTLE }, r.finish_reason || "-"),
          ]),
          h("td", { key: "8", style: TD2 }, canApprove
            ? [
                h("button", { key: "a", style: BTN,
                              title: r.endpoint_id
                                ? "认可这个组合：model = " + approveKey + " ＋ 端点 = " + r.endpoint_id
                                : "认可这个上游 model（体证层没有端点信息）",
                              onClick: function () { approve(r, r.endpoint_id ? "both" : "model"); } }, "认可"),
                r.endpoint_id
                  ? h("button", { key: "b", style: Object.assign({}, BTN, { marginLeft: "4px",
                                  color: "var(--color-muted-foreground)" }),
                                  title: "只认 model、端点任意（端点换机房/路由池不再算异常）",
                                  onClick: function () { approve(r, "model"); } }, "仅模型")
                  : null,
              ]
            : h("span", { style: { color: "var(--color-muted-foreground)" } }, "—")),
        ]);
      })),
    ]);

    var groupView = h("div", { key: "gv", style: { display: "flex", flexDirection: "column", gap: "10px" } }, [
      h("div", { key: "ctl", style: Object.assign({}, PANEL, {
          display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px", fontSize: "12px" }) }, [
        h("span", { key: "l", style: { color: "var(--color-muted-foreground)" } }, "分组维度："),
        h("select", { key: "g", style: Object.assign({}, INPUT, SELECT_STYLE),
                      value: s.groupBy,
                      onChange: function (e) { patch({ groupBy: e.target.value }); loadAudit(s.days, s.onlyAnomaly, s.includeNoSignal, 0); } },
          Object.keys(GROUP_LABELS).map(function (k) { return h("option", { key: k, value: k }, GROUP_LABELS[k]); })),
        h("span", { key: "n", style: { color: "var(--color-muted-foreground)" } }, "共 " + (s.groups || []).length + " 组"),
        h("span", { key: "h", style: { color: "var(--color-muted-foreground)", fontSize: "11px",
                                       lineHeight: "16px", flex: "1 1 420px", minWidth: "280px" } },
          "判定基准：内置标准 → 你认可的 → 该 alias 最常见的组合。「不一致」= 上游 model 与基准不同；"
          + "「新路由」= model 对得上但端点不是基准；「体证不同」= 没有自证头且 body 与请求不同族；"
          + "「无自证」= 该 provider 结构性不发自证（body 是 alias 回声），掉包无法检测"),
      ]),
      h("div", { key: "tw", style: TABLE_WRAP_STYLE }, h("table", { key: "tb", style: TABLE_STYLE }, [
        h("thead", { key: "th" }, h("tr", null,
          ["组", "请求数", "❌ 不一致", "⚠️ 新路由", "⚠️ 体证不同", "○ 未自证", "🟢 已认可",
           "平均耗时", "涉及 alias", "涉及端点", "最近一次"]
            .map(function (t) { return h("th", { key: t, style: TH_STYLE }, t); }))),
        h("tbody", { key: "tb2" }, (s.groups || []).map(function (g) {
          var als = g.aliases || [], eps = g.endpoints || [];
          var fmt = function (arr) {
            return arr.slice(0, 2).map(function (x) { return x[0] + " ×" + x[1]; }).join(" · ")
              + (arr.length > 2 ? " …(+" + (arr.length - 2) + ")" : "");
          };
          var tip = function (arr) { return arr.map(function (x) { return x[0] + " ×" + x[1]; }).join("\n"); };
          return h("tr", { key: g.key, style: ROW_STYLE }, [
            h("td", { key: "1", style: Object.assign({}, TD2, TITLE_STYLE), title: g.key || "" },
              g.key || "(空)"),
            h("td", { key: "2", style: TD_NUM }, String(g.calls)),
            h("td", { key: "3", style: Object.assign({}, TD_NUM,
                      { color: g.mismatch ? "var(--color-destructive)" : "var(--color-muted-foreground)" }),
                      title: "上游 model 与判定基准不同（基准 = 内置标准 / 你认可的 / 该 alias 最常见的组合）" },
              String(g.mismatch || 0)),
            h("td", { key: "4", style: Object.assign({}, TD_NUM,
                      { color: g.new_route ? "var(--color-warning)" : "var(--color-muted-foreground)" }),
                      title: "model 对得上，但端点不是基准的那个" }, String(g.new_route || 0)),
            h("td", { key: "5", style: Object.assign({}, TD_NUM,
                      { color: g.body_mismatch ? "var(--color-warning)" : "var(--color-muted-foreground)" }),
                      title: "没有自证头，响应体里的 model 与请求不同族" }, String(g.body_mismatch || 0)),
            h("td", { key: "6", style: Object.assign({}, TD_NUM, { color: "var(--color-muted-foreground)" }),
                      title: "未自证 = 无信号 + 仅体证（覆盖缺口，不算异常）" }, String(g.unverified || 0)),
            h("td", { key: "7", style: Object.assign({}, TD_NUM, { color: "var(--color-success)" }) },
              String(g.approved || 0)),
            h("td", { key: "8", style: Object.assign({}, TD_NUM, { color: "var(--color-muted-foreground)" }) },
              g.avg_duration_s ? g.avg_duration_s.toFixed(1) + "s" : "-"),
            h("td", { key: "9", style: Object.assign({}, TD2, TITLE_STYLE, { color: "var(--color-muted-foreground)" }),
                      title: "组内涉及的请求 alias：\n" + tip(als) }, fmt(als)),
            h("td", { key: "10", style: Object.assign({}, TD2, TITLE_STYLE, { color: "var(--color-muted-foreground)" }),
                      title: "组内涉及的路由端点：\n" + tip(eps) }, fmt(eps)),
            h("td", { key: "11", style: Object.assign({}, TD2, { color: "var(--color-muted-foreground)" }) },
              when(g.last_ts)),
          ]);
        })),
      ])),
    ]);

    var adminView = h("div", { key: "ad", style: { display: "flex", flexDirection: "column", gap: "12px" } }, [
      h("div", { key: "bi", style: PANEL }, [
        h("div", { key: "l", style: { fontSize: "12px", color: "var(--color-muted-foreground)",
                                      marginBottom: "6px" } },
          "内置标准（代码级常量，只读）—— 命中即 ✅一致；偏离时由下面的自定义认可放行例外："),
        h("div", { key: "tw", style: TABLE_WRAP_STYLE }, h("table", { key: "tb", style: TABLE_STYLE }, [
          h("thead", { key: "th" }, h("tr", null,
            ["provider", "请求 alias", "期望 model", "期望端点"]
              .map(function (t) { return h("th", { key: t, style: TH_STYLE }, t); }))),
          h("tbody", { key: "tb2" }, (s.builtin || []).map(function (b, i) {
            return h("tr", { key: i, style: ROW_STYLE }, [
              h("td", { key: "1", style: TD2 }, b.provider || "（任意）"),
              h("td", { key: "2", style: TD2 }, b.alias || "-"),
              h("td", { key: "3", style: Object.assign({}, TD2, { color: "var(--color-success)" }) }, b.model || "（任意）"),
              h("td", { key: "4", style: Object.assign({}, TD2, { color: "var(--color-success)" }) }, b.endpoint || "（任意）"),
            ]);
          })),
        ])),
      ]),
      h("div", { key: "add", style: Object.assign({}, PANEL, { display: "flex", flexDirection: "column", gap: "8px" }) }, [
        h("div", { key: "l", style: { fontSize: "12px", color: "var(--color-muted-foreground)" } },
          "自定义认可（对内置标准的例外；model 与端点至少填一项，留空 = 任意）："),
        h("div", { key: "row", style: { display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" } }, [
          h("input", { key: "p", value: s.newProv || "", placeholder: "provider（可空）",
                       style: Object.assign({}, INPUT, { width: "150px" }),
                       onChange: function (e) { patch({ newProv: e.target.value }); } }),
          h("input", { key: "a", value: s.newReq || "", placeholder: "请求 alias（必填）",
                       style: Object.assign({}, INPUT, { width: "190px" }),
                       onChange: function (e) { patch({ newReq: e.target.value }); } }),
          h("input", { key: "m", value: s.newUp || "", placeholder: "上游 model（可空）",
                       style: Object.assign({}, INPUT, { width: "230px" }),
                       onChange: function (e) { patch({ newUp: e.target.value }); } }),
          h("input", { key: "e", value: s.newEp || "", placeholder: "端点（可空）",
                       style: Object.assign({}, INPUT, { width: "200px" }),
                       onChange: function (e) { patch({ newEp: e.target.value }); } }),
          h("button", { key: "b", style: BTN_PRIMARY, onClick: addApprovalManual }, "新增"),
        ]),
      ]),
      h("div", { key: "set", style: Object.assign({}, PANEL, {
          display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px", fontSize: "12px" }) }, [
        h("span", { key: "l", style: { color: "var(--color-muted-foreground)" } }, "保留天数（手动清理时生效）："),
        h("input", { key: "i", type: "number", min: "1", max: "3650", value: s.retention,
                     style: Object.assign({}, INPUT, { width: "90px" }),
                     onChange: function (e) { patch({ retention: e.target.value }); } }),
        h("button", { key: "s", style: BTN, onClick: saveRetention }, "保存"),
        h("button", { key: "p", style: BTN, onClick: runPrune }, "立即清理"),
      ]),
      h("div", { key: "tw", style: TABLE_WRAP_STYLE }, h("table", { key: "tb", style: TABLE_STYLE }, [
        h("thead", { key: "th" }, h("tr", null,
          ["provider", "请求 alias", "上游 model", "端点", "备注", "认可时间", "操作"]
            .map(function (t) { return h("th", { key: t, style: TH_STYLE }, t); }))),
        h("tbody", { key: "tb2" }, (s.approvals || []).map(function (a) {
          return h("tr", { key: a.id, style: ROW_STYLE }, [
            h("td", { key: "0", style: Object.assign({}, TD2, { color: "var(--color-muted-foreground)" }) },
              a.provider || "（任意）"),
            h("td", { key: "1", style: TD2 }, a.requested_model),
            h("td", { key: "2", style: Object.assign({}, TD2,
                      { color: a.upstream_model ? "var(--color-success)" : "var(--color-muted-foreground)" }) },
              a.upstream_model || "（任意）"),
            h("td", { key: "3", style: Object.assign({}, TD2, { color: "var(--color-muted-foreground)" }) },
              a.endpoint_id || "（任意）"),
            h("td", { key: "4", style: Object.assign({}, TD2, { color: "var(--color-muted-foreground)" }) },
              a.note || "-"),
            h("td", { key: "5", style: Object.assign({}, TD2, { color: "var(--color-muted-foreground)" }) },
              when(a.created_at)),
            h("td", { key: "6", style: TD2 },
              h("button", { style: Object.assign({}, BTN, { color: "var(--color-destructive)" }),
                            onClick: function () { removeApproval(a); } }, "删除")),
          ]);
        })),
      ])),
    ]);

    // ---------------------------------------------------------------- 性能视图
    function fmtSec(v) { return v === null || v === undefined ? "—" : (Math.round(v * 100) / 100) + "s"; }
    function fmtNum(v, d) { return v === null || v === undefined ? "—" : String(Math.round(v * Math.pow(10, d)) / Math.pow(10, d)); }
    function p95Text(stat, n) { return n >= 20 ? fmtSec(stat && stat.p95) : "—"; }

    var perf = s.perf || { window: { calls: 0 }, groups: [], current: [] };
    var perfWindows = [["24h", 24], ["7d", 7], ["30d", 30]];
    var perfGroups = [["provider_model", "provider + model"], ["provider", "provider"],
                      ["endpoint", "端点（base_url）"], ["profile", "profile"]];

    var perfControls = h("div", { key: "pc", style: Object.assign({}, PANEL, {
        display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px", fontSize: "12px" }) }, [
      h("span", { key: "l", style: { color: "var(--color-muted-foreground)" } }, "时间窗"),
      h("select", { key: "w", style: Object.assign({}, INPUT, SELECT_STYLE),
                    "data-act": "perf-window",
                    value: s.perfHours ? "24h" : String(s.perfDays) + "d",
                    onChange: function (e) {
                      var v = e.target.value;
                      if (v === "24h") loadPerf(7, 24, s.perfGroup);
                      else loadPerf(Number(v.replace("d", "")), null, s.perfGroup);
                    } }, perfWindows.map(function (w) { return h("option", { key: w[0], value: w[0] }, w[0]); })),
      h("span", { key: "l2", style: { color: "var(--color-muted-foreground)" } }, "分组"),
      h("select", { key: "g", style: Object.assign({}, INPUT, SELECT_STYLE),
                    "data-act": "perf-group",
                    value: s.perfGroup,
                    onChange: function (e) { loadPerf(s.perfDays, s.perfHours, e.target.value); } },
        perfGroups.map(function (g) { return h("option", { key: g[0], value: g[0] }, g[1]); })),
      h("span", { key: "n", style: { marginLeft: "auto", color: "var(--color-muted-foreground)" } },
        "窗口内 " + perf.window.calls + " 次调用"
        + (perf.errors && perf.errors.total
           ? " · 错误 " + perf.errors.total + " 次（" + Math.round((perf.errors.rate || 0) * 100) + "%）· "
             + Object.keys(perf.errors.by_status || {}).map(function (k) { return k + " " + perf.errors.by_status[k]; }).join(" / ")
           : " · 无错误记录")
        + (perf.window.truncated ? "（仅显示前 40 组）" : "")),
    ]);

    var perfCards = h("div", { key: "pca", style: { display: "grid", gap: "8px",
                            gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" } },
      (perf.current || []).map(function (c) {
      var err = ((perf.errors && perf.errors.by_provider) || []).filter(function (x) { return x.provider === c.provider; })[0];
      return h("div", { key: c.provider, style: PANEL }, [
        h("div", { key: "h", style: { fontSize: "12px", fontWeight: 600 } }, c.provider + " · " + c.model),
        h("div", { key: "a", style: Object.assign({}, SUBTLE, { marginTop: "3px" }) },
          "最近一次请求 alias · " + c.calls + "/" + (c.provider_calls || c.calls) + " 次（占 "
          + Math.round((c.share || 0) * 100) + "%）· 最近 " + when(c.last_ts)),
        h("div", { key: "e", style: { marginTop: "6px", fontSize: "12px",
                                      color: err && err.errors ? "var(--color-destructive)" : "var(--color-muted-foreground)" } },
          err && err.errors
            ? "超载/错误 " + err.errors + " 次（错误率 " + Math.round((err.rate || 0) * 100) + "%）"
            : "超载/错误 0 次"),
        h("div", { key: "m", style: { marginTop: "8px", display: "grid", gridTemplateColumns: "1fr 1fr",
                                      gap: "4px 12px", fontSize: "12px" } }, [
          h("div", { key: "b" }, "首字 P50 " + fmtSec(c.ttfb_p50) + " / P95 " + fmtSec(c.ttfb_p95)),
          h("div", { key: "c" }, "总时长 P50 " + fmtSec(c.dur_p50) + " / P95 " + fmtSec(c.dur_p95)),
          h("div", { key: "d" }, "平均输出 " + (c.out_avg === null ? "—" : String(Math.round(c.out_avg))) + " tok"),
        ]),
      ]);
    }));

    var perfTable = h("table", { key: "pt", style: TABLE_STYLE }, [
      h("thead", { key: "th" }, h("tr", null,
        ["分组", "调用", "占比", "首字P50", "首字P95", "时长P50", "时长P95", "tok/s（端到端）",
         "慢调用(>30s)", "finish 分布", "最近"]
          .map(function (t) { return h("th", { key: t, style: TH_STYLE }, t); }))),
      h("tbody", { key: "tb" }, (perf.groups || []).map(function (g) {
        var fr = g.finish || {};
        var top = Object.keys(fr).sort(function (a, b) { return fr[b] - fr[a]; }).slice(0, 2)
          .map(function (k) { return k + " " + Math.round(fr[k] * 100) + "%"; }).join(" · ") || "—";
        return h("tr", { key: g.key, style: ROW_STYLE }, [
          h("td", { key: "k", style: Object.assign({}, TD2, TITLE_STYLE) }, g.key),
          h("td", { key: "n", style: TD_NUM }, g.calls),
          h("td", { key: "s", style: TD_NUM }, Math.round(g.share * 100) + "%"),
          h("td", { key: "t1", style: TD_NUM }, fmtSec(g.ttfb.p50)),
          h("td", { key: "t2", style: TD_NUM }, p95Text(g.ttfb, g.calls)),
          h("td", { key: "d1", style: TD_NUM }, fmtSec(g.duration.p50)),
          h("td", { key: "d2", style: TD_NUM }, p95Text(g.duration, g.calls)),
          h("td", { key: "tp", style: TD_NUM }, fmtNum(g.tok_s && g.tok_s.e2e_p50, 1)),
          h("td", { key: "sl", style: TD_NUM }, Math.round(g.slow.dur_over_30s * 100) + "%"),
          h("td", { key: "tr", style: Object.assign({}, TD2, { color: "var(--color-muted-foreground)" }),
                    title: JSON.stringify(fr) }, top),
          h("td", { key: "l", style: Object.assign({}, TD2, { color: "var(--color-muted-foreground)" }) },
            when(g.last_ts)),
        ]);
      })),
    ]);

    var perfBody;
    if (s.perfError) {
      perfBody = h("p", { key: "pe", className: "text-sm text-destructive" }, "性能数据加载失败：" + s.perfError);
    } else if (s.perfLoading && !s.perf) {
      perfBody = h("p", { key: "pl", className: "text-xs text-muted-foreground" }, "加载中…");
    } else if (s.perf && s.perf.initialized === false) {
      perfBody = h("p", { key: "pi", className: "text-xs text-muted-foreground" }, "插件库尚未初始化（先启动一次 agent 进程）");
    } else if (!(perf.groups || []).length) {
      perfBody = h("p", { key: "e", className: "text-xs text-muted-foreground" }, "该时间窗内没有调用");
    } else {
      perfBody = h("div", { key: "tw", style: TABLE_WRAP_STYLE }, perfTable);
    }
    var perfView = h("div", { key: "pv", className: "flex flex-col gap-3" }, [perfControls, perfCards, perfBody]);

    var body = s.error
      ? h("p", { className: "text-sm text-destructive" }, "加载失败：" + s.error)
      : h("div", { style: { display: "flex", flexDirection: "column", gap: "12px" } },
          s.view === "audit" ? [summaryRow, controls,
                                h("div", { key: "tw", style: TABLE_WRAP_STYLE }, auditTable)]
            : (s.view === "groups" ? [summaryRow, groupView]
               : (s.view === "perf" ? [perfView] : [adminView])));

    return h(C.Card, null, [header, h(C.CardContent, { key: "b" }, [viewButtons, body])]);
  }

  window.__HERMES_PLUGINS__.register(NAME, Page);
})();
