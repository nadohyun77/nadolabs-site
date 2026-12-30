// 렌트노트 체험판: 재고 일정표, 중복 예약 방지, 출고·반납, 보증금 정산, 확인서
(() => {
  "use strict";
  const { art, KINDS } = window.RentGear;
  const DAY = 86400000;
  const SPAN = 14;
  const PAGE = 30;
  const MAX = 999999999;
  const TABS = { today: "일정", book: "예약", gear: "장비", money: "정산" };
  const FILTERS = [
    ["open", "진행 중"],
    ["예약", "출고 전"],
    ["출고", "출고 중"],
    ["late", "연체"],
    ["반납", "반납 완료"],
    ["취소", "취소"],
    ["all", "전체"],
  ];
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const view = $("#app");
  let box = null; // 열려 있는 대화 상자
  let pick = null; // 일정표에서 고르고 있는 날짜 범위 { id, a, b }
  const S = {
    tab: "today",
    from: "",
    query: "",
    filter: "open",
    limit: PAGE,
    stored: false,
    month: "",
    cell: null,
  };

  /* ---------- 값 다루기 ---------- */
  const esc = (v) =>
    String(v ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  const num = (n) => Number(n || 0).toLocaleString("ko-KR");
  const won = (n) => num(n) + "원";
  const pad = (n) => String(n).padStart(2, "0");
  const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };
  const shift = (day, n) =>
    new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10);
  const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY) + 1;
  const week = (day) => "일월화수목금토"[new Date(day).getUTCDay()];
  const short = (day) =>
    `${Number(day.slice(5, 7))}월 ${Number(day.slice(8))}일 (${week(day)})`;
  const full = (day) => `${day.slice(0, 4)}년 ${short(day)}`;
  const range = (e) =>
    e.start === e.end ? short(e.start) : `${short(e.start)} ~ ${short(e.end)}`;
  const isDay = (v) =>
    /^\d{4}-\d\d-\d\d$/.test(v) &&
    v <= "2099-12-31" &&
    Number.isFinite(Date.parse(v)) &&
    new Date(v).toISOString().startsWith(v);
  const whole = (v, max, min = 0) =>
    /^\d+$/.test(String(v)) && Number(v) >= min && Number(v) <= max;
  const min = (a, b) => (a < b ? a : b);
  const max = (a, b) => (a > b ? a : b);

  /* ---------- 저장 ---------- */
  const sound = (s) =>
    s?.v === 1 &&
    Number.isInteger(s.next) &&
    s.shop &&
    Array.isArray(s.items) &&
    s.items.every(
      (x) =>
        x?.id &&
        typeof x.name === "string" &&
        whole(x.qty, 10000, 1) &&
        whole(x.price, MAX) &&
        Array.isArray(x.events) &&
        x.events.every(
          (e) =>
            e?.id &&
            typeof e.title === "string" &&
            isDay(e.start) &&
            isDay(e.end) &&
            whole(e.qty, 10000, 1) &&
            ["예약", "출고", "반납", "취소"].includes(e.status),
        ),
    );
  const demo = window.demo;
  const warn = (text) => {
    $("#notice").hidden = false;
    $("#notice").textContent = text;
  };
  let D = (() => {
    const seed = window.RentSeed(today());
    if (!demo) {
      warn("저장 기능을 불러오지 못했어요. 새로고침하면 처음 예시로 돌아가요.");
      return seed;
    }
    const saved = demo.load(seed);
    if (sound(saved)) return structuredClone(saved);
    warn("저장된 내용을 읽을 수 없어 처음 예시로 시작해요.");
    return seed;
  })();
  // 규칙을 어기면 Error를 던지고 원래 자료는 그대로 둔다
  function commit(change) {
    const next = structuredClone(D);
    const made = change(next);
    demo?.save(next);
    D = next;
    return made;
  }

  /* ---------- 예약 규칙 ---------- */
  const items = () => D.items;
  const active = () => items().filter((x) => !x.archived);
  const gearOf = (id) => items().find((x) => x.id === id);
  const rows = () => items().flatMap((x) => x.events.map((e) => ({ x, e })));
  const find = (id) => rows().find((r) => r.e.id === id);
  const open = (e) => e.status === "예약" || e.status === "출고";
  const late = (e) => e.status === "출고" && e.end < today();
  const missed = (e) => e.status === "예약" && e.start < today();
  const label = (e) =>
    late(e)
      ? "연체"
      : { 예약: "예약", 출고: "출고 중", 반납: "반납 완료", 취소: "취소" }[e.status];
  const tone = (e) =>
    late(e) ? "late" : { 예약: "hold", 출고: "out", 반납: "done", 취소: "void" }[e.status];
  const chip = (e) => `<span class="chip ${tone(e)}">${label(e)}</span>`;
  const outNow = (x) =>
    x.events.reduce((s, e) => s + (e.status === "출고" ? e.qty : 0), 0);
  const refund = (e) => Math.max(0, e.deposit - (e.damage || 0));
  const extra = (e) => Math.max(0, (e.damage || 0) - e.deposit);

  // 실제로 자리를 차지하는 기간. 일찍 나간 날과 아직 돌아오지 않은 오늘까지 포함한다.
  const held = (e) =>
    e.status === "출고"
      ? [min(e.outOn || e.start, e.start), max(e.end, today())]
      : [e.start, e.end];

  // 기간 중 가장 붐비는 날에 남는 수량
  function room(x, start, end, except) {
    const list = x.events
      .filter((e) => open(e) && e.id !== except)
      .map((e) => [...held(e), e.qty]);
    const points = [
      start,
      ...list.map((v) => v[0]).filter((t) => start <= t && t <= end),
    ];
    return (
      x.qty -
      Math.max(
        ...points.map((t) =>
          list.reduce((s, [a, b, q]) => s + (a <= t && t <= b ? q : 0), 0),
        ),
      )
    );
  }
  // 이미 받은 예약과 출고를 지키려면 최소 몇 개가 있어야 하는지
  function needed(x) {
    const list = x.events.filter(open).map(held);
    const peak = list.length
      ? x.qty - Math.min(...list.map(([a, b]) => room(x, a, b)))
      : 0;
    return Math.max(peak, outNow(x));
  }
  function outProblem(x, e) {
    const now = today();
    const free = x.qty - outNow(x);
    if (free < e.qty)
      return `지금 창고에 ${Math.max(0, free)}개만 있어요. 나간 장비를 먼저 반납 처리하세요.`;
    if (e.start > now && room(x, now, shift(e.start, -1), e.id) < e.qty)
      return "시작일 전에 다른 예약이 있어 오늘 먼저 내보낼 수 없어요.";
    return "";
  }

  const fail = (message) => {
    throw new Error(message);
  };
  const pickGear = (d, id) =>
    d.items.find((x) => x.id === id) || fail("장비를 찾을 수 없어요.");
  function pickEvent(d, id, status) {
    for (const x of d.items) {
      const e = x.events.find((v) => v.id === id);
      if (e)
        return e.status === status
          ? { x, e }
          : fail("이미 처리한 예약이에요. 창을 닫고 상태를 확인하세요.");
    }
    return fail("예약을 찾을 수 없어요.");
  }
  const OPS = {
    gear: (d, v) => {
      if (!v.id) {
        const x = { ...v, id: "g" + d.next++, archived: false, events: [] };
        d.items.unshift(x);
        return x;
      }
      const x = pickGear(d, v.id);
      const least = needed(x);
      if (v.qty < least)
        fail(`이미 받은 예약과 출고에 ${least}개가 필요해요. ${least}개 이상으로 적어 주세요.`);
      return Object.assign(x, v);
    },
    archive: (d, { id }) => {
      const x = pickGear(d, id);
      if (!x.archived && x.events.some(open))
        fail("남은 예약과 출고를 끝낸 뒤 보관할 수 있어요.");
      x.archived = !x.archived;
      return x;
    },
    reserve: (d, v) => {
      const x = pickGear(d, v.id);
      const left = room(x, v.start, v.end);
      if (v.qty > left) fail(shortage(left));
      const e = {
        id: "R" + d.next++,
        title: v.title,
        start: v.start,
        end: v.end,
        qty: v.qty,
        unitPrice: x.price,
        fee: days(v.start, v.end) * v.qty * x.price,
        deposit: v.deposit,
        status: "예약",
      };
      if (!Number.isSafeInteger(e.fee)) fail("대여료가 너무 커요. 기간이나 수량을 줄여 주세요.");
      x.events.unshift(e);
      return e;
    },
    out: (d, { event }) => {
      const { x, e } = pickEvent(d, event, "예약");
      const problem = outProblem(x, e);
      if (problem) fail(problem);
      e.status = "출고";
      e.outOn = today();
    },
    back: (d, { event, damage, memo }) => {
      const { e } = pickEvent(d, event, "출고");
      Object.assign(e, { status: "반납", backOn: today(), damage, memo });
    },
    cancel: (d, { event }) => {
      const { e } = pickEvent(d, event, "예약");
      e.status = "취소";
      e.cancelOn = today();
    },
  };
  const shortage = (left) =>
    left > 0
      ? `이 기간에는 ${left}개까지만 예약할 수 있어요.`
      : "이 기간에는 남은 장비가 없어요. 날짜나 장비를 바꿔 주세요.";

  /* ---------- 화면 ---------- */
  function paint(focus) {
    const body = {
      today: todayView,
      book: bookView,
      gear: gearView,
      money: moneyView,
    }[S.tab]();
    view.innerHTML = body;
    place(view);
    $$(".tabs a").forEach((a) =>
      a.dataset.tab === S.tab
        ? a.setAttribute("aria-current", "page")
        : a.removeAttribute("aria-current"),
    );
    document.title = `${TABS[S.tab]} | 렌트노트 체험판`;
    if (focus) refocus(focus);
  }
  // 일정표 칸의 자리는 data-at="시작열/끝열/시작행/끝행"으로 정한다
  function place(el) {
    $$("[data-at]", el).forEach((n) => {
      const [a, b, c, d] = n.dataset.at.split("/");
      n.style.gridColumn = `${a} / ${b}`;
      n.style.gridRow = `${c} / ${d}`;
    });
  }
  function refocus(key) {
    const el = (key && $(`[data-key="${CSS.escape(key)}"]`)) || $("h1", view);
    if (el?.tagName === "H1") el.tabIndex = -1;
    el?.focus();
  }

  const job = ({ x, e }) => {
    const note = late(e)
      ? `${days(e.end, today()) - 1}일 늦음`
      : missed(e)
        ? `출고일 ${days(e.start, today()) - 1}일 지남`
        : "";
    const go =
      e.status === "예약" ? ["out", "출고"] : e.status === "출고" ? ["back", "반납"] : null;
    return { note, go };
  };
  const goButton = ({ x, e }, go) =>
    go
      ? `<button type="button" class="btn small ${tone(e)}" data-do="${go[0]}" data-id="${esc(e.id)}" data-key="act-${esc(e.id)}" aria-label="${esc(`${e.title} ${x.name} ${go[1]}`)}">${go[1]}</button>`
      : "";

  function todayView() {
    const now = today();
    const all = rows();
    const groups = [
      ["돌아오지 않은 장비", (e) => late(e)],
      ["오늘 돌아올 장비", (e) => e.status === "출고" && e.end === now],
      ["나가지 못한 예약", (e) => missed(e)],
      ["오늘 나갈 장비", (e) => e.status === "예약" && e.start === now],
    ].map(([title, test]) => [
      title,
      all.filter((r) => test(r.e)).sort((a, b) => a.e.end.localeCompare(b.e.end)),
    ]);
    const total = groups.reduce((s, [, l]) => s + l.length, 0);
    const [lateN, backN, missN, outN] = groups.map(([, l]) => l.length);
    const line = [
      lateN && `<strong class="bad">연체 ${lateN}건</strong>`,
      `들어올 장비 ${backN}건`,
      `나갈 장비 ${outN + missN}건`,
    ]
      .filter(Boolean)
      .join(", ");
    return `<header class="head"><div><h1>${short(now)}</h1><p>${line}</p></div>
      ${total ? `<button type="button" class="btn jump" data-do="jump">할 일 ${total}건 보기</button>` : ""}</header>
      <div class="desk">${board()}
      <section class="jobs" id="jobs" aria-labelledby="jobs-title" tabindex="-1"><h2 id="jobs-title">오늘 할 일</h2>
      ${
        total
          ? groups
              .filter(([, l]) => l.length)
              .map(
                ([title, l]) =>
                  `<h3>${title} <span>${l.length}</span></h3><ul>${l
                    .map((r) => {
                      const { note, go } = job(r);
                      return `<li>${art(r.x.kind, "tiny")}<div><button type="button" class="link" data-do="detail" data-id="${esc(r.e.id)}" data-key="job-${esc(r.e.id)}">${esc(r.e.title)}</button><span>${esc(r.x.name)} ${r.e.qty}개</span>${note ? `<b class="bad">${note}</b>` : ""}</div>${goButton(r, go)}</li>`;
                    })
                    .join("")}</ul>`,
              )
              .join("")
          : '<p class="empty">오늘 나가거나 돌아올 장비가 없어요. 일정표에서 다음 예약을 확인하세요.</p>'
      }</section></div>`;
  }

  const homeFrom = () => shift(today(), -2);
  const boardFrom = () => S.from || homeFrom();

  function board() {
    const from = boardFrom();
    const dates = Array.from({ length: SPAN }, (_, i) => shift(from, i));
    const last = dates.at(-1);
    const now = today();
    const list = active();
    const mark = (d) =>
      `${d === now ? " now" : ""}${"일토".includes(week(d)) ? " off" : ""}${d < now ? " past" : ""}`;
    if (!list.some((x) => x.id === S.cell?.id) || !dates.includes(S.cell?.day))
      S.cell = list.length
        ? { id: list[0].id, day: dates.includes(now) ? now : from }
        : null;
    const body = list
      .map((x) => {
        const lanes = [];
        const bars = x.events
          .filter(open)
          .map((e) => ({ e, span: held(e) }))
          .filter(({ span: [a, b] }) => a <= last && b >= from)
          .sort((p, q) => p.span[0].localeCompare(q.span[0]))
          .map(({ e, span: [a, b] }) => {
            let lane = lanes.findIndex((end) => end < a);
            if (lane < 0) lane = lanes.push("") - 1;
            lanes[lane] = b;
            const c1 = Math.max(0, days(from, a) - 1);
            const c2 = Math.min(SPAN, days(from, b));
            return `<button type="button" class="bar ${tone(e)}${a < from ? " before" : ""}${b > last ? " after" : ""}" data-at="${c1 + 2}/${c2 + 2}/${lane + 2}/${lane + 3}" data-do="detail" data-id="${esc(e.id)}" data-key="bar-${esc(e.id)}" title="${esc(`${e.title} ${e.qty}개, ${range(e)}, ${label(e)}`)}" aria-label="${esc(`${e.title} ${e.qty}개, ${x.name}, ${range(e)}, ${label(e)}`)}"><span>${esc(e.title)} <b>${e.qty}개</b></span></button>`;
          })
          .join("");
        const end = Math.max(4, lanes.length + 2);
        const cells = dates
          .map((d, i) => {
            const left = room(x, d, d);
            const on = S.cell.id === x.id && S.cell.day === d;
            return `<i class="col${mark(d)}" data-at="${i + 2}/${i + 3}/1/${end}"></i><button type="button" tabindex="${on ? 0 : -1}" class="cell${left <= 0 ? " full" : ""}${mark(d)}" data-at="${i + 2}/${i + 3}/1/2" data-do="reserve" data-cell data-id="${esc(x.id)}" data-day="${d}" data-key="cell-${esc(x.id)}-${d}" aria-label="${esc(`${left} ${left < 0 ? "부족" : "남음"}, ${x.name}, ${short(d)}, 예약 받기`)}">${left}</button>`;
          })
          .join("");
        return `<div class="row"><button type="button" class="name" data-at="1/2/1/${end}" data-do="edit" data-id="${esc(x.id)}" data-key="name-${esc(x.id)}">${art(x.kind, "small")}<span><b>${esc(x.name)}</b><small>보유 ${x.qty}개</small><span class="sr">장비 수정</span></span></button>${cells}${bars}</div>`;
      })
      .join("");
    return `<section class="board" aria-labelledby="board-title">
      <div class="boardhead"><h2 id="board-title">장비 일정표</h2>
        <div class="legend" aria-hidden="true"><span class="hold">예약</span><span class="out">출고 중</span><span class="late">연체</span></div>
        <div class="group">
          <button type="button" class="btn small" data-do="move" data-id="-7" data-key="move-7">이전 주</button>
          <button type="button" class="btn small" data-do="move" data-id="0" data-key="move0"${S.from ? "" : " disabled"}>오늘</button>
          <button type="button" class="btn small" data-do="move" data-id="7" data-key="move7">다음 주</button>
        </div></div>
      ${
        list.length
          ? `<div class="scroll" role="region" aria-label="${short(from)}부터 ${short(last)}까지 장비 일정표">
        <div class="grid"><div class="row dates"><span class="name">${from.slice(0, 4)}년 ${Number(from.slice(5, 7))}월</span>${dates
          .map(
            (d) =>
              `<span class="day${mark(d)}"><b>${d.endsWith("-01") ? `${Number(d.slice(5, 7))}/1` : Number(d.slice(8))}</b>${d === now ? "오늘" : week(d)}</span>`,
          )
          .join("")}</div>${body}</div></div>
        <p class="hint">숫자는 그날 남은 수량이에요. 누르면 예약 창이 열려요. <span class="mouse">여러 날은 옆으로 끌어서 고르고, 키보드는 화살표와 Shift로 고르세요.</span></p>`
          : '<div class="empty"><p>쓰고 있는 장비가 없어요. 장비를 등록하면 일정표가 생겨요.</p><button type="button" class="btn main" data-do="item">장비 등록</button></div>'
      }</section>`;
  }

  function bookView() {
    return `<header class="head"><h1>예약</h1></header>
      <div class="tools">
        <label>고객, 장비, 예약 번호 찾기<input type="search" data-input="query" value="${esc(S.query)}" autocomplete="off"></label>
        <label>상태<select data-input="filter">${FILTERS.map(([k, t]) => `<option value="${k}"${S.filter === k ? " selected" : ""}>${t}</option>`).join("")}</select></label>
      </div>
      <div id="booklist">${bookList()}</div>`;
  }

  function bookList() {
    const q = S.query.trim().toLowerCase();
    const up = ["open", "예약", "출고", "late"].includes(S.filter);
    const pass = {
      all: () => true,
      open,
      late,
    }[S.filter] || ((e) => e.status === S.filter);
    const list = rows()
      .filter(({ e }) => pass(e))
      .filter(({ x, e }) => !q || `${e.title} ${x.name} ${e.id}`.toLowerCase().includes(q))
      .sort((a, b) => (up ? 1 : -1) * a.e.start.localeCompare(b.e.start));
    if (!list.length)
      return `<p class="empty" role="status">${q ? "찾는 예약이 없어요. 검색어나 상태를 바꿔 보세요." : "이 상태의 예약이 없어요."}</p>`;
    return `<p class="count" role="status">${list.length}건</p><ul class="list">${list
      .slice(0, S.limit)
      .map((r) => {
        const { x, e } = r;
        const { note, go } = job(r);
        return `<li>${art(x.kind, "small")}
          <div class="who"><button type="button" class="link" data-do="detail" data-id="${esc(e.id)}" data-key="ev-${esc(e.id)}">${esc(e.title)}</button><span>${esc(x.name)} ${e.qty}개</span></div>
          <div class="when">${range(e)}<span>${esc(e.id)}</span></div>
          <div class="state">${chip(e)}${note ? `<b class="bad">${note}</b>` : ""}</div>
          <div class="sum">${won(e.fee)}<span>보증금 ${won(e.deposit)}</span></div>
          <div class="act">${goButton(r, go)}</div></li>`;
      })
      .join("")}</ul>${
      list.length > S.limit
        ? `<button type="button" class="btn" data-do="more" data-key="more">${list.length - S.limit}건 더 보기</button>`
        : ""
    }`;
  }

  function gearView() {
    const list = items().filter((x) => !!x.archived === S.stored);
    const stored = items().filter((x) => x.archived).length;
    return `<header class="head"><h1>${S.stored ? "보관한 장비" : "장비"}</h1><div class="group">
      ${stored || S.stored ? `<button type="button" class="btn" data-do="stored" data-key="stored">${S.stored ? "쓰는 장비 보기" : `보관한 장비 ${stored}개`}</button>` : ""}
      <button type="button" class="btn main" data-do="item" data-key="item">장비 등록</button></div></header>
      ${
        list.length
          ? `<ul class="gears">${list
              .map((x) => {
                const lateQ = x.events.filter(late).reduce((s, e) => s + e.qty, 0);
                const out = outNow(x) - lateQ;
                const here = x.qty - out - lateQ;
                const wait = x.events
                  .filter((e) => e.status === "예약")
                  .sort((a, b) => a.start.localeCompare(b.start));
                const pips =
                  x.qty <= 24
                    ? `<span class="pips" aria-hidden="true">${"<i></i>".repeat(here)}${'<i class="out"></i>'.repeat(out)}${'<i class="late"></i>'.repeat(lateQ)}</span>`
                    : "";
                return `<li>${art(x.kind, "large")}<div class="info">
                <h2>${esc(x.name)}</h2><p class="price">하루 ${won(x.price)}</p>
                ${pips}<p>보유 ${x.qty}개 중 창고 ${here}개${out ? `, 출고 ${out}개` : ""}${lateQ ? `, <b class="bad">연체 ${lateQ}개</b>` : ""}</p>
                <p class="next">${wait.length ? `남은 예약 ${wait.length}건, 가장 빠른 출고일 ${short(wait[0].start)}` : "남은 예약 없음"}</p>
                <div class="group">${
                  x.archived
                    ? ""
                    : `<button type="button" class="btn small" data-do="reserve" data-id="${esc(x.id)}" data-key="res-${esc(x.id)}" aria-label="${esc(x.name)} 예약 받기">예약 받기</button><button type="button" class="btn small" data-do="edit" data-id="${esc(x.id)}" data-key="edit-${esc(x.id)}" aria-label="${esc(x.name)} 수정">수정</button>`
                }<button type="button" class="btn small quiet" data-do="archive" data-id="${esc(x.id)}" data-key="arc-${esc(x.id)}" aria-label="${esc(x.name)} ${x.archived ? "보관 해제" : "보관"}">${x.archived ? "보관 해제" : "보관"}</button></div></div></li>`;
              })
              .join("")}</ul>`
          : `<p class="empty">${S.stored ? "보관한 장비가 없어요." : "쓰고 있는 장비가 없어요. 장비를 등록하세요."}</p>`
      }`;
  }

  const months = () => {
    const set = new Set([today().slice(0, 7)]);
    rows().forEach(({ e }) => e.status === "반납" && set.add(e.backOn.slice(0, 7)));
    return [...set].sort().reverse();
  };
  const inMonth = (m) =>
    rows()
      .filter(({ e }) => e.status === "반납" && e.backOn.startsWith(m))
      .sort((a, b) => b.e.backOn.localeCompare(a.e.backOn));
  // 이달에 반납이 아직 없으면 기록이 있는 가장 가까운 달을 먼저 보여 준다
  const monthNow = () =>
    S.month || months().find((m) => inMonth(m).length) || today().slice(0, 7);
  const monthName = (m) => `${m.slice(0, 4)}년 ${Number(m.slice(5))}월`;

  function moneyView() {
    const m = monthNow();
    const list = inMonth(m);
    const sum = (f) => list.reduce((s, { e }) => s + f(e), 0);
    const holding = rows().filter((r) => r.e.status === "출고");
    const cell = (name, v) => `<td role="cell" data-label="${name}">${v}</td>`;
    return `<header class="head"><h1>정산</h1>${list.length ? '<button type="button" class="btn" data-do="csv" data-key="csv">CSV로 내려받기</button>' : ""}</header>
      <div class="ledger"><label>반납한 달<select data-input="month" data-key="month">${months()
        .map((v) => `<option value="${v}"${v === m ? " selected" : ""}>${monthName(v)}</option>`)
        .join("")}</select></label>
        <dl><div><dt>대여료</dt><dd>${won(sum((e) => e.fee))}</dd></div><div><dt>보증금에서 뺀 금액</dt><dd>${won(sum((e) => Math.min(e.damage, e.deposit)))}</dd></div><div><dt>더 받을 금액</dt><dd>${won(sum(extra))}</dd></div><div class="holding"><dt>지금 맡아 둔 보증금 (출고 ${holding.length}건)</dt><dd>${won(holding.reduce((s, r) => s + r.e.deposit, 0))}</dd></div></dl></div>
      ${
        list.length
          ? `<table class="money" role="table"><caption>${monthName(m)} 반납 정산표</caption>
        <thead role="rowgroup"><tr role="row">${["반납일", "고객과 장비", "대여료", "보증금", "공제액", "돌려줄 보증금", "더 받을 금액"].map((t) => `<th role="columnheader" scope="col">${t}</th>`).join("")}</tr></thead>
        <tbody role="rowgroup">${list
          .map(
            ({ x, e }) =>
              `<tr role="row">${cell("반납일", short(e.backOn))}<td role="cell" class="who"><button type="button" class="link" data-do="detail" data-id="${esc(e.id)}" data-key="ev-${esc(e.id)}">${esc(e.title)}</button><span>${esc(x.name)} ${e.qty}개</span>${e.memo ? `<small>${esc(e.memo)}</small>` : ""}</td>${cell("대여료", won(e.fee))}${cell("보증금", won(e.deposit))}${cell("공제액", e.damage ? `<b class="bad">${won(e.damage)}</b>` : won(0))}${cell("돌려줄 보증금", `<b>${won(refund(e))}</b>`)}${cell("더 받을 금액", extra(e) ? `<b>${won(extra(e))}</b>` : won(0))}</tr>`,
          )
          .join("")}</tbody>
        <tfoot role="rowgroup"><tr role="row"><th role="rowheader" scope="row" colspan="2">합계 ${list.length}건</th>${cell("대여료", won(sum((e) => e.fee)))}${cell("보증금", won(sum((e) => e.deposit)))}${cell("공제액", won(sum((e) => e.damage)))}${cell("돌려줄 보증금", won(sum(refund)))}${cell("더 받을 금액", won(sum(extra)))}</tr></tfoot></table>`
          : '<p class="empty">이 달에 반납한 장비가 없어요. 출고 중인 예약을 반납 처리하면 여기에 나와요.</p>'
      }
      <p class="hint">예약과 반납 기록으로 계산한 금액이에요. 실제 입금이나 환불은 따로 확인하세요.</p>`;
  }

  function csv() {
    const m = monthNow();
    const cell = (v) => {
      const s = String(v ?? "");
      // 엑셀이 글자를 수식으로 실행하지 않게 막는다
      return `"${(typeof v === "string" && /^\s*[=+\-@]/.test(s) ? "'" + s : s).replaceAll('"', '""')}"`;
    };
    const data = [
      ["반납일", "예약 번호", "고객", "장비", "수량", "시작일", "종료일", "대여료", "보증금", "공제액", "돌려줄 보증금", "더 받을 금액", "메모"],
      ...inMonth(m).map(({ x, e }) => [
        e.backOn, e.id, e.title, x.name, e.qty, e.start, e.end, e.fee, e.deposit, e.damage, refund(e), extra(e), e.memo || "",
      ]),
    ];
    const url = URL.createObjectURL(
      new Blob(["\ufeff" + data.map((r) => r.map(cell).join(",")).join("\r\n")], {
        type: "text/csv;charset=utf-8",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `렌트노트-정산-${m}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    say(`${monthName(m)} 정산표를 내려받았어요.`);
  }

  /* ---------- 이벤트 ---------- */
  document.addEventListener("click", (event) => {
    const el = event.target.closest("[data-do]");
    if (!el) return;
    const { do: act, id, key } = el.dataset;
    const acts = {
      move() {
        S.from = id === "0" ? "" : shift(boardFrom(), Number(id));
        if (S.from === homeFrom()) S.from = "";
        paint();
        // '오늘'은 누른 뒤 꺼지므로 옆 단추로 초점을 옮긴다
        refocus(id === "0" ? "move7" : key);
      },
      more() {
        const at = S.limit;
        S.limit += PAGE;
        $("#booklist").innerHTML = bookList();
        $$("#booklist li .link")[at]?.focus();
      },
      stored() {
        S.stored = !S.stored;
        paint(key);
      },
      jump() {
        const jobs = $("#jobs");
        jobs.scrollIntoView();
        jobs.focus({ preventScroll: true });
      },
      csv,
      archive() {
        run("archive", { id }, null, (x) => {
          if (S.stored && !items().some((v) => v.archived)) S.stored = false;
          paint(key);
          say(x.archived ? "장비를 보관했어요. 예약 기록은 그대로 남아요." : "다시 쓰는 장비로 옮겼어요.");
        });
      },
      edit: () => itemDialog(gearOf(id)),
      item: () => itemDialog(),
      reserve: () => {
        const p = pick?.id === id && el.dataset.day ? pick : null;
        clearPick();
        reserveDialog({
          item: id,
          start: p ? min(p.a, p.b) : el.dataset.day,
          end: p ? max(p.a, p.b) : el.dataset.day,
        });
      },
      detail: () => detailDialog(id),
      out: () => outDialog(id),
      back: () => returnDialog(id),
    };
    acts[act]?.();
  });

  view.addEventListener("input", (event) => {
    const k = event.target.dataset.input;
    if (!k) return;
    S[k] = event.target.value;
    S.limit = PAGE;
    if (k === "month") paint("month");
    else $("#booklist").innerHTML = bookList();
  });

  // 일정표 날짜 고르기: 마우스로 끌거나 화살표 키로 움직인다
  const cellAt = (id, day) =>
    $(`.cell[data-id="${CSS.escape(id)}"][data-day="${day}"]`, view);
  function drawPick() {
    $$(".cell.pick", view).forEach((c) => c.classList.remove("pick"));
    if (!pick) return;
    const a = min(pick.a, pick.b);
    const b = max(pick.a, pick.b);
    $$(`.cell[data-id="${CSS.escape(pick.id)}"]`, view).forEach((c) =>
      c.classList.toggle("pick", c.dataset.day >= a && c.dataset.day <= b),
    );
  }
  function clearPick() {
    pick = null;
    drawPick();
  }
  view.addEventListener("pointerdown", (event) => {
    const c = event.target.closest(".cell");
    if (!c || event.pointerType !== "mouse" || event.button !== 0) return;
    const { id, day } = c.dataset;
    const line = $$(`.cell[data-id="${CSS.escape(id)}"]`, view);
    const move = (e) => {
      if (!(e.buttons & 1)) return stop();
      const to = line.find((n) => {
        const r = n.getBoundingClientRect();
        return e.clientX >= r.left && e.clientX < r.right;
      });
      if (!to || (!pick && to === c)) return;
      pick = { id, a: day, b: to.dataset.day };
      drawPick();
    };
    const stop = () => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", stop);
      clearPick();
    };
    const up = () => {
      const p = pick;
      stop();
      if (p && p.a !== p.b)
        reserveDialog({ item: id, start: min(p.a, p.b), end: max(p.a, p.b) }, c.dataset.key);
    };
    clearPick();
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", stop);
  });
  view.addEventListener("focusin", (event) => {
    const c = event.target.closest(".cell");
    if (!c) return void (pick && clearPick());
    $('.cell[tabindex="0"]', view)?.setAttribute("tabindex", "-1");
    c.tabIndex = 0;
    S.cell = { id: c.dataset.id, day: c.dataset.day };
  });
  view.addEventListener("keydown", (event) => {
    const c = event.target.closest(".cell");
    if (!c || event.altKey || event.ctrlKey || event.metaKey) return;
    let { id, day } = c.dataset;
    const list = active().map((x) => x.id);
    const from = boardFrom();
    const k = event.key;
    if (k === "Escape" && pick) return clearPick();
    if (k === "ArrowLeft") day = shift(day, -1);
    else if (k === "ArrowRight") day = shift(day, 1);
    else if (k === "Home") day = from;
    else if (k === "End") day = shift(from, SPAN - 1);
    else if (k === "ArrowUp") id = list[list.indexOf(id) - 1];
    else if (k === "ArrowDown") id = list[list.indexOf(id) + 1];
    else return;
    event.preventDefault();
    if (!id) return;
    const start = pick?.a ?? c.dataset.day;
    if (day < from || day > shift(from, SPAN - 1)) {
      S.from = shift(from, day < from ? -7 : 7);
      if (S.from === homeFrom()) S.from = "";
      S.cell = { id, day };
      paint();
    }
    pick = event.shiftKey && id === c.dataset.id ? { id, a: start, b: day } : null;
    const next = cellAt(id, day);
    next?.focus();
    drawPick();
  });

  function route() {
    const tab = location.hash.slice(1);
    // 체험판 목록에서 온 처음 주소와 본문 건너뛰기는 지금 화면을 그대로 둔다
    if (location.hash && !Object.hasOwn(TABS, tab)) return;
    const next = tab || "today";
    if (next === S.tab) return;
    S.tab = next;
    S.limit = PAGE;
    if (box) shut();
    paint();
    scrollTo(0, 0);
    refocus();
  }
  addEventListener("hashchange", route);

  // 창을 켜 둔 채 날짜가 바뀌면 오늘 기준을 다시 계산한다
  let drawn = today();
  document.addEventListener("visibilitychange", () => {
    if (document.hidden || drawn === today()) return;
    drawn = today();
    paint();
  });

  function run(op, payload, form, done) {
    let made;
    try {
      made = commit((d) => OPS[op](d, payload));
    } catch (e) {
      const error = form && $(".error", form);
      if (error) error.textContent = e.message;
      else say(e.message, true);
      return;
    }
    done(made);
  }
  let timer;
  // 대화 상자가 열려 있으면 바깥 알림이 가려지므로 상자 안에 보여 준다
  function say(text, bad) {
    if (box) return void ($(".ok", box.d).textContent = text);
    const t = $("#toast");
    clearTimeout(timer);
    t.textContent = text;
    t.className = `toast on${bad ? " wrong" : ""}`;
    timer = setTimeout(() => t.classList.remove("on"), 4500);
  }

  function complain(form, name, message) {
    $$("[aria-invalid]", form).forEach((el) => el.removeAttribute("aria-invalid"));
    $(".error", form).textContent = message;
    const el = form.elements[name];
    el.setAttribute("aria-invalid", "true");
    el.setAttribute("aria-errormessage", "dialog-error");
    el.focus();
  }

  /* ---------- 대화 상자 ---------- */
  function show(title, html, { size = "", key } = {}) {
    const from = key || box?.key || document.activeElement?.closest?.("[data-key]")?.dataset.key;
    shut();
    const d = document.createElement("dialog");
    d.id = "dialog";
    d.className = size;
    d.setAttribute("aria-labelledby", "dialog-title");
    d.innerHTML = `<div class="dhead"><h2 id="dialog-title" tabindex="-1">${title}</h2><button type="button" class="btn small quiet" data-close>닫기</button></div>
      <div class="ask" role="alertdialog" aria-label="작성 중인 내용 확인" hidden><p>작성 중인 내용이 있어요. 버리고 닫을까요?</p><div class="group"><button type="button" class="btn small" data-stay>계속 작성</button><button type="button" class="btn small danger" data-drop>버리고 닫기</button></div></div>
      <p class="ok" role="status"></p>${html}`;
    let before;
    const leave = () => {
      if (!d.dataset.changed) return close();
      before = document.activeElement;
      $(".ask", d).hidden = false;
      $("[data-stay]", d).focus();
    };
    const stay = () => {
      $(".ask", d).hidden = true;
      before?.focus();
    };
    // Esc를 연달아 눌러도 작성 중인 내용이 사라지지 않게 직접 처리한다
    d.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      $(".ask", d).hidden ? leave() : stay();
    });
    d.addEventListener("cancel", (e) => {
      e.preventDefault();
      if ($(".ask", d).hidden) leave();
    });
    let pressed = false;
    d.addEventListener("pointerdown", (e) => (pressed = e.target === d));
    d.addEventListener("click", (e) => {
      if (e.target.closest("[data-close]") || (e.target === d && pressed)) leave();
      else if (e.target.closest("[data-stay]")) stay();
      else if (e.target.closest("[data-drop]")) close();
    });
    // 잘못 적은 칸을 고치기 시작하면 이전 오류를 지운다
    d.addEventListener("input", () => {
      d.dataset.changed = "1";
      $(".ok", d).textContent = "";
      $$("[aria-invalid]", d).forEach((el) => el.removeAttribute("aria-invalid"));
      const error = $(".error", d);
      if (error) error.textContent = "";
    });
    document.body.append(d);
    // 뒤 화면이 구르지 않게 막고, 사라진 스크롤 막대 폭만큼 자리를 지킨다
    const page = document.documentElement;
    page.style.paddingRight = `${innerWidth - page.clientWidth}px`;
    page.classList.add("locked");
    box = { d, key: from };
    d.showModal();
    $("#dialog-title", d).focus();
    return d;
  }
  function shut() {
    $("#printout").replaceChildren();
    box?.d.remove();
    box = null;
    document.documentElement.classList.remove("locked");
    document.documentElement.style.paddingRight = "";
  }
  function close() {
    const key = box?.key;
    shut();
    refocus(key);
  }
  // 저장을 마치고 창을 닫은 뒤 화면을 새로 그린다
  function finish(text) {
    const key = box?.key;
    shut();
    paint();
    refocus(key);
    say(text);
  }
  const ERROR = '<p class="error" id="dialog-error" role="alert"></p>';
  const money = (name, title, value, more = "") =>
    `<label>${title}<input name="${name}" type="number" inputmode="numeric" min="0" max="${MAX}" step="1" value="${value}"${more}></label>`;

  function itemDialog(item) {
    const x = item || { kind: "camera", name: "", qty: 1, price: "" };
    const least = item ? needed(item) : 0;
    const d = show(
      item ? "장비 수정" : "장비 등록",
      `<form novalidate><fieldset class="kinds"><legend>종류</legend>${KINDS.map(
        ([k, t]) =>
          `<label><input type="radio" name="kind" value="${k}"${k === x.kind ? " checked" : ""}>${art(k, "small")}<span>${t}</span></label>`,
      ).join("")}</fieldset>
      <label>장비 이름<input name="name" maxlength="80" autocomplete="off" value="${esc(x.name)}" placeholder="예: 촬영용 모니터"></label>
      <div class="pair"><label>보유 수량<input name="qty" type="number" inputmode="numeric" min="1" max="10000" step="1" value="${x.qty}"></label>
      ${money("price", "하루 대여료(원)", x.price, ' placeholder="예: 80000"')}</div>
      <p class="hint">${item ? `${least ? `이미 받은 예약과 출고에 ${least}개가 필요해요. ` : ""}대여료를 바꿔도 기존 예약은 예약할 때 금액을 그대로 써요.` : "수량보다 많은 예약은 같은 날짜에 받을 수 없게 막아 드려요."}</p>
      ${ERROR}<button class="btn main">${item ? "수정 저장" : "장비 등록"}</button></form>`,
    );
    const form = $("form", d);
    const f = form.elements;
    form.onsubmit = (e) => {
      e.preventDefault();
      const name = f.name.value.trim();
      if (!name) return complain(form, "name", "장비 이름을 적어 주세요.");
      if (!whole(f.qty.value, 10000, 1))
        return complain(form, "qty", "보유 수량은 1개부터 10,000개까지 적을 수 있어요.");
      if (Number(f.qty.value) < least)
        return complain(form, "qty", `이미 받은 예약과 출고에 ${least}개가 필요해요. ${least}개 이상으로 적어 주세요.`);
      if (!whole(f.price.value, MAX))
        return complain(form, "price", "하루 대여료를 0원 이상의 숫자로 적어 주세요.");
      const v = { kind: f.kind.value, name, qty: Number(f.qty.value), price: Number(f.price.value) };
      if (item) v.id = item.id;
      run("gear", v, form, () => {
        if (!item) S.stored = false;
        finish(item ? "장비를 수정했어요." : "장비를 등록했어요.");
      });
    };
    f.name.focus();
  }

  function reserveDialog({ item, start, end }, key) {
    if (!active().length) {
      itemDialog();
      return say("예약을 받으려면 장비를 먼저 등록하세요.");
    }
    const first = start || today();
    const d = show(
      "예약 받기",
      `<form novalidate class="split"><div class="fields">
        <label>장비<select name="gear">${active()
          .map((x) => `<option value="${esc(x.id)}"${x.id === item ? " selected" : ""}>${esc(x.name)}</option>`)
          .join("")}</select></label>
        <div class="pair"><label>시작일<input name="start" type="date" value="${first}" max="2099-12-31"></label>
        <label>종료일<input name="end" type="date" value="${end || first}" max="2099-12-31"></label></div>
        <label>고객 이름<input name="title" maxlength="80" autocomplete="off" placeholder="예: 가상 촬영팀" aria-describedby="title-hint"></label>
        <p class="hint" id="title-hint">체험판이니 가상 이름으로 적어 주세요.</p>
        <div class="pair"><label>수량<input name="qty" type="number" inputmode="numeric" min="1" max="10000" step="1" value="1"></label>${money("deposit", "보증금(원)", 0)}</div>
        ${ERROR}
        <div class="group"><button class="btn main" value="done">예약 저장</button><button class="btn" value="more">저장하고 장비 추가</button></div>
      </div><div class="check"><div class="live" aria-live="polite"></div><div class="extra"></div></div></form>`,
      { size: "wide", key },
    );
    const form = $("form", d);
    const f = form.elements;
    const chosen = () => active().find((x) => x.id === f.gear.value);
    function update() {
      const x = chosen();
      const a = f.start.value;
      const b = f.end.value;
      f.end.min = a;
      const live = $(".live", d);
      const more = $(".extra", d);
      if (!x) return;
      if (!isDay(a) || !isDay(b) || b < a) {
        live.innerHTML = "<p>시작일과 종료일을 고르면 남은 수량과 대여료를 보여 드려요.</p>";
        more.innerHTML = art(x.kind, "large");
        return;
      }
      const n = days(a, b);
      const left = room(x, a, b);
      const qty = whole(f.qty.value, 10000, 1) ? Number(f.qty.value) : 0;
      const clash = x.events
        .filter((e) => open(e) && held(e)[0] <= b && held(e)[1] >= a)
        .sort((p, q) => p.start.localeCompare(q.start));
      const lateQ = x.events.filter(late).reduce((s, e) => s + e.qty, 0);
      const html = `<p class="verdict ${left < Math.max(1, qty) ? "no" : "yes"}">${left > 0 ? `이 기간에 ${left}개까지 빌려줄 수 있어요` : "이 기간에는 남은 장비가 없어요"}</p>
        <p class="fee"><b>${won(n * qty * x.price)}</b> 대여료 <span>${n}일, ${qty}개, 하루 ${won(x.price)}</span></p>
        ${lateQ && a > today() ? `<p class="bad">연체된 ${lateQ}개가 그 전에 돌아온다고 보고 계산했어요.</p>` : ""}
        ${a < today() ? '<p class="bad">시작일이 지난 날짜예요.</p>' : ""}`;
      if (live.innerHTML !== html) live.innerHTML = html;
      const strip = Array.from({ length: 14 }, (_, i) => shift(a, i - 2));
      more.innerHTML = `${art(x.kind, "large")}
        <div class="strip" role="img" aria-label="${short(strip[0])}부터 14일 동안 날짜별로 남은 수량: ${strip.map((v) => room(x, v, v)).join(", ")}">${strip
          .map((v) => {
            const r = room(x, v, v);
            return `<span class="${v >= a && v <= b ? "in" : ""}${r < Math.max(1, qty) ? " none" : ""}"><small>${Number(v.slice(8))}</small><b>${r}</b></span>`;
          })
          .join("")}</div>
        ${
          clash.length
            ? `<h3>이 기간과 겹치는 예약</h3><ul>${clash
                .slice(0, 4)
                .map((e) => `<li>${chip(e)} ${esc(e.title)} ${e.qty}개<span>${range(e)}</span></li>`)
                .join("")}${clash.length > 4 ? `<li>그 밖에 ${clash.length - 4}건</li>` : ""}</ul>`
            : ""
        }`;
    }
    form.oninput = (e) => {
      if (e.target === f.start && f.start.value && f.end.value < f.start.value)
        f.end.value = f.start.value;
      update();
    };
    form.onsubmit = (e) => {
      e.preventDefault();
      const more = e.submitter?.value === "more";
      const x = chosen();
      const title = f.title.value.trim();
      if (!isDay(f.start.value)) return complain(form, "start", "시작일을 고르세요.");
      if (!isDay(f.end.value) || f.end.value < f.start.value)
        return complain(form, "end", "종료일은 시작일과 같거나 뒤여야 해요.");
      if (!title) return complain(form, "title", "고객 이름을 적어 주세요.");
      if (!whole(f.qty.value, 10000, 1))
        return complain(form, "qty", "수량은 1개 이상 적어 주세요.");
      if (!whole(f.deposit.value, MAX))
        return complain(form, "deposit", "보증금을 0원 이상의 숫자로 적어 주세요.");
      const left = room(x, f.start.value, f.end.value);
      if (Number(f.qty.value) > left) return complain(form, "qty", shortage(left));
      const v = {
        id: x.id,
        start: f.start.value,
        end: f.end.value,
        title,
        qty: Number(f.qty.value),
        deposit: Number(f.deposit.value),
      };
      run("reserve", v, form, (made) => {
        const text = `${x.name} 예약을 저장했어요.`;
        paint();
        if (more) {
          f.qty.value = 1;
          f.deposit.value = 0;
          delete d.dataset.changed;
          update();
          f.gear.focus();
        } else detailDialog(made.id);
        say(text);
      });
    };
    update();
    f.title.focus();
  }

  const facts = (list) =>
    `<dl class="facts">${list.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
  const base = ({ x, e }) => [
    ["고객", esc(e.title)],
    ["장비", `${esc(x.name)} ${e.qty}개`],
    ["기간", `${range(e)}, ${days(e.start, e.end)}일`],
    ["대여료", won(e.fee)],
    ["보증금", won(e.deposit)],
  ];
  const settle = (e) => [
    ["공제액", won(e.damage)],
    extra(e)
      ? ["더 받을 금액", `<b>${won(extra(e))}</b>`]
      : ["돌려줄 보증금", `<b>${won(refund(e))}</b>`],
    ...(e.memo ? [["반납 메모", esc(e.memo)]] : []),
  ];

  function detailDialog(id) {
    const row = find(id);
    if (!row) return;
    const { x, e } = row;
    const steps =
      e.status === "취소"
        ? `<p class="hint">${full(e.cancelOn)}에 취소한 예약이에요.</p>`
        : `<ol class="steps">${[
            ["예약", "예약됨", true],
            ["출고", e.outOn ? short(e.outOn) : `${short(e.start)} 예정`, !!e.outOn],
            ["반납", e.backOn ? short(e.backOn) : `${short(e.end)} 예정`, !!e.backOn],
          ]
            .map(([t, v, on]) => `<li class="${on ? "on" : ""}"><b>${t}</b><span>${v}</span></li>`)
            .join("")}</ol>`;
    const d = show(
      "예약 내용",
      `<div class="sum-head">${art(x.kind, "large")}<div>${chip(e)}<p class="code">${esc(e.id)}</p></div></div>${steps}
      ${facts([...base(row), ...(e.status === "반납" ? settle(e) : [])])}
      <div class="group">
        ${e.status === "예약" ? '<button type="button" class="btn main" data-go="out">출고</button>' : ""}
        ${e.status === "출고" ? '<button type="button" class="btn main" data-go="back">반납</button>' : ""}
        ${e.status === "취소" ? "" : `<button type="button" class="btn" data-go="doc">${e.status === "반납" ? "정산 확인서" : "예약 확인서"}</button>`}
        ${e.status === "예약" ? '<button type="button" class="btn danger" data-go="cancel">예약 취소</button>' : ""}
      </div>`,
    );
    d.addEventListener("click", (ev) => {
      const go = ev.target.closest("[data-go]")?.dataset.go;
      if (go) ({ out: outDialog, back: returnDialog, doc: docDialog, cancel: cancelDialog })[go](id);
    });
  }

  function ask(id, title, op, button, body, text, { danger, blocked } = {}) {
    const row = find(id);
    if (!row) return;
    const d = show(
      title,
      `<form>${facts(base(row))}${body(row)}${ERROR}<button class="btn ${danger ? "danger" : "main"}"${blocked?.(row) ? " disabled" : ""}>${button}</button></form>`,
    );
    const form = $("form", d);
    form.onsubmit = (e) => {
      e.preventDefault();
      run(op, { event: id }, form, () => finish(text));
    };
  }
  const outDialog = (id) =>
    ask(
      id,
      "출고",
      "out",
      "출고 완료",
      ({ x, e }) => {
        const problem = outProblem(x, e);
        return `${problem ? `<p class="stop">${problem}</p>` : ""}
        ${!problem && e.start > today() ? `<p class="stop soft">시작일보다 ${days(today(), e.start) - 1}일 일찍 나가요.</p>` : ""}
        ${e.end < today() ? '<p class="stop soft">종료일이 지났어요. 출고하면 바로 연체로 표시돼요.</p>' : ""}
        <p class="hint">장비를 건네고 보증금 ${won(e.deposit)}을 받은 뒤 누르세요. 출고한 예약은 취소할 수 없어요.</p>`;
      },
      "출고로 기록했어요.",
      { blocked: ({ x, e }) => outProblem(x, e) },
    );
  const cancelDialog = (id) =>
    ask(
      id,
      "예약 취소",
      "cancel",
      "이 예약 취소",
      ({ e }) =>
        `<p>취소하면 이 기간의 수량이 바로 비어요. 취소한 예약은 되돌릴 수 없어요.</p>${e.deposit || e.fee ? '<p class="hint">미리 받은 돈이 있으면 따로 정산하세요.</p>' : ""}`,
      "예약을 취소했어요.",
      { danger: true },
    );

  function returnDialog(id) {
    const row = find(id);
    if (!row) return;
    const { x, e } = row;
    const over = late(e) ? days(e.end, today()) - 1 : 0;
    const lateFee = over * e.qty * (e.unitPrice ?? x.price);
    const d = show(
      "반납",
      `<form novalidate>${facts(base(row))}
        ${over ? `<div class="stop soft"><p>${over}일 늦게 돌아왔어요. 하루 대여료로 계산하면 ${won(lateFee)}이에요.</p>${lateFee ? '<button type="button" class="btn small" data-late>공제액에 더하기</button>' : ""}</div>` : ""}
        ${money("damage", "공제액(원)", 0, ' aria-describedby="damage-hint"')}
        <p class="hint" id="damage-hint">파손, 분실, 연체처럼 보증금에서 뺄 금액이에요.</p>
        <label>공제 이유와 상태 메모<textarea name="memo" rows="2" maxlength="500"></textarea></label>
        <div class="calc" aria-live="polite"></div>
        <p class="hint">${e.qty}개를 모두 확인한 뒤 누르세요. 반납 기록은 고칠 수 없어요.</p>
        ${ERROR}<button class="btn main">반납 완료</button></form>`,
    );
    const form = $("form", d);
    const f = form.elements;
    const update = () => {
      const v = { deposit: e.deposit, damage: Number(f.damage.value) };
      $(".calc", d).innerHTML = !whole(f.damage.value, MAX)
        ? "<p>공제액을 숫자로 적어 주세요.</p>"
        : `<p><span>보증금</span>${won(v.deposit)}</p><p><span>공제액</span>${v.damage ? "-" : ""}${won(v.damage)}</p><p class="end"><span>${extra(v) ? "더 받을 금액" : "돌려줄 보증금"}</span><b>${won(extra(v) || refund(v))}</b></p>`;
    };
    form.oninput = update;
    $("[data-late]", d)?.addEventListener("click", (ev) => {
      f.damage.value = Math.min(MAX, (whole(f.damage.value, MAX) ? Number(f.damage.value) : 0) + lateFee);
      f.memo.value = [f.memo.value.trim(), `연체 ${over}일 ${won(lateFee)}`]
        .filter(Boolean)
        .join("\n")
        .slice(0, 500);
      ev.target.disabled = true;
      f.damage.dispatchEvent(new Event("input", { bubbles: true }));
      f.damage.focus();
    });
    form.onsubmit = (ev) => {
      ev.preventDefault();
      if (!whole(f.damage.value, MAX))
        return complain(form, "damage", "공제액을 0원 이상의 숫자로 적어 주세요.");
      const memo = f.memo.value.trim();
      if (Number(f.damage.value) && !memo)
        return complain(form, "memo", "공제한 이유를 적어 주세요. 정산 확인서에 함께 나와요.");
      run("back", { event: id, damage: Number(f.damage.value), memo }, form, () => {
        paint();
        detailDialog(id);
        say("반납과 정산을 기록했어요.");
      });
    };
    update();
    f.damage.focus();
  }

  /* ---------- 확인서 ---------- */
  function paper(list, shop) {
    const { e } = list[0];
    const back = e.status === "반납";
    const sum = (f) => list.reduce((s, r) => s + f(r.e), 0);
    const line = (k, v, big) => `<p class="total${big ? " big" : ""}"><span>${k}</span><b>${won(v)}</b></p>`;
    return `<article class="paper">
      <header><h3>${back ? "반납 정산 확인서" : "예약 확인서"}</h3><p>예약 번호 ${esc(e.id)}<br>발행일 ${full(today())}</p></header>
      <div class="parties"><p><span>고객</span><b>${esc(e.title)}</b></p><p><span>대여처</span><b>${esc(shop.name)}</b>${shop.contact ? `<br>${esc(shop.contact)}` : ""}</p></div>
      <p class="term"><span>대여 기간</span><b>${full(e.start)}부터 ${full(e.end)}까지, ${days(e.start, e.end)}일</b></p>
      <table><thead><tr><th scope="col">장비</th><th scope="col">수량</th><th scope="col">대여료</th><th scope="col">보증금</th></tr></thead>
      <tbody>${list.map((r) => `<tr><td>${esc(r.x.name)}</td><td>${r.e.qty}개</td><td>${won(r.e.fee)}</td><td>${won(r.e.deposit)}</td></tr>`).join("")}</tbody>
      <tfoot><tr><th scope="row" colspan="2">합계</th><td>${won(sum((v) => v.fee))}</td><td>${won(sum((v) => v.deposit))}</td></tr></tfoot></table>
      ${
        back
          ? `${line("공제액", sum((v) => v.damage))}${sum(refund) || !sum(extra) ? line("돌려줄 보증금", sum(refund), true) : ""}${sum(extra) ? line("더 받을 금액", sum(extra), true) : ""}${list
              .filter((r) => r.e.memo)
              .map((r) => `<p class="note">${esc(r.x.name)}: ${esc(r.e.memo)}</p>`)
              .join("")}`
          : line("대여료와 보증금 합계", sum((v) => v.fee + v.deposit), true)
      }
      ${shop.note ? `<p class="note">${esc(shop.note)}</p>` : ""}
      <div class="sign"><span>고객 확인</span><span>대여처 확인</span></div>
      <p class="sample">체험용 예시 문서</p>
    </article>`;
  }

  function docDialog(id) {
    const row = find(id);
    if (!row) return;
    const { e } = row;
    const mates = rows().filter(
      (r) =>
        r.e.id !== id &&
        r.e.title === e.title &&
        r.e.start === e.start &&
        r.e.end === e.end &&
        r.e.status === e.status,
    );
    const { shop } = D;
    const d = show(
      e.status === "반납" ? "정산 확인서" : "예약 확인서",
      `<div class="split doc"><form><label>대여처 이름<input name="name" maxlength="80" autocomplete="off" value="${esc(shop.name)}"></label>
        <label>대여처 연락처<input name="contact" maxlength="80" autocomplete="off" value="${esc(shop.contact)}"></label>
        <label>안내 문구<textarea name="note" rows="3" maxlength="600">${esc(shop.note)}</textarea></label>
        ${mates.length ? `<label class="tick"><input type="checkbox" name="mates" checked><span>같은 고객과 기간의 예약 ${mates.length}건 함께 넣기 (${esc(mates.map((r) => r.x.name).join(", "))})</span></label>` : ""}
        <button class="btn main">인쇄 또는 PDF 저장</button></form>
      <div class="preview" tabindex="0" role="region" aria-label="확인서 미리 보기"></div></div>`,
      { size: "wide" },
    );
    const form = $("form", d);
    const f = form.elements;
    const read = () => ({
      name: f.name.value.trim(),
      contact: f.contact.value.trim(),
      note: f.note.value.trim(),
    });
    const update = () => {
      const html = paper(f.mates?.checked ? [row, ...mates] : [row], read());
      $(".preview", d).innerHTML = html;
      $("#printout").innerHTML = html;
    };
    form.oninput = () => {
      commit((next) => void (next.shop = read()));
      update();
    };
    // 입력할 때마다 저장하므로 닫을 때 묻지 않는다
    d.addEventListener("input", () => delete d.dataset.changed);
    form.onsubmit = (ev) => {
      ev.preventDefault();
      print();
    };
    update();
  }

  const first = location.hash.slice(1);
  if (Object.hasOwn(TABS, first)) S.tab = first;
  paint();
})();
