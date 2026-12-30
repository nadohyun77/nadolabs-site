/* 웹지킴이 체험판. 서버와 통신하지 않고, 점검 결과도 브라우저 안에서 지어내요. */
(() => {
  "use strict";
  const DAY = 86400000;
  const SLOW = 1500; // 이보다 오래 걸리면 '느린 응답'
  const LOG_MAX = 48;
  const SCOPE_MAX = 12; // 관제판 원에 그리는 고객사 수
  const AUTO_SECONDS = 6;
  const KINDS = ["수정", "콘텐츠", "개발", "보안", "장애"];
  const SIMS = { ok: "정상 응답", slow: "느린 응답", error: "서버 오류 503", down: "연결 실패" };
  const VIEWS = { home: "관제판", clients: "고객사", checks: "점검 기록", report: "월간 보고서" };

  const app = document.querySelector("#app");
  const dialog = document.querySelector("#dialog");
  const toastBox = document.querySelector("#toast");
  const tip = document.querySelector("#tip");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  const P = {
    plus: "M12 5v14M5 12h14", left: "m15 18-6-6 6-6", right: "m9 18 6-6-6-6", close: "M18 6 6 18M6 6l12 12",
    home: "M12 21a9 9 0 1 1 9-9M12 12l7-5M12 16a4 4 0 1 1 4-4", clients: "M4 20V6l8-3v17M12 9l8 2v9M3 20h18M7.500 9v0M7.500 13v0M16 14v0",
    checks: "M3 12h4l3-8 4 16 3-8h4", report: "M14 3H6v18h12V7zM14 3v4h4M9 12h6M9 16h6",
    print: "M7 9V3h10v6M7 17H4V9h16v8h-3M7 14h10v7H7z", check: "m5 12.500 4.500 4.500L19 7.500", warn: "M12 4 2.500 20h19zM12 10v4.500M12 17.300v0",
    bad: "M7 3h10l4 4v10l-4 4H7l-4-4V7zM9 9l6 6M15 9l-6 6", copy: "M9 9h11v11H9zM5 15H4V4h11v1",
    file: "M12 4v11M7 11l5 5 5-5M4 20h16", help: "M9 9a3 3 0 1 1 4.200 2.700c-.8.400-1.200 1-1.200 1.800v.5M12 17.500v0M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
    stop: "M7 7h10v10H7z", play: "M8 5v14l11-7z", undo: "M9 7 4 12l5 5M4 12h10a6 6 0 0 1 6 6",
  };
  const icon = (name, size = 18) =>
    `<svg class="i" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[name]}"/></svg>`;
  const MARK = `<svg viewBox="0 0 48 48" width="34" height="34" aria-hidden="true"><path d="M27 14 47 6v20z" fill="#f5c65b" opacity=".5"/><path d="M19 21h10l3 21H16z" fill="#eef7f2"/><path d="m18.200 27 11.800 3 .7 5-13.200-3.400z" fill="#3fa983"/><path d="M19.500 12h9v9h-9z" fill="#f5c65b"/><path d="M17 12 24 6l7 6zM16.500 20h15v2.500h-15z" fill="#eef7f2"/></svg>`;

  /* ---------- 날짜와 글자 ---------- */
  const pad = (n) => String(n).padStart(2, "0");
  const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => isoDay(new Date());
  const thisMonth = () => today().slice(0, 7);
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const num = (n) => Number(n).toLocaleString("ko-KR");
  const won = (n) => num(n) + "원";
  const monthName = (m) => `${+m.slice(0, 4)}년 ${+m.slice(5)}월`;
  const dot = (d) => d.replaceAll("-", ".");
  const md = (d) => `${+d.slice(5, 7)}월 ${+d.slice(8)}일`;
  const secs = (ms) => (ms / 1000).toFixed(ms < 1000 ? 2 : 1) + "초";
  const clock = (t) => { const d = new Date(t); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const ago = (t) => {
    const m = Math.floor((Date.now() - t) / 60000);
    return m < 1 ? "방금 전" : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전`;
  };
  const realDay = (d) => {
    if (typeof d !== "string" || !/^\d{4}-\d\d-\d\d$/.test(d)) return false;
    const t = Date.parse(d);
    return Number.isFinite(t) && new Date(t).toISOString().startsWith(d);
  };
  const addDays = (d, n) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10);
  const daysTo = (d) => Math.round((Date.parse(d) - Date.parse(today())) / DAY);
  function shiftMonth(m, by) {
    const n = +m.slice(0, 4) * 12 + +m.slice(5) - 1 + by;
    return `${pad(Math.floor(n / 12)).padStart(4, "0")}-${pad((n % 12) + 1)}`;
  }
  function nextYear(d) {
    const day = `${+d.slice(0, 4) + 1}${d.slice(4)}`;
    return realDay(day) ? day : `${+d.slice(0, 4) + 1}-02-28`;
  }
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const whole = (v, max) => (/^\d+$/.test(v) && Number(v) <= max ? Number(v) : null);
  function siteUrl(raw) {
    const text = raw.trim();
    if (!text) return "";
    const full = /^[a-z][a-z\d+.-]*:/i.test(text) ? text : "https://" + text;
    try {
      const u = new URL(full);
      return /^https?:$/.test(u.protocol) && u.hostname.includes(".") && !u.username && full.length <= 250 ? full : null;
    } catch { return null; }
  }

  /* ---------- 상태 저장 ---------- */
  let memory;
  const store = window.demo ?? { load: (v) => memory ?? v, save: (v) => ((memory = v), true) };
  const seed = window.careSeed();
  let D = store.load(seed);
  if (!valid(D)) D = seed;
  function valid(d) {
    return d?.v === 1 && Array.isArray(d.clients) && d.notes && d.sent && /^\d{4}-\d\d$/.test(d.month) &&
      d.clients.every((x) => x?.id && typeof x.name === "string" && Array.isArray(x.events) && Array.isArray(x.log) && x.days);
  }
  // 저장하지 않아도 되는 화면 상태
  const ui = { query: "", filter: "all", jobs: "all", kept: false, open: false, details: new Set(), run: null, beam: null };

  const persist = () => store.save(D) !== false;
  // 바꾸기 → 저장 → 다시 그리기. 되돌리기에 쓸 이전 고객사 기록을 돌려준다.
  function commit(change) {
    const before = JSON.stringify(D.clients);
    change();
    const ok = persist();
    paint();
    return { ok, before };
  }
  function undoable(text, saved) {
    toast(text, {
      label: "되돌리기",
      run() {
        // 그사이 쌓인 점검 기록은 남기고 요청과 계약만 되돌린다.
        const live = new Map(D.clients.map((x) => [x.id, x]));
        const old = JSON.parse(saved.before);
        for (const x of old) {
          const now = live.get(x.id);
          if (now) Object.assign(x, { log: now.log, days: now.days, sim: now.sim });
        }
        commit(() => (D.clients = old));
        toast("되돌렸어요.");
      },
    });
  }

  const active = () => D.clients.filter((x) => !x.archived);
  const client = (id) => D.clients.find((x) => x.id === id);
  const current = () => client(D.id);

  /* ---------- 계산 ---------- */
  function monthly(x, m = D.month) {
    const jobs = x.events.filter((e) => e.date.startsWith(m)).sort((a, b) => b.date.localeCompare(a.date));
    const done = jobs.filter((e) => e.done);
    const free = done.filter((e) => !e.fee).length;
    return { jobs, done, waiting: jobs.length - done.length, used: free, paid: done.length - free, fee: done.reduce((n, e) => n + e.fee, 0) };
  }
  function contract(x) {
    if (!x.end) return { text: "종료일 미입력", tone: "" };
    const left = daysTo(x.end);
    if (left < 0) return { text: "계약 종료됨", tone: "bad", flag: true, left };
    if (left === 0) return { text: "오늘 계약 종료", tone: "warn", flag: true, left };
    return { text: `계약 종료 ${left}일 전`, tone: left <= 30 ? "warn" : "", flag: left <= 30, left };
  }
  function grade(code, ms) {
    if (!code) return { text: "연결 실패", tone: "bad" };
    if (code >= 400) return { text: `응답 오류 ${code}`, tone: "bad" };
    return ms >= SLOW ? { text: "느린 응답", tone: "warn" } : { text: "정상 응답", tone: "good" };
  }
  const canCheck = (x) => x.url.startsWith("https://") && !x.archived;
  function health(x) {
    if (!x.url) return { text: "주소 없음", tone: "", detail: "고객 설정에서 홈페이지 주소를 넣으면 점검할 수 있어요." };
    if (!x.url.startsWith("https://")) return { text: "점검 제외", tone: "", detail: "https:// 로 시작하는 주소만 점검해요." };
    const last = x.log.at(-1);
    if (!last) return { text: "점검 전", tone: "", detail: "아직 점검한 기록이 없어요. '지금 점검'을 눌러 보세요." };
    const [at, code, ms] = last;
    const g = grade(code, ms);
    let since = at;
    for (let i = x.log.length - 1; i >= 0 && grade(x.log[i][1], x.log[i][2]).tone === g.tone; i--) since = x.log[i][0];
    return {
      ...g, at, code, ms, since, flag: g.tone !== "good",
      detail: !code ? "6초 안에 응답을 받지 못했어요. 서버가 켜져 있는지 먼저 확인하세요."
        : code >= 400 ? "서버가 오류로 답했어요. 최근에 바꾼 기능이나 서버 사용량을 확인하세요."
        : ms >= SLOW ? `응답이 ${secs(SLOW)}보다 오래 걸려요. 큰 이미지나 늘어난 접속을 확인하세요.`
        : "홈페이지가 제때 응답했어요.",
    };
  }
  // 날짜별 기록 [점검 수, 실패, 느림, 정상 응답 시간 합계]
  function uptime(x, days) {
    let n = 0, bad = 0, slow = 0, sum = 0;
    for (const d of days) {
      const v = x.days[d];
      if (v) { n += v[0]; bad += v[1]; slow += v[2]; sum += v[3]; }
    }
    return { n, bad, slow, rate: n ? ((n - bad) / n) * 100 : null, avg: n > bad ? Math.round(sum / (n - bad)) : null };
  }
  const lastDays = (n) => Array.from({ length: n }, (_, i) => addDays(today(), i - n + 1));
  const monthDays = (m) => Array.from({ length: new Date(+m.slice(0, 4), +m.slice(5), 0).getDate() }, (_, i) => `${m}-${pad(i + 1)}`);
  // 실패가 있는데 100%로 보이지 않게 내림한다.
  const percent = (r) => (r === null ? "기록 없음" : (Math.floor(r * 10) / 10).toFixed(r === 100 ? 0 : 1) + "%");

  /* ---------- 조각 ---------- */
  function button(act, label, { cls = "", ic = "", arg = "", attrs = "" } = {}) {
    return `<button type="button" data-act="${act}"${arg !== "" ? ` data-arg="${esc(arg)}"` : ""} data-key="${esc(act + ":" + arg)}" class="${cls}" ${attrs}>${ic ? icon(ic) : ""}${label}</button>`;
  }
  const TONE_ICON = { good: "check", warn: "warn", bad: "bad" };
  const tag = (text, tone) => `<span class="tag ${tone}">${TONE_ICON[tone] ? icon(TONE_ICON[tone], 14) : ""}${esc(text)}</span>`;
  const sr = (text) => `<span class="sr">${text}</span>`;
  const live = (name, tagName = "div", cls = "") => `<${tagName} data-live="${name}" class="${cls}">${LIVE[name]()}</${tagName}>`;
  const keep = (id, title, body) => `<details data-details="${id}" ${ui.details.has(id) ? "open" : ""}><summary>${title}</summary>${body}</details>`;

  function monthBar() {
    return `<div class="month">${button("month", sr("이전 달"), { ic: "left", arg: -1, cls: "square" })}
      <label>${sr("조회할 달")}<input type="month" data-field="month" data-key="month-input" value="${D.month}" min="2000-01" max="2099-12"></label>
      ${button("month", sr("다음 달"), { ic: "right", arg: 1, cls: "square" })}
      ${D.month === thisMonth() ? "" : button("now", "이번 달", { cls: "quiet" })}</div>`;
  }
  // 하루 한 칸짜리 응답 기록 띠
  function strip(x, days) {
    const u = uptime(x, days);
    const w = 100 / days.length;
    return `<svg class="strip" width="100%" height="26" role="img" aria-label="${esc(`${x.name}, ${days.length}일 정상 응답률 ${percent(u.rate)}`)}">${days.map((d, i) => {
      const v = x.days[d];
      const tone = !v ? "none" : v[1] ? "bad" : v[2] ? "warn" : "good";
      const text = !v ? "점검 기록 없음" : v[1] ? `${v[0]}번 중 ${v[1]}번 실패` : v[2] ? `${v[0]}번 중 ${v[2]}번 느림` : `${v[0]}번 모두 정상`;
      const h = !v ? 6 : tone === "good" ? 18 : 26;
      return `<rect class="${tone}" x="${(i * w).toFixed(3)}%" y="${26 - h}" width="${(w * 0.74).toFixed(3)}%" height="${h}" rx="1.500" data-tip="${md(d)}|${text}"/>`;
    }).join("")}</svg>`;
  }
  const stripLegend = `<p class="legend"><span class="k good">모두 정상</span><span class="k warn">느린 응답 있음</span><span class="k bad">실패 있음</span></p>`;

  /* ---------- 관제판 원 ---------- */
  const R = 168, R0 = 34, CX = 270, CY = 226;
  const scale = (ms) => R0 + (Math.log(Math.min(3000, Math.max(100, ms)) / 100) / Math.log(30)) * (R - R0);
  const at = (r, deg) => { const a = ((deg - 90) * Math.PI) / 180; return [CX + r * Math.cos(a), CY + r * Math.sin(a)].map((v) => +v.toFixed(1)); };
  function scopeList() {
    const all = active();
    return all.length <= SCOPE_MAX ? all : [...all].sort((a, b) => !!health(b).flag - !!health(a).flag).slice(0, SCOPE_MAX);
  }
  const wedge = (r, a, b) => {
    if (b - a >= 359.9) return `M${CX} ${CY - r}a${r} ${r} 0 1 1-.01 0z`;
    return `M${CX} ${CY}L${at(r, a)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${at(r, b)}z`;
  };
  function blip(tone, x, y) {
    if (tone === "bad") return `<g class="blip bad"><circle cx="${x}" cy="${y}" r="13"/><path d="m${x - 4.5} ${y - 4.5} 9 9m0-9-9 9"/></g>`;
    if (tone === "warn") return `<path class="blip warn" d="M${x} ${y - 10}l10 17h-20z"/>`;
    return `<circle class="blip good" cx="${x}" cy="${y}" r="6.500"/>`;
  }
  function blips() {
    const list = scopeList();
    const w = 360 / list.length;
    return list.map((x, i) => {
      const h = health(x);
      const from = i * w, room = Math.min(w, 120);
      const mid = from + w / 2;
      const points = x.log.slice(-12);
      const place = (k) => mid - room / 2 + room * 0.14 + (room * 0.72 * k) / 11;
      const xy = points.map(([, code, ms], k) => at(!code || code >= 400 ? R : scale(ms), place(k + 12 - points.length)));
      const [lx, ly] = at(R + 24, mid);
      const side = lx > CX + 20 ? "start" : lx < CX - 20 ? "end" : "middle";
      const last = xy.at(-1);
      const short = x.name.length > 8 ? x.name.slice(0, 7) + "…" : x.name;
      return `<g class="sector ${h.tone}" data-act="pick" data-arg="${esc(x.id)}" data-tip="${esc(`${x.name}|${h.text}${h.code ? `, ${secs(h.ms)}` : ""}|${h.at ? ago(h.at) + " 확인" : h.detail}`)}">
        <path class="hit" d="${wedge(R, from, from + w)}"/>
        ${xy.length ? `<polyline class="trail" points="${xy.join(" ")}"/>${blip(h.tone, ...last)}` : ""}
        <text class="no" x="${lx}" y="${ly}" text-anchor="middle" dy=".36em">${i + 1}</text>
        <text class="name" x="${lx + (side === "start" ? 15 : side === "end" ? -15 : 0)}" y="${ly + (side === "middle" ? (ly < CY ? -17 : 19) : 0)}" text-anchor="${side}" dy=".36em">${esc(short)}</text></g>`;
    }).join("");
  }
  function scope() {
    const n = scopeList().length;
    if (!n) return "";
    const w = 360 / n, half = Math.min(w, 60) / 2;
    return `<svg class="scope" viewBox="0 0 540 452" role="img" aria-label="고객사별 응답 시간을 그린 원형 관제판. 같은 내용을 옆 목록에서 볼 수 있어요.">
      <defs><radialGradient id="lamp" gradientUnits="userSpaceOnUse" cx="${CX}" cy="${CY}" r="${R}"><stop offset="0" stop-color="#f5c65b" stop-opacity=".75"/><stop offset="1" stop-color="#f5c65b" stop-opacity=".1"/></radialGradient></defs>
      <circle class="dial" cx="${CX}" cy="${CY}" r="${R}"/>
      ${[300, 1000].map((ms) => `<circle class="ring" cx="${CX}" cy="${CY}" r="${scale(ms).toFixed(1)}"/>`).join("")}
      ${n > 1 ? Array.from({ length: n }, (_, i) => `<path class="spoke" d="M${at(R0, i * w)}L${at(R, i * w)}"/>`).join("") : ""}
      <g id="beam" style="transform-origin:${CX}px ${CY}px;transform:rotate(${ui.beam ?? w / 2}deg)"><path d="${wedge(R, -half, half)}" fill="url(#lamp)"/></g>
      <g data-live="blips">${blips()}</g>
      ${[[300, "0.3초"], [1000, "1초"]].map(([ms, t]) => `<text class="tick" x="${CX}" y="${(CY - scale(ms)).toFixed(1)}" dy=".36em" text-anchor="middle">${t}</text>`).join("")}
      <circle class="tower" cx="${CX}" cy="${CY}" r="20"/><circle class="tower-in" cx="${CX}" cy="${CY}" r="11"/></svg>`;
  }
  function aim(id) {
    const list = scopeList();
    const i = list.findIndex((x) => x.id === id);
    if (i < 0) return;
    const goal = ((i + 0.5) * 360) / list.length;
    const now = ui.beam ?? 180 / list.length;
    ui.beam = now + ((((goal - now) % 360) + 360) % 360);
    const beam = document.querySelector("#beam");
    if (beam) beam.style.transform = `rotate(${ui.beam}deg)`;
  }

  /* ---------- 점검할 때마다 바뀌는 부분 ---------- */
  const LIVE = {
    blips,
    headline() {
      const all = active();
      const bad = all.filter((x) => health(x).flag);
      const names = bad.slice(0, 3).map((x) => `${esc(x.name)} ${esc(health(x).text)}`).join(", ");
      return bad.length
        ? `<h1 tabindex="-1">고객사 ${all.length}곳 중 ${bad.length}곳을<br>지금 확인해야 해요</h1><p>${names}${bad.length > 3 ? ` 외 ${bad.length - 3}곳` : ""}</p>`
        : `<h1 tabindex="-1">고객사 ${all.length}곳에<br>이상이 없어요</h1><p>마지막 점검에서 모두 제때 응답했어요.</p>`;
    },
    controls() {
      const r = ui.run;
      return `${r ? button("stop", "점검 멈추기", { ic: "stop", cls: "lamp" }) + `<span class="progress"></span>` : button("runAll", "전체 점검 실행", { ic: "play", cls: "lamp" })}
        <button type="button" role="switch" aria-checked="${D.auto}" class="switch" data-act="auto" data-key="auto:"><i></i>모의 자동 점검</button>`;
    },
    figures() {
      const all = active();
      const m = all.map((x) => monthly(x, thisMonth()));
      const days = lastDays(30);
      const u = all.reduce((s, x) => { const v = uptime(x, days); return { n: s.n + v.n, bad: s.bad + v.bad }; }, { n: 0, bad: 0 });
      const cell = (a, b) => `<div><dt>${a}</dt><dd>${b}</dd></div>`;
      return cell("30일 정상 응답률", percent(u.n ? ((u.n - u.bad) / u.n) * 100 : null)) +
        cell("처리할 요청", all.reduce((n, x) => n + x.events.filter((e) => !e.done).length, 0) + "건") +
        cell("이달 추가 비용", won(m.reduce((n, v) => n + v.fee, 0))) +
        cell("월 계약 금액", won(all.reduce((n, x) => n + x.price, 0)));
    },
    roster() {
      return scopeList().map((x, i) => {
        const h = health(x);
        return `<li>${button("pick", `<span class="no">${i + 1}</span><span class="name">${esc(x.name)}</span><span class="ms">${h.code ? secs(h.ms) : ""}</span>${tag(h.text, h.tone)}`, { arg: x.id, cls: "row" })}</li>`;
      }).join("");
    },
    clist() {
      const q = ui.query.trim().toLowerCase();
      const list = active().filter((x) => (x.name + " " + x.url).toLowerCase().includes(q) &&
        (ui.filter === "all" || (ui.filter === "alert" ? health(x).flag : contract(x).flag)));
      return list.length ? `<ul>${list.map(clientRow).join("")}</ul>`
        : `<p class="empty">${q ? "이름이나 주소가 맞는 고객사가 없어요." : ui.filter === "alert" ? "지금 이상이 있는 고객사가 없어요." : ui.filter === "end" ? "30일 안에 끝나는 계약이 없어요." : "관리 중인 고객사가 없어요."}</p>`;
    },
    health() {
      const x = current();
      if (!x) return "";
      const h = health(x);
      const u = uptime(x, lastDays(30));
      return `<div class="now"><p>${tag(h.text, h.tone)}${h.at ? `<span>${clock(h.at)} 확인</span>` : ""}</p><p>${h.detail}${h.flag && h.since < h.at ? ` ${clock(h.since)}부터 이어지고 있어요.` : ""}</p></div>
        ${x.log.length ? `<div class="chart" data-chart="response" data-arg="${esc(x.id)}"></div>
          <div class="strip-row"><span>최근 30일</span>${strip(x, lastDays(30))}<b>${percent(u.rate)}</b></div>${stripLegend}
          ${keep("log", "점검 기록 표로 보기", logTable(x.log.slice(-10).reverse().map((l) => [x, l]), false))}` : ""}`;
    },
    csum() {
      const all = active().filter((x) => x.log.length);
      const bad = all.filter((x) => health(x).flag).length;
      const last = Math.max(0, ...all.map((x) => x.log.at(-1)[0]));
      return all.length ? `점검한 ${all.length}곳 중 ${bad ? `<b>${bad}곳에 이상이 있어요.</b>` : "이상이 있는 곳은 없어요."} 마지막 점검은 ${ago(last)}이에요.` : "아직 점검한 홈페이지가 없어요.";
    },
    ctable() {
      const days = lastDays(30);
      return active().map((x) => {
        const h = health(x), u = uptime(x, days);
        return `<li><div class="who">${button("pick", esc(x.name), { arg: x.id, cls: "link" })}<span>${esc(x.url.replace(/^https?:\/\//, "") || "주소 없음")}</span></div>
          <div class="state">${tag(h.text, h.tone)}<span>${h.at ? `${ago(h.at)}${h.code ? `, ${secs(h.ms)}` : ""}` : ""}</span></div>
          <div class="days">${strip(x, days)}</div><div class="rate"><b>${percent(u.rate)}</b><span>${u.avg ? `평균 ${secs(u.avg)}` : ""}</span></div>
          ${canCheck(x) ? button("probe", "점검", { arg: x.id, attrs: `aria-label="${esc(x.name)} 지금 점검"` }) : "<span></span>"}</li>`;
      }).join("");
    },
    clog() {
      const rows = active().flatMap((x) => x.log.map((l) => [x, l])).sort((a, b) => b[1][0] - a[1][0]).slice(0, 14);
      return rows.length ? logTable(rows, true) : '<p class="empty">점검 기록이 없어요.</p>';
    },
  };
  function logTable(rows, named) {
    return `<div class="scroll" tabindex="0" role="region" aria-label="점검 기록 표"><table><thead><tr><th scope="col">시각</th>${named ? '<th scope="col">고객사</th>' : ""}<th scope="col">결과</th><th scope="col" class="r">응답 시간</th></tr></thead><tbody>${rows.map(([x, [t, code, ms]]) => {
      const g = grade(code, ms);
      return `<tr><td>${clock(t)}</td>${named ? `<td>${esc(x.name)}</td>` : ""}<td>${tag(g.text, g.tone)}</td><td class="r">${code ? secs(ms) : "없음"}</td></tr>`;
    }).join("")}</tbody></table></div>`;
  }
  // 누르는 중이거나 입력 중인 곳은 건드리지 않고, 내용이 달라진 부분만 바꾼다.
  let pressing = false;
  function paintLive() {
    if (pressing) return;
    for (const el of app.querySelectorAll("[data-live]")) {
      const html = LIVE[el.dataset.live]();
      if (el.dataset.live !== "health" && el._html === html) continue;
      const key = el.contains(document.activeElement) && document.activeElement.dataset.key;
      el.innerHTML = el._html = html;
      if (key) el.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
    }
    tip.hidden = true;
    drawCharts();
    showProgress();
  }
  // 멈추기 버튼은 그대로 두고 숫자만 바꾼다.
  function showProgress() {
    const el = app.querySelector(".progress");
    if (el && ui.run) el.textContent = `${ui.run.total}곳 중 ${ui.run.done}곳 확인`;
  }

  /* ---------- 그래프 ---------- */
  function drawCharts() {
    for (const el of app.querySelectorAll("[data-chart]")) {
      const w = Math.floor(el.clientWidth);
      if (w > 40) el.innerHTML = el.dataset.chart === "response" ? responseChart(client(el.dataset.arg), w) : workChart(w);
    }
  }
  function responseChart(x, W) {
    const log = x.log, H = 168, L = 40, T = 18, B = 24;
    const top = Math.max(2000, ...log.map(([, c, ms]) => (c && c < 400 ? ms : 0))) * 1.05;
    const px = (i) => +(L + (log.length < 2 ? 0 : (i / (log.length - 1)) * (W - L - 12))).toFixed(1);
    const py = (ms) => +(T + (1 - ms / top) * (H - T - B)).toFixed(1);
    let path = "", pen = false;
    const fails = [];
    log.forEach(([, c, ms], i) => {
      if (!c || c >= 400) { fails.push(i); pen = false; return; }
      path += `${pen ? "L" : "M"}${px(i)} ${py(ms)}`;
      pen = true;
    });
    const last = log.at(-1), okLast = last[1] && last[1] < 400;
    const every = Math.max(1, Math.ceil(log.length / (W < 460 ? 3 : 5)));
    return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(x.name)} 최근 ${log.length}번 점검의 응답 시간 그래프. 아래 표에서 값을 볼 수 있어요.">
      ${[0, 1000, 2000].filter((v) => v < top).map((v) => `<path class="grid" d="M${L} ${py(v)}H${W - 12}"/><text x="${L - 8}" y="${py(v)}" dy=".35em" text-anchor="end">${v / 1000}초</text>`).join("")}
      <path class="limit" d="M${L} ${py(SLOW)}H${W - 12}"/><text class="limit-t" x="${L + 2}" y="${py(SLOW) - 6}">느림 기준 1.5초</text>
      ${fails.map((i) => `<path class="fail" d="M${px(i)} ${T}V${H - B}"/><path class="fail-x" d="m${px(i) - 4} ${T - 8} 8 8m0-8-8 8"/>`).join("")}
      <path class="line" d="${path}"/>${okLast ? `<circle class="end" cx="${px(log.length - 1)}" cy="${py(last[2])}" r="4.500"/>` : ""}
      ${log.map(([t], i) => (i % every === 0 && px(i) < W - 60 ? `<text x="${px(i)}" y="${H - 6}">${clock(t).slice(clock(t).indexOf("일") + 2)}</text>` : "")).join("")}
      <path class="cross" d="M0 ${T}V${H - B}" hidden/>
      ${log.map(([t, c, ms], i) => { const s = (W - L - 12) / Math.max(1, log.length - 1); return `<rect class="hover" data-x="${px(i)}" x="${(px(i) - s / 2).toFixed(1)}" y="0" width="${s.toFixed(1)}" height="${H}" data-tip="${clock(t)}|${grade(c, ms).text}${c ? `|${secs(ms)}` : ""}"/>`; }).join("")}</svg>`;
  }
  function workData() {
    return Array.from({ length: 6 }, (_, i) => {
      const m = shiftMonth(thisMonth(), i - 5);
      return D.clients.reduce((s, x) => { const v = monthly(x, m); s.free += v.used; s.paid += v.paid; s.fee += v.fee; return s; }, { m, free: 0, paid: 0, fee: 0 });
    });
  }
  function workChart(W) {
    const data = workData(), H = 210, T = 22, B = 26;
    const max = Math.max(4, ...data.map((d) => d.free + d.paid));
    const slot = W / data.length, bw = Math.min(24, slot * 0.5), k = (H - T - B) / max, base = H - B;
    const cap = (x, y, h) => { const r = Math.min(4, h); return `M${x} ${y + h}v${-(h - r)}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}v${h - r}z`; };
    return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="최근 6개월 완료 작업 수. 아래 표에서 값을 볼 수 있어요."><path class="grid" d="M0 ${base}H${W}"/>${data.map((d, i) => {
      const x = +(i * slot + (slot - bw) / 2).toFixed(1), f = d.free * k, p = d.paid * k, gap = f && p ? 2 : 0;
      return `<g data-tip="${monthName(d.m)}|무상 ${d.free}건, 추가 비용 ${d.paid}건|${won(d.fee)}"><rect class="hover" x="${i * slot}" y="0" width="${slot}" height="${H}"/>
        ${f ? (p ? `<rect class="free" x="${x}" y="${base - f}" width="${bw}" height="${f}"/>` : `<path class="free" d="${cap(x, base - f, f)}"/>`) : ""}
        ${p ? `<path class="paid" d="${cap(x, base - f - p, p - gap)}"/>` : ""}
        <text class="total" x="${x + bw / 2}" y="${base - f - p - 7}" text-anchor="middle">${d.free + d.paid}</text><text x="${x + bw / 2}" y="${H - 7}" text-anchor="middle">${+d.m.slice(5)}월</text></g>`;
    }).join("")}</svg>`;
  }

  /* ---------- 관제판 ---------- */
  function homeView() {
    if (!active().length) return welcome();
    const waits = active().flatMap((x) => x.events.filter((e) => !e.done).map((e) => ({ x, e }))).sort((a, b) => a.e.date.localeCompare(b.e.date));
    const shown = ui.more ? waits : waits.slice(0, 6);
    const more = active().length - SCOPE_MAX;
    return `<section class="stage" aria-label="홈페이지 상태"><div class="wrap">
        <div class="scope-box">${scope()}<p>가운데에 가까울수록 응답이 빨라요. 실패하면 바깥 테두리에 표시해요.</p></div>
        <div class="watch">${live("headline", "div", "headline")}${live("controls", "div", "controls")}
          <ol class="roster" data-live="roster" aria-label="고객사별 마지막 점검">${LIVE.roster()}</ol>
          ${more > 0 ? `<p class="small">나머지 ${more}곳은 고객사 화면에서 볼 수 있어요.</p>` : ""}</div>
        ${live("figures", "dl", "figures")}
      </div></section>
    <div class="wrap desk">
      <section class="todo" aria-labelledby="todo-h"><div class="bar"><h2 id="todo-h">처리할 요청 <small>${waits.length}</small></h2>${button("job", "요청 추가", { ic: "plus", cls: "primary" })}</div>
        ${shown.length ? `<ul class="jobs">${shown.map(({ x, e }) => jobRow(x, e, true)).join("")}</ul>` : '<p class="empty">밀린 요청이 없어요. 새 요청이 오면 여기에 추가하세요.</p>'}
        ${waits.length > 6 ? button("more", ui.more ? "접기" : `${waits.length - 6}건 더 보기`, { cls: "quiet", attrs: `aria-expanded="${!!ui.more}"` }) : ""}</section>
      <section aria-labelledby="quota-h"><h2 id="quota-h">${+thisMonth().slice(5)}월 무상 작업 한도</h2>
        <ul class="quotas">${active().map((x) => { const m = monthly(x, thisMonth()); return `<li><span>${esc(x.name)}</span>${meter(m.used, x.limit)}<b class="${m.used > x.limit ? "over" : ""}">${m.used}/${x.limit}건${m.used > x.limit ? " 초과" : ""}</b></li>`; }).join("")}</ul></section>
      <section class="terms" aria-labelledby="terms-h"><h2 id="terms-h">계약 일정</h2>${timeline()}</section>
      <section aria-labelledby="work-h"><h2 id="work-h">월별 완료 작업</h2><p class="legend"><span class="k good">무상</span><span class="k paid">추가 비용</span></p>
        <div class="chart" data-chart="work"></div>${keep("work", "표로 보기", `<table><thead><tr><th scope="col">월</th><th scope="col" class="r">무상</th><th scope="col" class="r">추가 비용</th><th scope="col" class="r">금액</th></tr></thead><tbody>${workData().map((d) => `<tr><td>${monthName(d.m)}</td><td class="r">${d.free}건</td><td class="r">${d.paid}건</td><td class="r">${won(d.fee)}</td></tr>`).join("")}</tbody></table>`)}</section>
    </div>`;
  }
  const meter = (used, limit) => {
    const w = limit ? Math.min(100, (used / limit) * 100) : used ? 100 : 0;
    return `<span class="meter" aria-hidden="true"><i class="${used > limit ? "over" : ""}" style="width:${w}%"></i></span>`;
  };
  function timeline() {
    const from = `${shiftMonth(thisMonth(), -5)}-01`, to = `${shiftMonth(thisMonth(), 13)}-01`;
    const pos = (d) => Math.min(100, Math.max(0, ((Date.parse(d) - Date.parse(from)) / (Date.parse(to) - Date.parse(from))) * 100));
    const list = active().filter((x) => x.end).sort((a, b) => a.end.localeCompare(b.end));
    if (!list.length) return '<p class="empty">계약 종료일을 넣은 고객사가 없어요.</p>';
    const now = pos(today());
    return `<div class="gantt"><div class="axis" aria-hidden="true"><span></span><svg width="100%" height="20">${[0, 3, 6, 9, 12, 15].map((i) => { const m = shiftMonth(from.slice(0, 7), i); return `<text x="${pos(m + "-01")}%" y="14">${+m.slice(5) === 1 || i === 0 ? `${m.slice(2, 4)}년 ` : ""}${+m.slice(5)}월</text>`; }).join("")}</svg><span></span></div>
      <ul>${list.map((x) => {
        const c = contract(x), a = x.start ? pos(x.start) : 0, b = pos(x.end);
        return `<li>${button("pick", esc(x.name), { arg: x.id, cls: "link" })}<svg width="100%" height="30" aria-hidden="true" data-tip="${esc(`${x.name}|${x.start ? dot(x.start) + "부터 " : ""}${dot(x.end)}까지|월 ${won(x.price)}`)}"><rect class="rail" x="0" y="14" width="100%" height="2"/><rect class="term ${c.tone}" x="${a.toFixed(2)}%" y="9" width="${Math.max(0.6, b - a).toFixed(2)}%" height="12" rx="4"/><rect class="now" x="${now.toFixed(2)}%" y="0" width="2" height="30"/></svg>
          <span class="left ${c.tone}">${c.left < 0 ? "종료됨" : c.left === 0 ? "오늘 종료" : `${c.left}일 남음`}</span></li>`;
      }).join("")}</ul><p class="legend"><span class="k today">오늘</span><span class="k good">계약 기간</span><span class="k warn">30일 안에 종료</span></p></div>`;
  }
  function welcome() {
    return `<section class="stage"><div class="wrap blank"><h1 tabindex="-1">홈페이지 유지보수를<br>한곳에서 관리하세요</h1><p>고객사를 추가하면 상태 점검, 수정 요청, 월간 보고서가 이어져요.</p>
      <div class="controls">${button("add", "고객사 추가", { ic: "plus", cls: "lamp" })}${button("files", "백업 가져오기", { cls: "ghost" })}${D.clients.length ? button("kept", "보관한 고객사 보기", { cls: "ghost" }) : ""}</div></div></section>`;
  }

  /* ---------- 고객사 ---------- */
  function clientRow(x) {
    const m = monthly(x), h = health(x), c = contract(x);
    const wait = x.events.filter((e) => !e.done).length;
    const flags = x.archived ? "" : (h.flag ? tag(h.text, h.tone) : "") + (c.flag ? tag(c.text, c.tone) : "") + (m.used > x.limit ? tag("무상 한도 초과", "warn") : "");
    return `<li>${button("pick", `<span class="name">${esc(x.name)}</span><span class="meta"><span>대기 ${wait}건</span><span>무상 ${m.used}/${x.limit}건</span></span>${flags ? `<span class="tags">${flags}</span>` : ""}`, { arg: x.id, cls: "client", attrs: x.id === D.id ? 'aria-current="true"' : "" })}</li>`;
  }
  function jobRow(x, e, named) {
    const late = !e.done && e.date < today();
    const locked = x.archived ? "disabled" : "";
    return `<li class="${e.done ? "is-done" : ""}"><label class="tick"><input type="checkbox" data-toggle="${esc(e.id)}" data-client="${esc(x.id)}" data-key="toggle:${esc(e.id)}" ${e.done ? "checked" : ""} ${locked}><span class="box">${icon("check", 16)}</span>${sr(`${esc(e.title)} 완료`)}</label>
      <div class="what"><p>${esc(e.title)}</p><p class="meta">${named ? `<b>${esc(x.name)}</b>` : ""}<span>${esc(e.kind)}</span>${e.who ? `<span>${esc(e.who)}</span>` : ""}<time datetime="${e.date}">${md(e.date)}</time>${late ? '<span class="late">예정일 지남</span>' : ""}</p></div>
      <span class="fee ${e.fee ? "paid" : ""}">${e.fee ? won(e.fee) : "무상"}</span>
      ${x.archived ? "" : `<button type="button" class="quiet" data-act="editJob" data-arg="${esc(e.id)}" data-client="${esc(x.id)}" data-key="editJob:${esc(e.id)}" aria-label="${esc(e.title)} 수정">수정</button>`}</li>`;
  }
  function clientsView() {
    if (!D.clients.length) return welcome();
    const kept = D.clients.filter((x) => x.archived);
    const chip = (id, text, n) => button("filter", `${text} <b>${n}</b>`, { arg: id, cls: "chip", attrs: `aria-pressed="${ui.filter === id}"` });
    return `<div class="wrap split ${ui.open ? "opened" : ""}"><aside aria-label="고객사 목록"><div class="bar"><h1 tabindex="-1">고객사</h1>${button("add", "추가", { ic: "plus", attrs: 'aria-label="고객사 추가"' })}</div>
        <label class="search">${sr("고객사 찾기")}<input type="search" data-field="query" data-key="query" placeholder="이름이나 주소로 찾기" value="${esc(ui.query)}"></label>
        <div class="chips" role="group" aria-label="목록 좁히기">${chip("all", "전체", active().length)}${chip("alert", "이상", active().filter((x) => health(x).flag).length)}${chip("end", "계약 임박", active().filter((x) => contract(x).flag).length)}</div>
        ${live("clist", "div", "clist")}
        ${kept.length ? `${button("kept", `보관한 고객사 ${kept.length}곳`, { cls: "quiet", attrs: `aria-expanded="${ui.kept}"` })}${ui.kept ? `<ul class="clist">${kept.map(clientRow).join("")}</ul>` : ""}` : ""}</aside>
      ${detail(current())}</div>`;
  }
  function detail(x) {
    if (!x) return `<article class="detail"><p class="empty">목록에서 고객사를 고르세요.</p></article>`;
    const m = monthly(x), c = contract(x), over = m.used - x.limit;
    const jobs = m.jobs.filter((e) => ui.jobs === "all" || e.done === (ui.jobs === "done"));
    const term = x.start && x.end ? Math.min(100, Math.max(0, ((Date.parse(today()) - Date.parse(x.start)) / Math.max(DAY, Date.parse(x.end) - Date.parse(x.start))) * 100)) : null;
    const chip = (id, text, n) => button("jobs", `${text} <b>${n}</b>`, { arg: id, cls: "chip", attrs: `aria-pressed="${ui.jobs === id}"` });
    return `<article class="detail" aria-labelledby="detail-h">${button("list", "고객사 목록", { ic: "left", cls: "quiet back" })}
      <header><div><h2 id="detail-h" tabindex="-1">${esc(x.name)}</h2><p class="site">${x.url ? `${esc(x.url)} ${button("copy", sr("주소 복사"), { ic: "copy", arg: x.id, cls: "square mini" })}` : "홈페이지 주소 없음"}</p></div>
        <div class="actions">${x.archived ? "" : button("edit", "고객 설정", { arg: x.id })}${button("archive", x.archived ? "보관 해제" : "보관", { arg: x.id })}${button("report", "월간 보고서", { ic: "report", cls: "primary", arg: x.id })}</div></header>
      ${x.archived ? '<p class="notice">보관한 고객사예요. 기록은 볼 수 있고, 고치려면 보관을 해제하세요.</p>' : ""}
      <section class="deal" aria-label="계약"><div><h3>계약</h3><p class="money">월 ${won(x.price)}</p></div>
        <div class="term">${term === null ? `<p>${x.end ? `${dot(x.end)}까지` : "계약 기간을 아직 넣지 않았어요."}</p>` : `<span class="meter"><i style="width:${term}%" class="${c.tone === "bad" ? "over" : ""}"></i></span><p><span>${dot(x.start)}</span><span>${dot(x.end)}</span></p>`}</div>
        <div class="renew">${tag(c.text, c.tone)}${x.archived || !x.end ? "" : button("renew", "1년 연장", { arg: x.id })}</div></section>
      <section class="requests" aria-labelledby="jobs-h"><div class="bar"><h3 id="jobs-h">요청과 작업</h3>${monthBar()}${x.archived ? "" : button("job", "요청 추가", { ic: "plus", cls: "primary", arg: x.id })}</div>
        <dl class="sum"><div class="q"><dt>무상 한도</dt><dd>${meter(m.used, x.limit)}<b class="${over > 0 ? "over" : ""}">${m.used}/${x.limit}건</b></dd></div><div><dt>대기</dt><dd><b>${m.waiting}건</b></dd></div><div><dt>추가 비용</dt><dd><b>${won(m.fee)}</b></dd></div></dl>
        ${over > 0 ? `<p class="notice warn">무상 한도를 ${over}건 넘었어요. 추가 비용은 자동으로 청구하지 않으니, 비용을 받을 작업은 금액을 넣어 두세요.</p>` : ""}
        <div class="chips" role="group" aria-label="작업 상태">${chip("all", "전체", m.jobs.length)}${chip("wait", "대기", m.waiting)}${chip("done", "완료", m.done.length)}</div>
        ${jobs.length ? `<ul class="jobs">${jobs.map((e) => jobRow(x, e)).join("")}</ul>` : `<p class="empty">${monthName(D.month)}에 ${ui.jobs === "wait" ? "기다리는 요청이" : ui.jobs === "done" ? "완료한 작업이" : "기록한 요청이"} 없어요.</p>`}</section>
      <section class="health" aria-labelledby="health-h"><div class="bar"><h3 id="health-h">홈페이지 점검</h3>${canCheck(x) ? button("probe", "지금 점검", { arg: x.id }) : ""}</div>${live("health")}
        ${canCheck(x) ? `<label class="sim"><span><b>가상 상황 바꿔 보기</b><small>장애를 골라 점검하면 장애 요청이 자동으로 등록돼요.</small></span><select data-field="sim" data-key="sim">${Object.entries(SIMS).map(([k, t]) => `<option value="${k}" ${x.sim === k ? "selected" : ""}>${t}</option>`).join("")}</select></label>` : ""}</section></article>`;
  }

  /* ---------- 점검 기록 ---------- */
  function checksView() {
    return `<div class="wrap checks"><header><div><h1 tabindex="-1">점검 기록</h1>${live("csum", "p", "lead")}</div>${live("controls", "div", "controls")}</header>
      <p class="explain">체험판이라 실제 홈페이지에는 접속하지 않아요. 자동 점검을 켜 두면 ${AUTO_SECONDS}초마다 한 곳씩 가상 결과를 기록해요.</p>
      ${active().length ? `<ul class="table" data-live="ctable">${LIVE.ctable()}</ul>${stripLegend}<h2>최근 기록</h2>${live("clog")}` : '<p class="empty">관리 중인 고객사가 없어요.</p>'}</div>`;
  }

  /* ---------- 월간 보고서 ---------- */
  function reportView() {
    if (!D.clients.length) return welcome();
    const x = current();
    const list = D.clients.filter((c) => !c.archived || c.id === x?.id);
    const key = `${x.id}:${D.month}`;
    const sent = D.sent[key];
    return `<div class="wrap reports"><aside class="no-print" aria-label="보고서 고르기"><h1 tabindex="-1">월간 보고서</h1>${monthBar()}
        <label class="pick-one">고객사<select data-field="client" data-key="client">${list.map((c) => `<option value="${esc(c.id)}" ${c.id === x.id ? "selected" : ""}>${esc(c.name)}${D.sent[`${c.id}:${D.month}`] ? " (전달함)" : ""}</option>`).join("")}</select></label>
        <label>담당자 의견<textarea data-field="note" data-key="note" rows="5" maxlength="600" placeholder="고객에게 전할 말을 적으면 보고서에 바로 들어가요.">${esc(D.notes[key] ?? "")}</textarea></label>
        <label class="line"><input type="checkbox" data-field="waiting" data-key="waiting" ${D.waiting ? "checked" : ""}>대기 중인 요청도 넣기</label>
        <div class="stack">${button("print", "인쇄하거나 PDF로 저장", { ic: "print", cls: "primary" })}${button("sent", sent ? "전달 표시 지우기" : "전달했다고 표시", { ic: sent ? "undo" : "check" })}</div>
        <p class="small">${sent ? `${md(sent)}에 전달했다고 표시했어요.` : `이달 보고서 ${active().filter((c) => D.sent[`${c.id}:${D.month}`]).length}/${active().length}곳 전달`}</p></aside>
      ${sheet(x)}</div>`;
  }
  function sheet(x) {
    const m = monthly(x), over = m.used - x.limit;
    const days = monthDays(D.month), u = uptime(x, days);
    const waiting = m.jobs.filter((e) => !e.done).reverse();
    const rows = (list) => list.map((e) => `<tr><td>${md(e.date)}</td><td>${esc(e.title)}</td><td class="kind">${esc(e.kind)}</td><td class="r">${e.fee ? won(e.fee) : "무상"}</td></tr>`).join("");
    const head = (d, f) => `<thead><tr><th scope="col">${d}</th><th scope="col">작업 내용</th><th scope="col" class="kind">종류</th><th scope="col" class="r">${f}</th></tr></thead>`;
    return `<article class="sheet" aria-label="보고서 미리 보기"><header><p>${esc(x.agency)}</p><h2>${monthName(D.month)}<br>홈페이지 유지보수 보고서</h2></header>
      <dl class="who"><div><dt>고객사</dt><dd>${esc(x.name)}</dd></div>${x.url ? `<div><dt>홈페이지</dt><dd>${esc(x.url)}</dd></div>` : ""}${x.end ? `<div><dt>계약 기간</dt><dd>${x.start ? dot(x.start) + "부터 " : ""}${dot(x.end)}까지</dd></div>` : ""}<div><dt>작성일</dt><dd>${dot(today())}</dd></div></dl>
      <dl class="totals"><div><dt>완료한 작업</dt><dd>${m.done.length}건</dd></div><div><dt>무상 작업</dt><dd>${m.used}/${x.limit}건</dd></div><div><dt>추가 비용</dt><dd>${won(m.fee)}</dd></div></dl>
      ${over > 0 ? `<p>월 무상 한도 ${x.limit}건을 ${over}건 넘겨 작업했어요.</p>` : ""}
      <section><h3>완료한 작업</h3>${m.done.length ? `<table>${head("날짜", "비용")}<tbody>${rows([...m.done].reverse())}</tbody>${m.fee ? `<tfoot><tr><td colspan="2">추가 비용 합계</td><td class="kind"></td><td class="r">${won(m.fee)}</td></tr></tfoot>` : ""}</table>` : '<p class="empty">이달에 완료한 작업이 없어요.</p>'}</section>
      ${D.waiting && waiting.length ? `<section><h3>대기 중인 요청</h3><table>${head("예정일", "예상 비용")}<tbody>${rows(waiting)}</tbody></table></section>` : ""}
      <section><h3>홈페이지 점검</h3>${u.n ? `<p>${num(u.n)}번 점검해 정상 응답률 <b>${percent(u.rate)}</b>, 평균 응답 시간 <b>${u.avg ? secs(u.avg) : "없음"}</b>였어요.${u.bad ? ` 응답 실패는 ${u.bad}번 있었어요.` : ""}</p>${strip(x, days)}<p class="ends"><span>1일</span><span>${days.length}일</span></p>${stripLegend}` : "<p>이달의 점검 기록이 없어요.</p>"}</section>
      <section class="note" id="sheet-note">${noteHtml(D.notes[`${x.id}:${D.month}`])}</section>
      <footer>작업일을 기준으로 정리했어요. 추가 비용은 담당자가 입력한 금액의 합계예요. 체험판에서 만든 가상 보고서예요.</footer></article>`;
  }
  const noteHtml = (t) => (t?.trim() ? `<h3>담당자 의견</h3><p>${esc(t.trim())}</p>` : "");

  /* ---------- 그리기 ---------- */
  function paint() {
    if (!current()) D.id = active()[0]?.id ?? D.clients[0]?.id ?? null;
    const focus = document.activeElement?.dataset?.key;
    const inApp = app.contains(document.activeElement);
    const nav = Object.entries(VIEWS).map(([id, t]) => `<a href="#${id}" data-key="nav:${id}" ${D.view === id ? 'aria-current="page"' : ""}>${icon(id, 20)}<span>${t}</span></a>`).join("");
    app.innerHTML = `<header class="mast"><a class="skip" href="#main" data-act="skip">본문으로 건너뛰기</a><div class="wrap"><a class="brand" href="#home" aria-label="웹지킴이 관제판">${MARK}<b>웹지킴이</b></a><nav aria-label="웹지킴이 메뉴">${nav}</nav>
      <div class="tools">${button("files", "백업", { ic: "file", cls: "ghost" })}${button("help", "도움말", { ic: "help", cls: "ghost" })}</div></div></header>
      <main id="main" tabindex="-1" class="v-${D.view}">${{ home: homeView, clients: clientsView, checks: checksView, report: reportView }[D.view]()}</main>`;
    document.title = `${VIEWS[D.view]} | 웹지킴이 체험판`;
    for (const el of app.querySelectorAll("[data-live]")) el._html = LIVE[el.dataset.live]();
    tip.hidden = true;
    drawCharts();
    showProgress();
    if (inApp && focus) app.querySelector(`[data-key="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
  }
  function focusTitle(selector = "main h1, main h2") {
    app.querySelector(selector)?.focus({ preventScroll: true });
    const mast = app.querySelector(".mast");
    if (mast.getBoundingClientRect().top <= 0) mast.scrollIntoView();
    if (scrollY > app.offsetTop) scrollTo(0, app.offsetTop);
  }
  // 주소의 # 뒤가 화면을 정하므로 브라우저의 뒤로 가기도 그대로 쓸 수 있다.
  function go(view, id, open = !!id) {
    const hash = `#${view}${id && open ? "/" + encodeURIComponent(id) : ""}`;
    if (id) D.id = id;
    if (location.hash === hash) route();
    else location.hash = hash;
  }
  function readHash() {
    const [view, raw] = location.hash.slice(1).split("/");
    if (!Object.hasOwn(VIEWS, view)) return false;
    let id;
    try { id = raw && decodeURIComponent(raw); } catch { id = ""; }
    D.view = view;
    if (id && client(id)) D.id = id;
    ui.open = view === "clients" && !!id && !!client(id);
    return true;
  }
  function route() {
    if (!readHash()) { D.view = "home"; ui.open = false; }
    if (dialog.open) closeDialog();
    persist();
    paint();
    focusTitle(ui.open ? "#detail-h" : "main h1");
  }

  /* ---------- 알림 ---------- */
  let toastTimer;
  function toast(text, action) {
    clearTimeout(toastTimer);
    toastBox.innerHTML = `<p>${esc(text)}</p>${action ? `<button type="button">${icon("undo", 16)}${action.label}</button>` : ""}`;
    toastBox.className = "on";
    if (action) toastBox.querySelector("button").onclick = () => { hideToast(); action.run(); };
    const wait = () => (toastTimer = setTimeout(() => (toastBox.matches(":hover, :focus-within") ? wait() : hideToast()), action ? 8000 : 4000));
    wait();
  }
  function hideToast() { clearTimeout(toastTimer); toastBox.className = ""; toastBox.innerHTML = ""; }

  /* ---------- 모의 점검 ---------- */
  const between = (a, b) => Math.round(a + Math.random() * (b - a));
  function fakeCheck(x) {
    const was = health(x);
    const [code, ms] = x.sim === "down" ? [0, 6000] : x.sim === "error" ? [503, between(180, 420)]
      : x.sim === "slow" ? [200, between(1650, 2700)] : [200, Math.min(1400, between(x.base * 0.85, x.base * 1.2))];
    x.log.push([Date.now(), code, ms]);
    x.log = x.log.slice(-LOG_MAX);
    const day = (x.days[today()] ||= [0, 0, 0, 0]);
    day[0]++;
    if (!code || code >= 400) day[1]++;
    else { if (ms >= SLOW) day[2]++; day[3] += ms; }
    const h = health(x);
    let made = false;
    if (h.tone === "bad" && was.tone !== "bad" && !x.events.some((e) => e.auto && !e.done)) {
      x.events.unshift({ id: newId(), title: `자동 점검: ${h.text} 확인`, kind: "장애", fee: 0, done: false, who: "자동 점검", date: today(), auto: true });
      made = true;
    }
    return { h, made, recovered: was.tone === "bad" && h.tone !== "bad" };
  }
  function probe(id) {
    const x = client(id);
    if (!x || !canCheck(x)) return;
    aim(id);
    const r = fakeCheck(x);
    persist();
    if (r.made) paint(); else paintLive();
    toast(`${x.name}: ${r.h.text}${r.h.code ? `, ${secs(r.h.ms)}` : ""}.${r.made ? " 장애 요청을 등록했어요." : r.recovered ? " 다시 응답하기 시작했어요." : ""}`);
  }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function runAll() {
    const list = active().filter(canCheck);
    if (ui.run) return;
    if (!list.length) return toast("점검할 https 주소가 없어요. 고객 설정에서 홈페이지 주소를 넣어 주세요.");
    const run = (ui.run = { done: 0, total: list.length, stop: false });
    const count = { good: 0, warn: 0, bad: 0 };
    let made = 0;
    paintLive();
    for (const { id } of list) {
      aim(id);
      await sleep(calm.matches ? 120 : 480);
      while (hold) await sleep(300);
      if (run.stop) break;
      const x = client(id);
      run.done++;
      if (x && canCheck(x)) {
        const r = fakeCheck(x);
        count[r.h.tone]++;
        made += r.made;
        persist();
      }
      paintLive();
    }
    ui.run = null;
    if (made && !dialog.open && !typing()) paint(); else paintLive();
    app.querySelector('[data-act="runAll"]') && document.activeElement === document.body && !dialog.open && app.querySelector('[data-act="runAll"]').focus({ preventScroll: true });
    toast(run.stop ? `점검을 멈췄어요. ${run.done}곳까지 확인했어요.` : `${run.done}곳을 점검했어요. 정상 ${count.good}, 느림 ${count.warn}, 실패 ${count.bad}.${made ? ` 장애 요청 ${made}건을 등록했어요.` : ""}`);
  }
  const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? "");
  let hold = 0; // 공통 막대(초기화 등)를 누른 직후에는 자동 저장을 잠시 멈춘다.
  let ticks = 0, turn = 0;
  setInterval(() => {
    if (hold) return void hold--;
    if (!D.auto || ui.run || dialog.open || document.hidden || pressing || typing() || D.view === "report") return;
    if (++ticks % AUTO_SECONDS) return;
    const list = active().filter(canCheck);
    if (!list.length) return;
    const x = list[turn++ % list.length];
    aim(x.id);
    const r = fakeCheck(x);
    persist();
    if (r.made) { paint(); toast(`${x.name}: ${r.h.text}. 장애 요청을 등록했어요.`); } else paintLive();
  }, 1000);

  /* ---------- 입력 창 ---------- */
  let submit = null, dirty = false, opener = null;
  function openDialog(title, body, action, onSubmit) {
    submit = onSubmit;
    dirty = false;
    if (!dialog.open) opener = document.activeElement?.dataset?.key;
    dialog.innerHTML = `<form novalidate><div class="bar"><h2 id="dialog-title">${title}</h2><button type="button" class="square" data-close>${icon("close")}${sr("닫기")}</button></div>${body}<p class="problem" role="alert" hidden></p>
      ${action ? `<div class="actions end"><button type="button" data-close>취소</button><button type="submit" class="primary">${action}</button></div>` : ""}<div class="leave" role="alert" hidden><p>작성 중인 내용이 있어요.</p><button type="button" data-stay>계속 작성</button><button type="button" class="danger" data-leave>버리고 닫기</button></div></form>`;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    dialog.querySelector("[autofocus]")?.focus();
  }
  function closeDialog() { dirty = false; if (dialog.open) dialog.close(); }
  function askClose() {
    if (!dirty) return closeDialog();
    dialog.querySelector(".leave").hidden = false;
    dialog.querySelector("[data-stay]").focus();
  }
  function problem(text, name) {
    const p = dialog.querySelector(".problem");
    p.textContent = text;
    p.hidden = !text;
    dialog.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
    const el = name && dialog.querySelector(`[name="${name}"]`);
    if (el) { el.setAttribute("aria-invalid", "true"); el.focus(); }
  }
  const field = (label, name, value, attrs = "", hint = "") =>
    `<label>${label}<input name="${name}" value="${esc(value)}" ${attrs}>${hint ? `<small data-hint="${name}">${hint}</small>` : ""}</label>`;
  const number = (max) => `type="number" inputmode="numeric" min="0" max="${max}"`;
  const date = 'type="date" min="2000-01-01" max="2099-12-31"';

  function clientDialog(x) {
    openDialog(x ? "고객 설정" : "고객사 추가",
      field("고객사 이름", "name", x?.name, 'maxlength="60" autocomplete="off" autofocus') +
      field("홈페이지 주소 (선택)", "url", x?.url, 'inputmode="url" maxlength="250" autocomplete="off" placeholder="https://"', "https 주소를 넣으면 모의 점검 대상이 돼요.") +
      `<div class="pair">${field("월 계약 금액 (원)", "price", x?.price ?? 100000, number(999999999))}${field("월 무상 작업 한도 (건)", "limit", x?.limit ?? 3, number(999))}</div>
       <div class="pair">${field("계약 시작일 (선택)", "start", x ? x.start : today(), date)}${field("계약 종료일 (선택)", "end", x ? x.end : addDays(nextYear(today()), -1), date)}</div>` +
      field("내 업체 이름", "agency", x?.agency ?? D.clients[0]?.agency ?? "초록등대 웹스튜디오", 'maxlength="60" autocomplete="off"', "이 고객사의 보고서 맨 위에 표시돼요."),
      x ? "설정 저장" : "고객사 추가",
      (v, form) => {
        const name = v.name.trim(), agency = v.agency.trim(), url = siteUrl(v.url), limit = whole(v.limit, 999), price = whole(v.price, 999999999);
        if (!name) return problem("고객사 이름을 입력하세요.", "name");
        if (D.clients.some((c) => c !== x && c.name === name)) return problem("같은 이름의 고객사가 이미 있어요.", "name");
        if (url === null) return problem("홈페이지 주소를 확인하세요. 예: https://site.example", "url");
        if (price === null) return problem("월 계약 금액은 0 이상의 숫자로 입력하세요.", "price");
        if (limit === null) return problem("월 무상 한도는 0~999 사이 숫자로 입력하세요.", "limit");
        for (const k of ["start", "end"]) if (form.elements[k].validity.badInput || (v[k] && !realDay(v[k]))) return problem(`계약 ${k === "start" ? "시작일" : "종료일"}을 확인하세요.`, k);
        if (v.start && v.end && v.end < v.start) return problem("계약 종료일은 시작일보다 뒤여야 해요.", "end");
        if (!agency) return problem("내 업체 이름을 입력하세요.", "agency");
        const next = { name, agency, url, limit, price, start: v.start, end: v.end };
        closeDialog();
        if (x) {
          const moved = x.url !== url;
          commit(() => { Object.assign(x, next); if (moved) Object.assign(x, { log: [], days: {}, sim: "ok" }); });
          toast(moved ? "저장했어요. 주소가 바뀌어 점검 기록을 새로 시작해요." : "고객 설정을 저장했어요.");
        } else {
          const id = newId();
          D.clients.unshift({ id, ...next, archived: false, base: between(240, 700), sim: "ok", events: [], days: {}, log: [] });
          ui.query = ""; ui.filter = "all";
          persist();
          go("clients", id);
          toast(`새 고객사 ${name}, 목록에 추가했어요.`);
        }
      });
  }
  function jobDialog(x, j) {
    const list = active();
    if (!list.length) return clientDialog();
    const owner = x ?? list[0];
    const first = D.view !== "clients" || D.month === thisMonth() ? today() : `${D.month}-01`;
    openDialog(j ? "요청 수정" : "요청 추가",
      (x ? `<p class="for">${esc(x.name)}</p>` : `<label>고객사<select name="client">${list.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}</select></label>`) +
      `<label>요청 내용<textarea name="title" rows="3" maxlength="300" autofocus placeholder="예: 메인 배너를 새 이미지로 교체">${esc(j?.title)}</textarea></label>
      <fieldset class="kinds"><legend>종류</legend>${KINDS.map((k) => `<label><input type="radio" name="kind" value="${k}" ${k === (j?.kind ?? "수정") ? "checked" : ""}><span>${k}</span></label>`).join("")}</fieldset>
      <div class="pair">${field("작업일 또는 예정일", "date", j?.date ?? first, date)}${field("추가 비용 (원)", "fee", j?.fee ?? 0, number(999999999), " ")}</div>` +
      field("요청한 곳 (선택)", "who", j?.who, 'maxlength="30" autocomplete="off" placeholder="예: 마케팅팀"') +
      `<label class="line"><input type="checkbox" name="done" ${j?.done ? "checked" : ""}>이미 완료한 작업이에요</label>${j ? `<button type="button" class="danger" data-remove>요청 삭제</button>` : ""}`,
      j ? "수정 저장" : "요청 추가",
      (v, form) => {
        const title = v.title.trim(), fee = whole(v.fee, 999999999), done = form.elements.done.checked;
        if (!title) return problem("요청 내용을 입력하세요.", "title");
        if (!realDay(v.date)) return problem("날짜를 확인하세요.", "date");
        if (done && v.date > today()) return problem("완료한 작업의 날짜는 오늘까지만 넣을 수 있어요.", "date");
        if (fee === null) return problem("추가 비용은 0 이상의 숫자로 입력하세요.", "fee");
        const target = x ?? client(v.client);
        const next = { title, kind: v.kind, fee, done, who: v.who.trim(), date: v.date };
        closeDialog();
        const saved = commit(() => {
          if (j) Object.assign(target.events.find((e) => e.id === j.id), next);
          else target.events.unshift({ id: newId(), ...next });
          if (D.view === "clients") { D.month = v.date.slice(0, 7); ui.jobs = "all"; }
        });
        refocus();
        undoable(j ? "요청을 수정했어요." : `${target.name}에 요청을 추가했어요.`, saved);
      });
    if (j) dialog.querySelector("[data-remove]").onclick = () => {
      closeDialog();
      undoable("요청을 삭제했어요.", commit(() => (x.events = x.events.filter((e) => e.id !== j.id))));
      refocus();
    };
    feeHint(owner, j);
    dialog.oninput = () => feeHint(x ?? client(dialog.querySelector("[name=client]")?.value), j);
  }
  function feeHint(x, j) {
    const form = dialog.querySelector("form"), hint = form?.querySelector('[data-hint="fee"]');
    if (!hint || !x) return;
    const fee = whole(form.elements.fee.value, 999999999);
    const used = x.events.filter((e) => e !== j && e.done && !e.fee && e.date.startsWith(form.elements.date.value.slice(0, 7))).length;
    hint.textContent = fee === null ? "숫자만 입력하세요." : fee ? `${won(fee)}이에요. 무상 한도에서 빼지 않아요.`
      : used >= x.limit ? `0원은 무상이에요. 그달 한도 ${x.limit}건을 이미 다 썼어요.` : `0원은 무상이에요. 그달 한도가 ${x.limit - used}건 남았어요.`;
  }

  /* ---------- 백업 ---------- */
  function filesDialog() {
    openDialog("백업", `<p>고객사, 계약, 요청 기록을 파일 하나로 저장하고 다시 가져올 수 있어요. 파일은 이 컴퓨터에만 저장돼요.</p>
      <button type="button" class="primary wide" data-export ${D.clients.length ? "" : "disabled"}>${icon("file")}백업 파일 저장</button>
      <label>백업 파일 가져오기<input type="file" name="file" accept=".json,application/json"><small>웹지킴이에서 저장한 .json 파일이에요. 지금 기록은 지우지 않고 뒤에 더해요.</small></label>`);
    const save = dialog.querySelector("[data-export]");
    save.onclick = exportFile;
    dialog.querySelector("[name=file]").onchange = async (e) => {
      const file = e.target.files[0];
      problem("");
      if (!file) return;
      try {
        if (file.size > 1500000) throw new Error("파일이 너무 커요. 체험판에서는 1.5MB까지만 가져올 수 있어요.");
        previewImport(parseBackup(await file.text()));
      } catch (err) { dirty = false; problem(err.message, "file"); }
    };
  }
  function exportFile() {
    const sites = D.clients.map((x) => ({
      name: x.name, url: x.url, limit: x.limit, price: x.price, start: x.start, end: x.end, agency: x.agency, archived: x.archived,
      jobs: x.events.map(({ title, kind, who, fee, date: d, done }) => ({ title, kind, who, fee, date: d, done })),
    }));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ agency: D.clients[0].agency, sites }, null, 1)], { type: "application/json" }));
    a.download = `webkeeper-${today()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast(`고객사 ${sites.length}곳의 기록을 파일로 저장했어요.`);
    closeDialog();
  }
  function parseBackup(raw) {
    let file;
    try { file = JSON.parse(raw); } catch { throw new Error("파일을 읽지 못했어요. 웹지킴이 백업 파일(.json)인지 확인하세요."); }
    if (!Array.isArray(file?.sites)) throw new Error("웹지킴이 백업 파일이 아니에요. 고객사 목록이 없어요.");
    if (!file.sites.length) throw new Error("백업 파일에 고객사가 없어요.");
    if (file.sites.length > 100) throw new Error("체험판에서는 한 번에 100곳까지만 가져올 수 있어요.");
    const text = (v, max) => typeof v === "string" && v.trim() && v.length <= max;
    const amount = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;
    const agency = text(file.agency, 150) ? file.agency.trim() : "내 업체";
    return file.sites.map((s, i) => {
      if (!text(s?.name, 150)) throw new Error(`${i + 1}번째 고객사의 이름을 확인하세요.`);
      const who = `${i + 1}번째 고객사 '${s.name.slice(0, 30)}'`;
      if (!amount(s.limit, 9999)) throw new Error(`${who}의 월 무상 한도를 확인하세요.`);
      if (s.price != null && !amount(s.price, 999999999)) throw new Error(`${who}의 월 계약 금액을 확인하세요.`);
      const url = s.url == null ? "" : typeof s.url === "string" ? siteUrl(s.url) : null;
      if (url === null) throw new Error(`${who}의 홈페이지 주소를 확인하세요.`);
      for (const k of ["start", "end"]) if (s[k] && !realDay(s[k])) throw new Error(`${who}의 계약 기간을 확인하세요.`);
      if (!Array.isArray(s.jobs)) throw new Error(`${who}의 작업 목록이 없어요.`);
      const events = s.jobs.map((j, n) => {
        if (!text(j?.title, 300) || !amount(j.fee, 999999999) || typeof j.done !== "boolean" || !realDay(j.date))
          throw new Error(`${who}의 ${n + 1}번째 작업에서 내용, 날짜, 비용, 상태를 확인하세요.`);
        return { id: newId() + n, title: j.title.trim(), kind: KINDS.includes(j.kind) ? j.kind : "수정", who: text(j.who, 30) ? j.who.trim() : "", fee: j.fee, date: j.date, done: j.done };
      });
      return { id: newId() + "s" + i, name: s.name.trim(), agency: text(s.agency, 150) ? s.agency.trim() : agency, url, limit: s.limit, price: s.price ?? 0, start: s.start || "", end: s.end || "", archived: s.archived === true, base: between(240, 700), sim: "ok", events, days: {}, log: [] };
    });
  }
  function previewImport(sites) {
    const names = new Set(D.clients.map((x) => x.name));
    openDialog("가져올 고객사 확인", `<fieldset class="picks"><legend>고객사 ${sites.length}곳, 작업 ${sites.reduce((n, s) => n + s.events.length, 0)}건</legend>${sites.map((s, i) => {
      const same = names.has(s.name);
      return `<label class="line"><input type="checkbox" name="site" value="${i}" ${same ? "" : "checked"}><span><b>${esc(s.name)}</b><small>작업 ${s.events.length}건${same ? ", 같은 이름이 이미 있어요" : ""}</small></span></label>`;
    }).join("")}</fieldset>`, "선택한 고객사 가져오기", (v, form) => {
      const picked = [...form.querySelectorAll("[name=site]:checked")].map((el) => sites[el.value]);
      if (!picked.length) return problem("가져올 고객사를 고르세요.");
      closeDialog();
      const { ok } = commit(() => D.clients.push(...picked));
      if (ok) toast(`고객사 ${picked.length}곳을 가져왔어요.`);
      go("clients", picked[0].id);
    });
  }
  function helpDialog() {
    openDialog("도움말", `<div class="help"><h3>이렇게 써 보세요</h3><ol><li>관제판에서 '전체 점검 실행'을 눌러 응답 상태를 확인해요.</li><li>처리할 요청의 네모 칸을 눌러 완료로 바꿔요.</li><li>고객사 화면에서 가상 상황을 '서버 오류 503'으로 바꾸고 점검해요. 장애 요청이 저절로 생겨요.</li><li>월간 보고서에 의견을 적고 인쇄하거나 PDF로 저장해요.</li></ol>
      <h3>무상 한도는 어떻게 세나요?</h3><p>작업일이 그달이고, 완료했고, 추가 비용이 0원인 작업만 세요.</p>
      <h3>실제 홈페이지도 점검하나요?</h3><p>체험판은 접속하지 않고 가상 결과를 만들어요. 화면에 보이는 고객사와 금액도 모두 가상이에요.</p>
      <h3>기록은 어디에 남나요?</h3><p>지금 열어 둔 브라우저 탭에만 남아요. 탭을 닫으면 사라지니 필요하면 백업 파일로 저장하세요.</p></div>`);
  }

  /* ---------- 동작 ---------- */
  function refocus() {
    const el = opener && app.querySelector(`[data-key="${CSS.escape(opener)}"]`);
    (el ?? app.querySelector("main"))?.focus({ preventScroll: true });
  }
  async function copyUrl(x) {
    try { await navigator.clipboard.writeText(x.url); toast("홈페이지 주소를 복사했어요."); }
    catch { toast(`복사하지 못했어요. 주소를 직접 골라 복사하세요: ${x.url}`); }
  }
  function printReport() {
    const x = current(), title = document.title;
    document.title = `${x.name} ${monthName(D.month)} 유지보수 보고서`;
    addEventListener("afterprint", () => (document.title = title), { once: true });
    window.print();
  }
  function setMonth(m) {
    if (m < "2000-01" || m > "2099-12") return;
    D.month = m;
    persist();
    paint();
  }
  const ACT = {
    skip: () => app.querySelector("main").focus(),
    help: helpDialog,
    files: filesDialog,
    add: () => clientDialog(),
    edit: (id) => clientDialog(client(id)),
    job: (id) => jobDialog(id && client(id)),
    editJob: (id, b) => { const x = client(b.dataset.client); jobDialog(x, x.events.find((e) => e.id === id)); },
    pick: (id) => go("clients", id),
    report: (id) => go("report", id, false),
    list: () => { const id = D.id; go("clients"); setTimeout(() => app.querySelector(`[data-key="${CSS.escape("pick:" + id)}"]`)?.focus()); },
    copy: (id) => copyUrl(client(id)),
    probe, runAll,
    stop: () => { if (ui.run) ui.run.stop = true; },
    auto: () => { D.auto = !D.auto; ticks = 0; persist(); paintLive(); toast(D.auto ? `모의 자동 점검을 켰어요. ${AUTO_SECONDS}초마다 한 곳씩 확인해요.` : "모의 자동 점검을 껐어요."); },
    more: () => { ui.more = !ui.more; paint(); },
    filter: (id) => { ui.filter = id; paint(); },
    jobs: (id) => { ui.jobs = id; paint(); },
    kept: () => { ui.kept = !ui.kept; if (D.view === "clients") paint(); else { ui.kept = true; go("clients"); } },
    month: (by) => setMonth(shiftMonth(D.month, +by)),
    now: () => { setMonth(thisMonth()); },
    print: printReport,
    sent: () => { const key = `${D.id}:${D.month}`, was = D.sent[key]; if (was) delete D.sent[key]; else D.sent[key] = today(); persist(); paint(); toast(was ? "전달 표시를 지웠어요." : "보고서를 전달했다고 표시했어요."); },
    renew: (id) => { const x = client(id); undoable(`${x.name} 계약을 ${dot(nextYear(x.end))}까지 연장했어요.`, commit(() => (x.end = nextYear(x.end)))); },
    archive: (id) => { const x = client(id); undoable(x.archived ? "다시 관리 목록으로 옮겼어요." : "보관했어요. 기록은 그대로 남아 있어요.", commit(() => { x.archived = !x.archived; ui.kept = x.archived; })); },
  };
  app.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    if (b.tagName === "A") e.preventDefault();
    ACT[b.dataset.act](b.dataset.arg, b);
  });
  app.addEventListener("change", (e) => {
    const el = e.target;
    if (el.dataset.toggle) {
      const x = client(el.dataset.client), job = x.events.find((v) => v.id === el.dataset.toggle);
      const early = !job.done && job.date > today();
      const row = [...app.querySelectorAll("[data-toggle]")].indexOf(el);
      const saved = commit(() => { job.done = !job.done; if (early) job.date = today(); });
      if (!app.contains(document.activeElement) || document.activeElement === document.body) {
        const left = app.querySelectorAll("[data-toggle]");
        (left[Math.min(row, left.length - 1)] ?? app.querySelector("main")).focus({ preventScroll: true });
      }
      return undoable(job.done ? `완료로 바꿨어요.${early ? " 작업일은 오늘로 맞췄어요." : ""}` : "대기로 되돌렸어요.", saved);
    }
    const f = el.dataset.field;
    if (f === "month") { if (/^\d{4}-(0[1-9]|1[0-2])$/.test(el.value) && el.validity.valid) setMonth(el.value); else if (!el.value) el.value = D.month; }
    else if (f === "client") { D.id = el.value; persist(); paint(); }
    else if (f === "waiting") { D.waiting = el.checked; persist(); paint(); }
    else if (f === "sim") { const x = current(); x.sim = el.value; persist(); toast(`다음 점검부터 '${SIMS[x.sim]}' 결과가 나와요. '지금 점검'을 눌러 보세요.`); }
  });
  app.addEventListener("input", (e) => {
    const f = e.target.dataset.field;
    if (f === "query") { ui.query = e.target.value; paintLive(); }
    if (f === "note") {
      D.notes[`${D.id}:${D.month}`] = e.target.value;
      app.querySelector("#sheet-note").innerHTML = noteHtml(e.target.value);
      persist();
    }
  });
  app.addEventListener("toggle", (e) => {
    const id = e.target.dataset?.details;
    if (id) ui.details[e.target.open ? "add" : "delete"](id);
  }, true);

  dialog.addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) askClose();
    else if (e.target.closest("[data-stay]")) { dialog.querySelector(".leave").hidden = true; dialog.querySelector("input, textarea")?.focus(); }
    else if (e.target.closest("[data-leave]")) closeDialog();
  });
  dialog.addEventListener("cancel", (e) => { if (e.target === dialog && dirty) { e.preventDefault(); askClose(); } });
  dialog.addEventListener("input", (e) => { if (e.target.type !== "file") dirty = true; problem(""); });
  dialog.addEventListener("submit", (e) => { e.preventDefault(); if (!submit) return; problem(""); submit(Object.fromEntries(new FormData(e.target)), e.target); });
  dialog.addEventListener("close", () => { dialog.oninput = null; submit = null; dirty = false; refocus(); });

  /* 말풍선 */
  function showTip(e) {
    const el = e.target.closest?.("[data-tip]");
    app.querySelectorAll(".cross").forEach((c) => c.setAttribute("hidden", ""));
    if (!el) return void (tip.hidden = true);
    tip.replaceChildren(...el.dataset.tip.split("|").map((t, i) => Object.assign(document.createElement(i ? "span" : "b"), { textContent: t })));
    tip.hidden = false;
    const { offsetWidth: w, offsetHeight: h } = tip;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, e.clientX - w / 2)) + "px";
    tip.style.top = (e.clientY - h - 16 < 8 ? e.clientY + 20 : e.clientY - h - 16) + "px";
    if (el.dataset.x) {
      const c = el.ownerSVGElement.querySelector(".cross");
      c.removeAttribute("hidden");
      c.setAttribute("transform", `translate(${el.dataset.x} 0)`);
    }
  }
  app.addEventListener("pointermove", showTip);
  app.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") showTip(e); });
  app.addEventListener("pointerleave", () => { tip.hidden = true; });
  addEventListener("scroll", () => { tip.hidden = true; }, { passive: true });

  document.addEventListener("pointerdown", (e) => { pressing = true; if (!app.contains(e.target) && !dialog.contains(e.target) && !toastBox.contains(e.target)) hold = 3; }, true);
  document.addEventListener("click", () => (pressing = false), true); // 클릭 처리에서는 바로 다시 그린다.
  for (const type of ["pointerup", "pointercancel"]) document.addEventListener(type, () => setTimeout(() => (pressing = false)), true);
  document.addEventListener("keydown", (e) => { if (e.target.closest?.("nado-demo")) hold = 3; }, true);
  addEventListener("hashchange", route);
  let resizeTimer, width = innerWidth;
  addEventListener("resize", () => { if (innerWidth === width) return; width = innerWidth; clearTimeout(resizeTimer); resizeTimer = setTimeout(drawCharts, 80); });

  if (!readHash()) {
    ui.open = false;
    history.replaceState(null, "", location.pathname + location.search + (D.view === "home" ? "" : "#" + D.view));
  }
  paint();
})();
