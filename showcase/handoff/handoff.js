// 인수데스크 체험판 화면. 저장과 복원은 상위 폴더의 demo.js(window.demo)만 쓴다.
(() => {
  "use strict";
  const {
    STAGES,
    TASKS,
    ACCESS,
    VAT,
    BILLING,
    MAX_LINES,
    MAX_AMOUNT,
    hasSecret,
    totals,
    taskCount,
    linkOpen,
    today,
    run,
  } = globalThis.HandoffRules;
  const LOG_KINDS = ["작업", "장애", "고객 연락", "계약"];
  const SITUATIONS = [
    "제작 업체와 연락이 안 돼요",
    "담당자가 바뀌었어요",
    "관리 업체를 옮기고 싶어요",
    "그 밖의 사정이 있어요",
  ];
  const TABS = [
    ["request", "신청 내용"],
    ["quote", "견적·계약"],
    ["tasks", "권한 인계"],
    ["logs", "운영 기록"],
  ];
  const TAB_FOR = {
    접수: "request",
    "인수 점검": "quote",
    "견적 작성": "quote",
    "계약 확정": "tasks",
    "운영 중": "logs",
    종료: "logs",
  };
  const VIEWS = ["list", "detail", "new", "print"];
  const SCOPE_TEMPLATE =
    "포함: 도메인·호스팅 권한 이전, 소스와 데이터 백업, 관리자 계정 정리\n제외: 디자인 개편, 새 기능 개발\n지급 조건: 계약할 때 50%, 인수를 마친 뒤 50%";
  const PAGE = 12;
  const SECRET_MESSAGE =
    "비밀번호, 주민등록번호, 카드번호, 접속 키로 보이는 내용이 있어요. 지운 뒤 다시 저장해 주세요.";

  const app = document.getElementById("app");
  const toastBox = document.getElementById("toast");

  /* ---------- 저장 ---------- */
  const clone = (v) => JSON.parse(JSON.stringify(v));
  const isObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);
  const usable = (s) =>
    isObject(s) &&
    s.version === 1 &&
    isObject(s.ui) &&
    isObject(s.drafts) &&
    isObject(s.supplier) &&
    isObject(s.sent) &&
    Array.isArray(s.items) &&
    s.items.every(
      (x) =>
        isObject(x) &&
        typeof x.id === "string" &&
        typeof x.name === "string" &&
        STAGES.includes(x.status) &&
        isObject(x.tasks) &&
        [x.events, x.applies, x.quoteHistory].every(Array.isArray) &&
        (!x.quote || Array.isArray(x.quote.lines)),
    );

  let notice = "";
  function restore() {
    const seed = globalThis.HandoffSeed();
    if (!window.demo) {
      notice =
        "체험판 공통 파일을 불러오지 못했어요. 그대로 쓸 수 있지만 새로고침하면 처음 예시로 돌아가요.";
      return seed;
    }
    try {
      const saved = window.demo.load(seed);
      if (usable(saved)) return clone(saved);
    } catch {
      /* 아래에서 처음 예시로 시작한다. */
    }
    notice = "이전 기록을 읽을 수 없어 처음 예시로 시작했어요.";
    return seed;
  }
  function persist() {
    // 비밀번호로 보이는 글은 쓰던 글이라도 저장하지 않는다.
    const drafts = Object.fromEntries(
      Object.entries(S.drafts).filter(([, d]) => !hasSecret(JSON.stringify(d))),
    );
    const supplier = Object.fromEntries(
      Object.entries(S.supplier).filter(([, v]) => !hasSecret(v)),
    );
    try {
      window.demo?.save({ ...S, drafts, supplier });
    } catch {
      toast("이 탭에 저장하지 못했어요. 새로고침하면 바뀐 내용이 사라져요.");
    }
  }

  const S = restore();
  // 새로고침하면 처음으로 돌아가도 되는 화면 상태
  const T = { q: "", stage: "all", dialog: null, editQuote: null, shown: PAGE };

  /* ---------- 작은 도구 ---------- */
  const esc = (v) =>
    String(v ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const num = (n) => Number(n || 0).toLocaleString("ko-KR");
  const won = (n) => num(n) + "원";
  const dateText = (d) => {
    const [y, m, day] = String(d || "")
      .split("-")
      .map(Number);
    return day ? `${y}년 ${m}월 ${day}일` : "";
  };
  const localDay = (stamp) => new Date(stamp).toLocaleDateString("sv-SE");
  const shortDay = (stamp) =>
    new Date(stamp).toLocaleDateString("ko-KR", {
      month: "long",
      day: "numeric",
    });
  const stampText = (stamp) =>
    new Date(stamp).toLocaleString("ko-KR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  const daysLeft = (d) =>
    Math.round((Date.parse(d) - Date.parse(today())) / 86400000);
  const quoteNo = (x) => "HD-" + String(x.no).padStart(4, "0");
  const current = () => S.items.find((x) => x.id === S.ui.id);
  const draft = (key) => S.drafts[key] || {};
  const icon = (d) =>
    `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const ICON = {
    plus: "M12 5v14M5 12h14",
    back: "M15 5l-7 7 7 7",
    check: "M5 12.5l4.5 4.5L19 7.5",
    close: "M6 6l12 12M18 6L6 18",
    print: "M7 9V4h10v5M7 18H4v-8h16v8h-3M7 14h10v6H7z",
    customer: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.5-6 8-6s8 2 8 6",
  };

  let toastTimer;
  function toast(text) {
    clearTimeout(toastTimer);
    toastBox.textContent = text;
    toastBox.classList.add("on");
    toastTimer = setTimeout(() => {
      toastBox.classList.remove("on");
      toastBox.textContent = "";
    }, 4500);
  }

  function field({
    key,
    name,
    label,
    hint = "",
    value = "",
    rows = 0,
    attrs = "",
    options,
    required = true,
  }) {
    const id = `f-${name}`;
    const v = draft(key)[name] ?? value ?? "";
    const common = `id="${id}" name="${name}" data-label="${esc(label)}" ${required ? "required" : ""} aria-describedby="${hint ? id + "-hint " : ""}${id}-err" ${attrs}`;
    const control = options
      ? `<select ${common}>${options.map((o) => `<option ${o === v ? "selected" : ""}>${esc(o)}</option>`).join("")}</select>`
      : rows
        ? `<textarea ${common} rows="${rows}">\n${esc(v)}</textarea>`
        : `<input ${common} value="${esc(v)}">`;
    return `<div class="field"><label for="${id}">${esc(label)}${required ? "" : ' <span class="opt">선택</span>'}</label>${control}${hint ? `<p class="hint" id="${id}-hint">${hint}</p>` : ""}<p class="field-err" id="${id}-err" hidden></p></div>`;
  }
  const formError = '<p class="form-err" role="alert" hidden></p>';
  const dirtyMark =
    '<span class="dirty" hidden>저장하지 않은 변경이 있어요.</span>';

  /* ---------- 단계 안내 ---------- */
  function nextStep(x) {
    if (x.archived) return ["보관했어요"];
    if (x.status === "접수")
      return x.applies.length
        ? ["고객 신청이 들어왔어요", true]
        : [linkOpen(x) ? "고객 신청을 기다려요" : "신청서를 열어 주세요"];
    if (x.status === "인수 점검")
      return [x.quote ? "견적을 확인할 차례예요" : "견적을 쓸 차례예요"];
    if (x.status === "견적 작성") return ["고객 동의를 받을 차례예요"];
    if (x.status === "계약 확정") {
      const left = TASKS.length - taskCount(x);
      return [left ? `넘겨받을 권한 ${left}가지` : "운영을 시작할 수 있어요"];
    }
    if (x.status === "운영 중") {
      const left = daysLeft(x.quote.end);
      if (left < 0) return ["계약 종료일이 지났어요", true];
      if (left <= 30)
        return [left ? `계약 종료 ${left}일 전` : "오늘 계약 종료", true];
      return [`${dateText(x.quote.end)}까지 계약`];
    }
    return ["관리를 마쳤어요"];
  }

  /* ---------- 위쪽 ---------- */
  function topBar() {
    const role = (id, label) =>
      `<button type="button" id="role-${id}" data-do="role" data-role="${id}" aria-pressed="${S.ui.role === id}">${label}</button>`;
    return `<header class="top"><div class="wrap">
      <p class="brand"><img src="./icon.svg" alt="" width="30" height="30">인수데스크</p>
      <div class="roles" role="group" aria-label="보는 사람 바꾸기">${role("staff", "담당자 화면")}${role("guest", "고객 화면")}</div>
    </div></header>`;
  }

  function overview() {
    const live = S.items.filter((x) => !x.archived);
    const moving = live.filter((x) => STAGES.indexOf(x.status) < 4).length;
    return `<section class="overview" data-part="overview" aria-labelledby="overview-h"><div class="wrap">
      <div class="overview-head"><div><h1 id="overview-h">인수 현황</h1><p>가상 고객 ${live.length}곳 가운데 ${moving}곳을 넘겨받고 있어요.</p></div>
      <button type="button" class="on-dark" id="new" data-do="new-view">${icon(ICON.plus)}새 인수 건</button></div>
      <ol class="line">${STAGES.map((s) => {
        const here = live.filter((x) => x.status === s);
        return `<li data-empty="${!here.length}"><button type="button" id="stage-${STAGES.indexOf(s)}" data-do="stage-filter" data-stage="${s}" aria-pressed="${T.stage === s}"><b>${here.length}</b><span class="line-name">${s}</span><span class="line-who">${here.length ? esc(here[0].name) + (here.length > 1 ? ` 외 ${here.length - 1}곳` : "") : "없음"}</span></button></li>`;
      }).join("")}</ol>
    </div></section>`;
  }

  /* ---------- 목록 ---------- */
  function rowList() {
    const q = T.q.trim().toLowerCase();
    const found = S.items.filter((x) =>
      q
        ? [x.name, x.memo, x.applies[0]?.url]
            .join(" ")
            .toLowerCase()
            .includes(q)
        : T.stage === "archive"
          ? x.archived
          : !x.archived && (T.stage === "all" || x.status === T.stage),
    );
    const title = q
      ? "찾은 결과"
      : T.stage === "archive"
        ? "보관함"
        : T.stage === "all"
          ? "전체 고객"
          : T.stage;
    const head = `<div class="list-head"><h2>${title} <span class="count">${found.length}</span></h2>${T.stage !== "all" && !q ? '<button type="button" class="link" id="show-all" data-do="show-all">전체 보기</button>' : ""}</div>`;
    if (!found.length)
      return `${head}<p class="none">${q ? `“${esc(T.q.trim())}”에 맞는 고객이 없어요.` : T.stage === "archive" ? "보관한 건이 없어요." : "이 단계에 있는 고객이 없어요."}</p>`;
    return `${head}<ul class="rows">${found
      .map((x) => {
        const at = STAGES.indexOf(x.status);
        const [text, urgent] = nextStep(x);
        const on = x.id === S.ui.id && S.ui.view !== "new";
        return `<li><button type="button" id="row-${esc(x.id)}" data-do="open" data-id="${esc(x.id)}" ${on ? 'aria-current="true"' : ""}>
        <span class="row-name">${esc(x.name)}</span><span class="row-stage">${x.archived ? "보관" : x.status}</span>
        <span class="row-next" ${urgent ? "data-urgent" : ""}>${esc(text)}</span>
        <span class="mini" aria-hidden="true">${STAGES.map((_, i) => `<i ${i <= at ? "data-on" : ""}></i>`).join("")}</span></button></li>`;
      })
      .join("")}</ul>`;
  }
  function listPane() {
    const kept = S.items.filter((x) => x.archived).length;
    return `<section class="list" aria-label="고객 목록">
      <div class="search"><label for="q" class="sr">고객 찾기</label><input id="q" type="search" value="${esc(T.q)}" placeholder="고객 이름이나 주소로 찾기" autocomplete="off"></div>
      <div data-part="rows" id="rows">${rowList()}</div>
      <button type="button" class="link" id="show-archive" data-do="show-archive" aria-pressed="${T.stage === "archive"}">보관함 ${kept}</button>
    </section>`;
  }

  /* ---------- 새 인수 건 ---------- */
  const newForm = (
    cancel,
  ) => `<form data-key="new" data-submit="new" novalidate>
    ${field({ key: "new", name: "name", label: "고객 또는 홈페이지 이름", hint: "신청서를 여는 고객에게도 이 이름이 보여요.", attrs: 'maxlength="150" autocomplete="off"' })}
    ${field({ key: "new", name: "memo", label: "지금까지 들은 내용", required: false, rows: 5, hint: "비밀번호와 접속 키는 적지 마세요.", attrs: 'maxlength="6000"' })}
    ${formError}
    <div class="actions"><button class="main" type="submit">인수 건 만들기</button>${cancel ? '<button type="button" data-do="back">취소</button>' : ""}</div>
  </form>`;
  const newPane =
    () => `<section class="detail pad" aria-labelledby="title"><button type="button" class="back" data-do="back">${icon(ICON.back)}목록으로</button>
    <h2 id="title" tabindex="-1">새 인수 건</h2>${newForm(true)}</section>`;
  const emptyPage = () => `<main class="wrap empty"><div>
    <h1 id="title" tabindex="-1">남이 만든 홈페이지, 빠짐없이 넘겨받으세요</h1>
    <ol class="how"><li><b>신청받기</b><span>고객이 신청서에 현재 상태를 적어요.</span></li><li><b>견적과 계약</b><span>금액과 범위를 정하고 견적서로 동의를 받아요.</span></li><li><b>권한 인계</b><span>도메인부터 외부 서비스까지 5가지를 넘겨받아요.</span></li><li><b>운영 기록</b><span>작업, 장애, 고객 연락을 시간순으로 남겨요.</span></li></ol>
    </div><div class="panel"><h2>첫 인수 건 만들기</h2>${newForm(false)}</div></main>`;

  /* ---------- 상세 ---------- */
  const stepper = (x) => {
    const at = STAGES.indexOf(x.status);
    return `<ol class="steps" data-part="steps" aria-label="진행 단계">${STAGES.map((s, i) => `<li ${i === at ? 'aria-current="step"' : ""} data-state="${i < at ? "done" : i === at ? "now" : "todo"}">${s}</li>`).join("")}</ol>`;
  };

  function nextBar(x) {
    const btn = (id, action, label, main = true, extra = "") =>
      `<button type="button" id="${id}" ${main ? 'class="main"' : ""} data-do="${action}" ${extra}>${label}</button>`;
    let text;
    let act;
    const quoteOld = x.quote && x.quote.end < today();
    if (x.archived) {
      text = "보관한 건이라 내용을 고칠 수 없어요.";
      act = btn("unarchive", "unarchive", "보관 풀기");
    } else if (x.status === "접수") {
      text = x.applies.length
        ? "고객 신청이 들어왔어요. 내용을 읽고 점검을 시작하세요."
        : "고객 화면에서 신청서를 보내 보세요. 들은 내용이 충분하면 바로 점검해도 돼요.";
      act =
        btn(
          "start",
          "stage",
          "인수 점검 시작",
          true,
          'data-status="인수 점검"',
        ) +
        (x.applies.length
          ? ""
          : btn("to-guest", "to-guest", "고객 화면에서 신청하기", false));
    } else if (x.status === "인수 점검" && !x.quote) {
      text = "현재 상태를 확인했으면 금액과 작업 범위를 정하세요.";
      act = btn("go-quote", "jump-quote", "견적 쓰기");
    } else if (["인수 점검", "견적 작성"].includes(x.status) && quoteOld) {
      text = "예전 견적의 계약 종료일이 지났어요. 날짜를 고쳐 다시 저장하세요.";
      act = btn("go-quote", "jump-quote", "견적 고치기");
    } else if (["인수 점검", "견적 작성"].includes(x.status)) {
      text = "견적서를 고객에게 보여 주고, 동의를 받으면 계약을 확정하세요.";
      act =
        btn("contract", "dialog", "계약 확정", true, 'data-kind="contract"') +
        btn("see-quote", "print-view", "견적서 보기", false);
    } else if (x.status === "계약 확정") {
      const left = TASKS.length - taskCount(x);
      text = left
        ? `권한 ${left}가지가 남았어요. 모두 넘겨받으면 운영을 시작할 수 있어요.`
        : "권한 5가지를 모두 넘겨받았어요. 이제 운영을 시작할 수 있어요.";
      act = left
        ? S.ui.tab === "tasks"
          ? ""
          : btn("go-tasks", "jump-tasks", "권한 인계 점검하기")
        : btn("run", "stage", "운영 시작", true, 'data-status="운영 중"');
    } else if (x.status === "운영 중") {
      const left = daysLeft(x.quote.end);
      text =
        left < 0
          ? "계약 종료일이 지났어요. 견적을 고쳐 다시 계약하거나 종료하세요."
          : taskCount(x) < TASKS.length
            ? "운영 중인데 아직 넘겨받지 못한 권한이 있어요."
            : left <= 30
              ? `${dateText(x.quote.end)}에 계약이 끝나요. 연장하려면 견적을 고쳐 동의를 받으세요.`
              : `${dateText(x.quote.end)}까지 관리하기로 계약했어요.`;
      act =
        left <= 30
          ? btn("go-quote", "jump-quote", "견적 고치기")
          : S.ui.tab === "logs"
            ? ""
            : btn("go-logs", "jump-logs", "기록 남기기");
    } else {
      text = "관리를 마친 건이에요. 다시 맡게 되면 점검부터 시작하세요.";
      act = btn(
        "reopen",
        "stage",
        "다시 열기",
        true,
        'data-status="인수 점검"',
      );
    }
    return `<div class="next" data-part="next"><p>${text}</p>${act ? `<div class="actions">${act}</div>` : ""}</div>`;
  }

  /* 신청 내용 */
  function requestPanel(x) {
    const open = linkOpen(x);
    const share =
      x.archived || x.status === "종료"
        ? ""
        : `<section class="sec" aria-labelledby="share-h"><h3 id="share-h">고객 신청서</h3>
      <p>고객은 로그인 없이 신청서만 보낼 수 있어요. 견적과 운영 기록은 고객에게 보이지 않아요.</p>
      <p class="share-state" data-open="${open}">${open ? `신청서가 열려 있어요. ${stampText(x.link)}에 저절로 닫혀요.` : "신청서가 닫혀 있어요. 열면 7일 동안 신청을 받을 수 있어요."}</p>
      <div class="actions">${open ? '<button type="button" class="main" id="guest-open" data-do="to-guest">고객 화면으로 보기</button><button type="button" id="revoke" data-do="revoke">신청서 닫기</button>' : '<button type="button" id="share" data-do="share">신청서 열기</button>'}</div>
      <p class="hint">체험판에서는 실제 링크를 만들거나 보내지 않아요.</p></section>`;
    return `${
      x.applies.length
        ? x.applies
            .map(
              (a, i) =>
                `<section class="sec apply" aria-labelledby="apply-${i}"><h3 id="apply-${i}">${i === 0 ? "고객이 보낸 신청" : "이전에 보낸 신청"} <time datetime="${esc(a.stamp)}">${stampText(a.stamp)}</time></h3>
      <blockquote class="text">${esc(a.want)}</blockquote>
      <dl class="facts"><div><dt>홈페이지</dt><dd>${esc(a.url)}</dd></div><div><dt>상황</dt><dd>${esc(a.situation)}</dd></div></dl>
      <h4>고객이 직접 들어갈 수 있는 것</h4><ul class="access">${TASKS.map(([n], j) => `<li data-has="${esc(a.access?.[j])}"><span>${n}</span><b>${esc(a.access?.[j] || "모름")}</b></li>`).join("")}</ul></section>`,
            )
            .join("")
        : '<section class="sec"><h3>고객이 보낸 신청</h3><p class="none">아직 받은 신청이 없어요.</p></section>'
    }
    ${x.memo ? `<section class="sec"><h3>처음에 들은 내용</h3><p class="text">${esc(x.memo)}</p></section>` : ""}${share}`;
  }

  /* 견적·계약 */
  const parseAmount = (v) => {
    const s = String(v ?? "").replace(/[,\s원]/g, "");
    return /^\d{1,9}$/.test(s) ? Number(s) : NaN;
  };
  const quoteForm = (x) => {
    const d = S.drafts["quote:" + x.id];
    const q = x.quote;
    return {
      lines:
        d?.lines ||
        (q
          ? q.lines.map((l) => ({ name: l.name, amount: num(l.amount) }))
          : [{ name: "", amount: "" }]),
      vat: d?.vat || q?.vat || VAT[0],
    };
  };
  const sumRows = (lines, vat) => {
    const t = totals(
      lines.map((l) => ({ amount: parseAmount(l.amount) || 0 })),
      vat,
    );
    return `<div><dt>공급가액</dt><dd>${won(t.supply)}</dd></div><div><dt>부가세</dt><dd>${won(t.tax)}</dd></div><div class="sum"><dt>합계</dt><dd>${won(t.total)}</dd></div>`;
  };
  const lineTable = (q) =>
    `<table class="lines"><thead><tr><th scope="col">항목</th><th scope="col">금액</th></tr></thead><tbody>${q.lines.map((l) => `<tr><td>${esc(l.name)}</td><td>${won(l.amount)}</td></tr>`).join("")}</tbody></table><dl class="sums">${sumRows(q.lines, q.vat)}</dl>`;

  function quotePanel(x) {
    const key = "quote:" + x.id;
    const closed = x.archived || x.status === "종료";
    const locked = ["계약 확정", "운영 중"].includes(x.status);
    const editing = !closed && (!locked || T.editQuote === x.id);
    const q = x.quote;
    const contract = x.contract
      ? `<section class="sec contract"><h3>가상 계약</h3><dl class="facts"><div><dt>확정한 날</dt><dd>${dateText(localDay(x.contract.stamp))}</dd></div><div><dt>계약 종료일</dt><dd>${dateText(q.end)}</dd></div><div><dt>고객 동의</dt><dd>${esc(x.contract.proof)}</dd></div></dl></section>`
      : "";
    let body;
    if (editing) {
      const f = quoteForm(x);
      body = `${locked ? '<p class="guard">저장하면 계약 확정이 풀리고 ‘견적 작성’ 단계로 돌아가요. 고객 동의를 다시 받아야 해요.</p>' : ""}
      <form data-key="${esc(key)}" data-submit="quote" novalidate>
        <fieldset class="line-edit" aria-describedby="lines-err"><legend>견적 항목</legend>
        <div class="line-row line-cap" aria-hidden="true"><span>항목</span><span>금액(원)</span></div>
        ${f.lines
          .map(
            (l, i) =>
              `<div class="line-row"><input id="ln-${i}" name="ln" aria-label="${i + 1}번 항목 이름" value="${esc(l.name)}" maxlength="60" autocomplete="off"><input id="la-${i}" name="la" aria-label="${i + 1}번 항목 금액(원)" value="${esc(l.amount)}" inputmode="numeric" maxlength="13" autocomplete="off"><button type="button" class="square" id="ld-${i}" data-do="line-del" data-i="${i}" aria-label="${i + 1}번 항목 빼기" ${f.lines.length < 2 ? "disabled" : ""}>${icon(ICON.close)}</button></div>`,
          )
          .join("")}
        <p class="field-err" id="lines-err" hidden></p>
        <button type="button" class="link" id="line-add" data-do="line-add" ${f.lines.length >= MAX_LINES ? "disabled" : ""}>항목 더하기</button></fieldset>
        <dl class="sums" id="sums" aria-live="polite">${sumRows(f.lines, f.vat)}</dl>
        <div class="three">
        ${field({ key, name: "vat", label: "부가세", options: VAT, value: q?.vat || VAT[0] })}
        ${field({ key, name: "billing", label: "비용 구분", options: BILLING, value: q?.billing || BILLING[0] })}
        ${field({ key, name: "end", label: "계약 종료일", value: q?.end, attrs: `type="date" min="${today()}" max="2099-12-31"` })}</div>
        ${field({ key, name: "scope", label: "작업 범위와 조건", value: q?.scope, rows: 6, hint: "하지 않는 일과 지급 조건도 꼭 적으세요.", attrs: 'maxlength="2000"' })}
        <button type="button" class="link" id="template" data-do="template">기본 문구 넣기</button>
        ${formError}
        <div class="actions"><button type="submit" ${q ? "" : 'class="main"'} id="quote-save">견적 저장</button>${q ? '<button type="button" data-do="print-view" id="quote-print">저장한 견적서 보기</button>' : ""}${locked ? '<button type="button" id="quote-cancel" data-do="quote-cancel">고치지 않기</button>' : ""}${dirtyMark}</div>
      </form>`;
    } else
      body = q
        ? `${lineTable(q)}<dl class="facts"><div><dt>비용 구분</dt><dd>${q.billing}</dd></div><div><dt>계약 종료일</dt><dd>${dateText(q.end)}</dd></div></dl><p class="text scope">${esc(q.scope)}</p>
        <div class="actions"><button type="button" id="quote-print" data-do="print-view">견적서 보기</button>${closed ? "" : '<button type="button" id="quote-edit" data-do="quote-edit">견적 고치기</button>'}</div>`
        : '<p class="none">아직 쓴 견적이 없어요.</p>';
    const old = x.quoteHistory.length
      ? `<details class="history"><summary>이전 견적 ${x.quoteHistory.length}건</summary><ul>${x.quoteHistory.map((h) => `<li><span>${dateText(localDay(h.stamp))}</span><b>${won(totals(h.lines, h.vat).total)}</b><span>${h.lines.map((l) => esc(l.name)).join(", ")}</span></li>`).join("")}</ul></details>`
      : "";
    return `${contract}<section class="sec" aria-labelledby="quote-h"><h3 id="quote-h">견적</h3>${body}${old}</section>`;
  }

  /* 권한 인계 */
  function taskPanel(x) {
    const n = taskCount(x);
    const off = x.archived || x.status === "종료";
    const answers = x.applies[0]?.access;
    return `<section class="sec" aria-labelledby="tasks-h"><h3 id="tasks-h" class="sr">권한 인계 점검</h3>
      <fieldset class="board" ${off ? "disabled" : ""}><legend class="sr">넘겨받은 권한 표시하기</legend>
        <div class="board-head" data-part="board-head" aria-hidden="true"><span>아직 남은 권한 <b>${TASKS.length - n}</b></span><span>넘겨받은 권한 <b>${n}</b></span></div>
        ${TASKS.map(
          ([name, how], i) =>
            `<label class="lane"><input type="checkbox" id="task-${i}" data-task="${i}" ${x.tasks[i] ? "checked" : ""} aria-labelledby="task-n-${i}" aria-describedby="task-h-${i}">
          <span class="token"><span class="box">${icon(ICON.check)}</span><span><b id="task-n-${i}">${name}</b>${answers ? `<small>고객 접속 ${esc(answers[i])}</small>` : ""}</span></span>
          <span class="lane-how" id="task-h-${i}">${how}</span>
          <span class="lane-done" data-part="done-${i}">${x.tasks[i] ? `${shortDay(x.tasks[i])}에 확인했어요.` : ""}</span></label>`,
        ).join("")}
      </fieldset>
      <p class="hint">항목을 누르면 넘겨받은 쪽으로 옮겨지고 운영 기록에 남아요. 비밀번호는 받아 적지 말고 관리자 초대나 명의 이전으로 넘겨받으세요.</p></section>`;
  }

  /* 운영 기록 */
  function eventItem(e) {
    const m = e.title.match(/^\[(고객 신청|작업|장애|고객 연락|계약)\]\s*/);
    const kind = m
      ? m[1]
      : STAGES.includes(e.title)
        ? "단계"
        : e.title.startsWith("인계 확인")
          ? "인계"
          : "기록";
    const text = m
      ? e.title.slice(m[0].length)
      : kind === "단계"
        ? `‘${e.title}’ 단계로 옮겼어요.`
        : e.title;
    return `<li data-kind="${kind}"><div class="when"><b>${kind}</b><time datetime="${esc(e.stamp)}">${stampText(e.stamp)}</time></div><p class="text">${esc(text)}</p></li>`;
  }
  function logPanel(x) {
    const key = "log:" + x.id;
    const more = x.events.length - T.shown;
    return `<section class="sec" aria-labelledby="logs-h"><h3 id="logs-h" class="sr">운영 기록</h3>
      ${
        x.archived
          ? ""
          : `<form class="log-form" data-key="${esc(key)}" data-submit="log" novalidate><div class="log-fields">
        ${field({ key, name: "kind", label: "종류", options: LOG_KINDS, value: "작업" })}
        ${field({ key, name: "title", label: "한 일이나 알게 된 것", rows: 2, attrs: 'maxlength="980"' })}</div>${formError}
        <div class="actions"><button type="submit" class="main" id="log-save">기록 남기기</button><span class="hint">남긴 기록은 고치거나 지울 수 없어요.</span></div></form>`
      }
      ${x.events.length ? `<ol class="events">${x.events.slice(0, T.shown).map(eventItem).join("")}</ol>` : '<p class="none">아직 기록이 없어요.</p>'}
      ${more > 0 ? `<button type="button" id="more" data-do="more">이전 기록 ${more}개 더 보기</button>` : ""}</section>`;
  }

  function detailPane(x) {
    const panel = {
      request: requestPanel,
      quote: quotePanel,
      tasks: taskPanel,
      logs: logPanel,
    }[S.ui.tab];
    const badge = {
      request: x.applies.length,
      tasks: `${taskCount(x)}/${TASKS.length}`,
      logs: x.events.length,
    };
    const canEnd = ["계약 확정", "운영 중"].includes(x.status) && !x.archived;
    return `<section class="detail" aria-labelledby="title"><div class="detail-top">
      <button type="button" class="back" data-do="back">${icon(ICON.back)}목록으로</button>
      <div class="head"><h2 id="title" tabindex="-1">${esc(x.name)}</h2><p>${x.archived ? "보관함" : esc(x.applies[0]?.url || "주소 확인 전")}</p></div>
      ${stepper(x)}${nextBar(x)}</div>
      <div class="tabs" role="tablist" aria-label="인수 건 내용">${TABS.map(([id, label]) => `<button type="button" role="tab" id="tab-${id}" data-do="tab" data-tab="${id}" aria-controls="panel" aria-selected="${S.ui.tab === id}" tabindex="${S.ui.tab === id ? 0 : -1}">${label}${badge[id] ? ` <span data-part="badge-${id}">${badge[id]}</span>` : ""}</button>`).join("")}</div>
      <div class="pad" id="panel" role="tabpanel" aria-labelledby="tab-${S.ui.tab}" tabindex="0">${panel(x)}</div>
      <div class="foot">${x.archived ? '<button type="button" id="purge" class="danger" data-do="dialog" data-kind="purge">완전히 지우기</button>' : `${canEnd ? '<button type="button" id="end" data-do="dialog" data-kind="end">계약 종료</button>' : ""}<button type="button" id="archive" data-do="dialog" data-kind="archive">보관하기</button>`}</div>
    </section>`;
  }

  /* ---------- 확인 창 ---------- */
  function dialogBox(x) {
    if (!T.dialog || !x) return "";
    const box = (title, body, label, danger) =>
      `<dialog id="dialog" aria-labelledby="dialog-h"><h2 id="dialog-h">${title}</h2>${body.lead}<form data-key="${T.dialog}:${esc(x.id)}" data-submit="${T.dialog}" novalidate>${body.fields || ""}${formError}<div class="actions"><button type="submit" class="${danger ? "danger" : "main"}">${label}</button><button type="button" data-do="close">취소</button></div></form></dialog>`;
    if (T.dialog === "contract") {
      const key = "contract:" + x.id;
      return box(
        "이 견적으로 계약을 확정할까요?",
        {
          lead: `<dl class="facts"><div><dt>합계</dt><dd class="amount">${won(totals(x.quote.lines, x.quote.vat).total)}</dd></div><div><dt>계약 종료일</dt><dd>${dateText(x.quote.end)}</dd></div></dl>${S.drafts["quote:" + x.id] ? '<p class="guard">저장하지 않은 견적 변경은 계약에 들어가지 않아요.</p>' : ""}`,
          fields:
            field({
              key,
              name: "proof",
              label: "고객 동의를 확인한 방법",
              hint: "예: 서명한 견적서를 받음, 이메일 답장. 운영 기록에 함께 남아요.",
              attrs: 'maxlength="300" autocomplete="off"',
            }) +
            '<p class="hint">체험판의 가상 계약이에요. 실제 계약이 맺어지지 않아요.</p>',
        },
        "계약 확정",
      );
    }
    if (T.dialog === "end")
      return box(
        "계약을 종료할까요?",
        {
          lead: "<p>신청서를 닫고 종료 단계로 옮겨요. 기록은 그대로 남아요.</p>",
        },
        "계약 종료",
      );
    if (T.dialog === "purge")
      return box(
        "완전히 지울까요?",
        {
          lead: "<p>이 고객의 신청, 견적, 기록이 모두 사라지고 되돌릴 수 없어요.</p>",
        },
        "완전히 지우기",
        true,
      );
    return box(
      "보관할까요?",
      {
        lead: "<p>신청서가 닫히고 보관함으로 옮겨져요. 언제든 풀 수 있어요.</p>",
      },
      "보관하기",
    );
  }

  /* ---------- 견적서 ---------- */
  function printPage(x) {
    const q = x.quote;
    const t = totals(q.lines, q.vat);
    const sup = (name, label) =>
      `<div><dt><label for="sup-${name}">${label}</label></dt><dd><input id="sup-${name}" data-supplier="${name}" value="${esc(S.supplier[name])}" maxlength="80" autocomplete="off"></dd></div>`;
    return `<main class="wrap print-page">
      <div class="print-bar"><button type="button" data-do="print-back">${icon(ICON.back)}돌아가기</button><button type="button" class="main" id="print" data-do="print">${icon(ICON.print)}인쇄 또는 PDF 저장</button>
      <p>공급자 칸은 눌러서 바꿀 수 있어요. 비워 두면 손으로 적을 빈칸으로 나와요.</p></div>
      <article class="paper" aria-labelledby="title">
        <p class="sample">체험판 예시 문서예요. 실제 견적이나 계약으로 쓸 수 없어요.</p>
        <header><h1 id="title" tabindex="-1">견적서</h1><dl><div><dt>견적 번호</dt><dd>${quoteNo(x)}</dd></div><div><dt>작성일</dt><dd>${dateText(localDay(q.stamp))}</dd></div></dl></header>
        <div class="parties"><section><h2>고객</h2><p class="client">${esc(x.name)} 귀하</p><p>아래와 같이 홈페이지 인수 업무를 견적해요.</p></section>
        <section><h2>공급자</h2><dl>${sup("company", "상호")}${sup("owner", "대표자")}${sup("number", "사업자등록번호")}${sup("contact", "연락처")}</dl></section></div>
        <div class="paper-total"><span>견적 금액 <small>부가세 포함, ${q.billing}</small></span><strong>${won(t.total)}</strong></div>
        <section>${lineTable(q)}</section>
        <section><h2>작업 범위와 조건</h2><p class="text">${esc(q.scope)}</p></section>
        <section><h2>권한 인계 항목</h2><p>${TASKS.map(([n]) => n).join(", ")}</p><p>비밀번호는 문서로 주고받지 않고 관리자 초대나 명의 이전으로 인계해요.</p></section>
        <section class="term"><h2>계약 종료일</h2><p>${dateText(q.end)}</p></section>
        <footer><p>위 견적 내용에 동의합니다.</p><div class="sign"><span>날짜</span><span>고객 (서명)</span><span>공급자 (서명)</span></div></footer>
      </article></main>`;
  }

  /* ---------- 고객 화면 ---------- */
  const guestable = () =>
    S.items.filter((x) => !x.archived && x.status !== "종료");
  function guestPage() {
    const list = guestable();
    const x = list.find((v) => v.id === S.ui.id);
    if (!x)
      return `<main class="wrap guest"><div class="sheet"><h1 id="title" tabindex="-1">신청을 받을 고객이 없어요</h1><p>담당자 화면에서 새 인수 건을 만들면 고객 화면을 볼 수 있어요.</p><div class="actions"><button type="button" class="main" data-do="role" data-role="staff" id="guest-staff">담당자 화면으로</button></div></div></main>`;
    const picker = `<div class="guest-bar"><div class="wrap"><label for="guest-pick">고객이 링크를 열면 보는 화면이에요.</label><select id="guest-pick">${list.map((v) => `<option value="${esc(v.id)}" ${v === x ? "selected" : ""}>${esc(v.name)}</option>`).join("")}</select></div></div>`;
    let body;
    if (S.sent[x.id]) {
      const a = S.sent[x.id];
      body = `<h1 id="title" tabindex="-1">신청을 보냈어요</h1><p>담당자가 내용을 확인한 뒤 연락드릴 거예요. 이 화면은 닫아도 돼요.</p>
        <h2>보낸 내용</h2><dl class="facts"><div><dt>홈페이지</dt><dd>${esc(a.url)}</dd></div><div><dt>상황</dt><dd>${esc(a.situation)}</dd></div><div class="wide"><dt>직접 들어갈 수 있는 것</dt><dd>${TASKS.map(([n], i) => `${n} ${esc(a.access[i])}`).join(", ")}</dd></div><div class="wide"><dt>부탁할 일</dt><dd class="text">${esc(a.want)}</dd></div></dl>
        <div class="actions"><button type="button" class="main" id="see-staff" data-do="see-staff">담당자 화면에서 확인하기</button><button type="button" id="again" data-do="again">빠뜨린 내용 더 보내기</button></div>`;
    } else if (!linkOpen(x))
      body = `<h1 id="title" tabindex="-1">신청서를 열 수 없어요</h1><p>링크가 닫혔거나 기간이 지났어요. 담당자에게 새 링크를 요청해 주세요.</p>
        <div class="actions"><button type="button" class="main" id="guest-share" data-do="share">담당자가 다시 열어 준 것으로 하기</button></div>`;
    else {
      const key = "apply:" + x.id;
      body = `<h1 id="title" tabindex="-1">홈페이지 인수 신청</h1><p class="for">${esc(x.name)}</p>
        <p>아는 만큼만 적어 주세요. 모르는 것은 담당자가 함께 확인해요.</p>
        <p class="guard">비밀번호, 주민등록번호, 카드번호는 받지 않아요. 접속 권한은 나중에 초대나 명의 이전으로 안전하게 넘겨받아요.</p>
        <form data-key="${esc(key)}" data-submit="apply" novalidate>
        ${field({ key, name: "url", label: "홈페이지 주소", hint: "예: example.com", attrs: 'inputmode="url" maxlength="250" autocomplete="off" autocapitalize="off" spellcheck="false"' })}
        ${field({ key, name: "situation", label: "지금 어떤 상황인가요?", options: SITUATIONS, value: SITUATIONS[0] })}
        <fieldset class="answers"><legend>직접 들어갈 수 있는 것</legend>${TASKS.map(
          ([name], i) => {
            const v = draft(key)["a" + i] || "모름";
            return `<div class="answer" role="radiogroup" aria-label="${name}"><span>${name}</span><div>${ACCESS.map((o) => `<label><input type="radio" id="a${i}-${ACCESS.indexOf(o)}" name="a${i}" value="${o}" ${o === v ? "checked" : ""}><span>${o}</span></label>`).join("")}</div></div>`;
          },
        ).join("")}</fieldset>
        ${field({ key, name: "want", label: "부탁하고 싶은 일", rows: 5, hint: "예: 관리자 화면에 못 들어가요. 전화번호를 바꾸고 싶어요.", attrs: 'maxlength="1200"' })}
        ${formError}<div class="actions"><button type="submit" class="main" id="apply">신청 보내기</button></div></form>`;
    }
    return `${picker}<main class="wrap guest"><div class="sheet">${body}</div></main>`;
  }

  /* ---------- 그리기 ---------- */
  let focusNext = "";
  function settle() {
    const u = S.ui;
    if (!["staff", "guest"].includes(u.role)) u.role = "staff";
    if (!VIEWS.includes(u.view)) u.view = "list";
    if (!TABS.some(([id]) => id === u.tab)) u.tab = "request";
    if (!current() && S.items.length) {
      const x = S.items.find((v) => !v.archived) || S.items[0];
      u.id = x.id;
      u.tab = TAB_FOR[x.status];
      if (u.view !== "new") u.view = "list";
    }
    if (u.view === "print" && !current()?.quote) u.view = "detail";
  }
  function page() {
    const x = current();
    const alert = notice
      ? `<div class="notice wrap" role="alert"><span>${esc(notice)}</span><button type="button" data-do="notice-close">닫기</button></div>`
      : "";
    if (S.ui.role === "guest") return topBar() + alert + guestPage();
    if (!S.items.length) return topBar() + alert + emptyPage();
    if (S.ui.view === "print") return topBar() + alert + printPage(x);
    return `${topBar()}${alert}<main>${overview()}<div class="wrap cols">${listPane()}${S.ui.view === "new" ? newPane() : detailPane(x)}</div></main>${dialogBox(x)}`;
  }

  function draw() {
    settle();
    const active = app.contains(document.activeElement)
      ? document.activeElement
      : null;
    const back = active?.id;
    const range =
      active && /^(text|search|textarea)$/.test(active.type || "")
        ? [active.selectionStart, active.selectionEnd]
        : null;
    app.dataset.view = S.ui.view;
    app.dataset.role = S.ui.role;
    app.innerHTML = page();
    const x = current();
    document.title =
      (S.ui.role === "guest"
        ? "홈페이지 인수 신청"
        : S.ui.view === "print"
          ? `견적서 ${x.name}`
          : S.ui.view === "new"
            ? "새 인수 건"
            : S.ui.view === "detail" && x
              ? x.name
              : "인수 현황") + " | 인수데스크 체험판";
    for (const form of app.querySelectorAll("form[data-key]")) markDirty(form);
    const dialog = document.getElementById("dialog");
    if (dialog) {
      dialog.showModal();
      dialog.addEventListener("close", () => {
        if (!dialog.isConnected) return;
        const kind = T.dialog;
        T.dialog = null;
        document.getElementById(kind)?.focus();
      });
    }
    const wanted = focusNext;
    focusNext = "";
    const target =
      (wanted && document.querySelector(wanted)) ||
      (back && document.getElementById(back));
    if (target && app.contains(target)) {
      target.focus({ preventScroll: !wanted || wanted === "#title" });
      if (wanted === "#title") reveal(target);
      if (range && !wanted && target.setSelectionRange)
        try {
          target.setSelectionRange(...range);
        } catch {
          /* 선택 범위가 없는 입력은 넘어간다. */
        }
    }
  }
  // 새 화면의 제목이 보이지 않을 때만 움직인다.
  function reveal(el) {
    const r = el.getBoundingClientRect();
    if (r.top < 0 || r.top > innerHeight * 0.6)
      scrollTo(0, Math.max(0, r.top + scrollY - 72));
  }
  // 입력 중인 요소를 건드리지 않고 표시한 조각만 바꾼다.
  function patch() {
    const next = document.createElement("template");
    next.innerHTML = page();
    for (const el of app.querySelectorAll("[data-part]")) {
      const fresh = next.content.querySelector(
        `[data-part="${el.dataset.part}"]`,
      );
      if (fresh && fresh.innerHTML !== el.innerHTML)
        el.innerHTML = fresh.innerHTML;
    }
  }

  /* ---------- 이동. 브라우저 뒤로 가기도 화면 단위로 움직인다. ---------- */
  function go(ui, focus = "#title") {
    const before = JSON.stringify(S.ui);
    Object.assign(S.ui, ui);
    T.dialog = null;
    T.shown = PAGE;
    if (ui.id || ui.view || ui.role) T.editQuote = null;
    settle();
    try {
      history[JSON.stringify(S.ui) === before ? "replaceState" : "pushState"](
        clone(S.ui),
        "",
      );
    } catch {
      /* 파일로 직접 열면 주소 기록이 막힐 수 있다. */
    }
    persist();
    focusNext = focus;
    draw();
  }
  addEventListener("popstate", (e) => {
    if (!isObject(e.state)) return;
    Object.assign(S.ui, e.state);
    T.dialog = null;
    T.editQuote = null;
    persist();
    focusNext = "#title";
    draw();
  });

  /* ---------- 저장하는 일 ---------- */
  function act(op, payload, { form, ok, done } = {}) {
    const items = clone(S.items);
    let result;
    try {
      result = run(items, op, payload);
    } catch (e) {
      const box = form?.querySelector(".form-err");
      if (box) {
        box.textContent = e.message;
        box.hidden = false;
        box.scrollIntoView({ block: "nearest" });
      } else toast(e.message);
      return false;
    }
    const was = current()?.status;
    S.items = items;
    if (form) delete S.drafts[form.dataset.key];
    // 단계를 골라 보는 중이면 옮겨 간 단계를 따라간다.
    const x = current();
    if (x && !x.archived && x.status !== was && STAGES.includes(T.stage))
      T.stage = x.status;
    if (done) done(result);
    else {
      persist();
      draw();
    }
    if (ok) toast(ok);
    return true;
  }

  /* ---------- 입력 확인 ---------- */
  function setError(el, message) {
    const err = document.getElementById(el.id + "-err");
    if (!err) return;
    err.textContent = message;
    err.hidden = !message;
    if (message) el.setAttribute("aria-invalid", "true");
    else el.removeAttribute("aria-invalid");
  }
  function validate(form, extra = {}) {
    let first = null;
    for (const el of form.querySelectorAll("[data-label]")) {
      const v = el.value.trim();
      let message = "";
      if (el.required && !v)
        message = el.validity.badInput
          ? "날짜를 끝까지 골라 주세요."
          : `‘${el.dataset.label}’ 칸을 채워 주세요.`;
      else if (el.type !== "date" && hasSecret(v)) message = SECRET_MESSAGE;
      else message = extra[el.name]?.(v) || "";
      setError(el, message);
      if (message) first ||= el;
    }
    if (form.dataset.submit === "quote") {
      const bad = checkLines(form);
      if (bad) first = bad;
    }
    first?.focus();
    return !first;
  }
  function checkLines(form) {
    const names = [...form.querySelectorAll("[name=ln]")];
    const amounts = [...form.querySelectorAll("[name=la]")];
    let first = null;
    let message = "";
    const fail = (el, text) => {
      el.setAttribute("aria-invalid", "true");
      if (!first) {
        first = el;
        message = text;
      }
    };
    names.forEach((el, i) => {
      el.removeAttribute("aria-invalid");
      amounts[i].removeAttribute("aria-invalid");
      if (!el.value.trim()) fail(el, `${i + 1}번 항목의 이름을 적어 주세요.`);
      else if (hasSecret(el.value)) fail(el, SECRET_MESSAGE);
      if (!(parseAmount(amounts[i].value) > 0))
        fail(
          amounts[i],
          `${i + 1}번 항목의 금액을 1원부터 999,999,999원까지 숫자로 적어 주세요.`,
        );
    });
    const v = values(form);
    if (
      !first &&
      totals(
        v.lines.map((l) => ({ amount: parseAmount(l.amount) })),
        v.vat,
      ).total > MAX_AMOUNT
    )
      fail(amounts[0], "합계가 999,999,999원을 넘어요. 금액을 줄여 주세요.");
    const err = document.getElementById("lines-err");
    err.textContent = message;
    err.hidden = !message;
    return first;
  }
  function values(form) {
    const fd = new FormData(form);
    const o = Object.fromEntries(fd);
    if (form.dataset.submit === "quote") {
      const amounts = fd.getAll("la");
      o.lines = fd
        .getAll("ln")
        .map((name, i) => ({ name, amount: amounts[i] }));
      delete o.ln;
      delete o.la;
    }
    return o;
  }
  function markDirty(form) {
    const mark = form.querySelector(".dirty");
    if (mark) mark.hidden = !S.drafts[form.dataset.key];
  }

  /* ---------- 이벤트 ---------- */
  app.addEventListener("input", (e) => {
    const t = e.target;
    if (t.id === "q") {
      T.q = t.value;
      document.getElementById("rows").innerHTML = rowList();
      return;
    }
    if (t.dataset.supplier) {
      S.supplier[t.dataset.supplier] = t.value;
      persist();
      return;
    }
    const form = t.closest("form[data-key]");
    if (!form) return;
    const v = values(form);
    S.drafts[form.dataset.key] = v;
    persist();
    markDirty(form);
    if (["ln", "la", "vat"].includes(t.name))
      document.getElementById("sums").innerHTML = sumRows(v.lines, v.vat);
    if (t.hasAttribute("aria-invalid")) {
      if (t.dataset.label) setError(t, "");
      else {
        t.removeAttribute("aria-invalid");
        if (!form.querySelector(".line-edit [aria-invalid]"))
          document.getElementById("lines-err").hidden = true;
      }
    }
  });

  app.addEventListener("change", (e) => {
    const t = e.target;
    if (t.id === "guest-pick") return go({ id: t.value }, "#guest-pick");
    if (t.name === "la") {
      const n = parseAmount(t.value);
      if (n) t.value = num(n);
      return;
    }
    if (t.dataset.task === undefined) return;
    const i = Number(t.dataset.task);
    const ok = act(
      "task",
      { id: S.ui.id, task: i, on: t.checked },
      {
        done(x) {
          persist();
          patch();
          toast(
            t.checked
              ? taskCount(x) === TASKS.length
                ? "권한 5가지를 모두 넘겨받았어요."
                : `${TASKS[i][0]} 권한을 넘겨받았어요.`
              : `${TASKS[i][0]} 권한을 다시 확인할 항목으로 돌렸어요.`,
          );
        },
      },
    );
    if (!ok) t.checked = !t.checked;
  });

  const submits = {
    new: (form, v) =>
      act("new", v, {
        form,
        ok: "인수 건을 만들었어요.",
        done(x) {
          T.q = "";
          T.stage = "all";
          go({ view: "detail", id: x.id, tab: "request" });
        },
      }),
    quote(form, v) {
      act(
        "quote",
        {
          id: S.ui.id,
          ...v,
          lines: v.lines.map((l) => ({
            name: l.name,
            amount: parseAmount(l.amount),
          })),
        },
        {
          form,
          ok: "견적을 저장했어요.",
          done() {
            T.editQuote = null;
            persist();
            draw();
          },
        },
      );
    },
    log: (form, v) =>
      act("log", { id: S.ui.id, ...v }, { form, ok: "기록을 남겼어요." }),
    contract: (form, v) =>
      act(
        "stage",
        { id: S.ui.id, status: "계약 확정", proof: v.proof },
        {
          form,
          ok: "가상 계약을 확정했어요. 이제 권한을 넘겨받으세요.",
          done: () => go({ tab: "tasks" }),
        },
      ),
    end: (form) =>
      act(
        "stage",
        { id: S.ui.id, status: "종료" },
        { form, ok: "계약을 종료했어요.", done: () => go({ tab: "logs" }) },
      ),
    archive: (form) =>
      act(
        "archive",
        { id: S.ui.id },
        {
          form,
          ok: "보관함으로 옮겼어요.",
          done() {
            T.stage = "archive";
            T.q = "";
            go({});
          },
        },
      ),
    purge: (form) =>
      act(
        "purge",
        { id: S.ui.id },
        {
          form,
          ok: "완전히 지웠어요.",
          done() {
            const id = S.ui.id;
            for (const key of Object.keys(S.drafts))
              if (key.endsWith(":" + id)) delete S.drafts[key];
            delete S.sent[id];
            T.stage = "all";
            go({ view: "list" });
          },
        },
      ),
    apply(form, v) {
      const id = S.ui.id;
      const payload = {
        id,
        url: v.url,
        situation: v.situation,
        access: TASKS.map((_, i) => v["a" + i]),
        want: v.want,
      };
      act("apply", payload, {
        form,
        done(x) {
          S.sent[id] = x.applies[0];
          persist();
          focusNext = "#title";
          draw();
        },
      });
    },
  };
  app.addEventListener("submit", (e) => {
    e.preventDefault();
    const form = e.target;
    const kind = form.dataset.submit;
    const extra = {
      end: (d) => (d < today() ? "오늘이나 그 뒤 날짜를 골라 주세요." : ""),
    };
    if (submits[kind] && validate(form, extra))
      submits[kind](form, values(form));
  });

  const openTab = (tab, focus) => go({ view: "detail", tab }, focus);
  // 저장 전 견적 항목 수를 바꾼다.
  function editLines(change, focus) {
    const form = app.querySelector('form[data-submit="quote"]');
    const v = values(form);
    change(v.lines);
    S.drafts[form.dataset.key] = v;
    persist();
    focusNext = focus(v.lines);
    draw();
  }
  const actions = {
    role(b) {
      const role = b.dataset.role;
      if (role === S.ui.role) return;
      const x = current();
      // 신청서가 열린 고객을 먼저 보여 준다.
      const id =
        role === "guest" && !(x && linkOpen(x))
          ? guestable().find((v) => linkOpen(v))?.id
          : undefined;
      go(
        {
          role,
          ...(id ? { id } : {}),
          view: "detail",
          tab: role === "staff" && x ? TAB_FOR[x.status] : S.ui.tab,
        },
        `#role-${role}`,
      );
      scrollTo(0, 0);
    },
    "to-guest"() {
      const x = current();
      if (!linkOpen(x) && !act("share", { id: x.id }, { done() {} })) return;
      go({ role: "guest" });
    },
    "see-staff"() {
      T.stage = "all";
      T.q = "";
      go({ role: "staff", view: "detail", tab: "request" });
    },
    again() {
      delete S.sent[S.ui.id];
      persist();
      focusNext = "#title";
      draw();
    },
    open(b) {
      const x = S.items.find((v) => v.id === b.dataset.id);
      go({ view: "detail", id: x.id, tab: TAB_FOR[x.status] });
    },
    back() {
      go({ view: "list" }, "#row-" + CSS.escape(S.ui.id));
      if (document.activeElement === document.body)
        document.getElementById("new")?.focus();
    },
    "new-view": () => go({ view: "new" }, "#f-name"),
    "stage-filter"(b) {
      T.stage = T.stage === b.dataset.stage ? "all" : b.dataset.stage;
      T.q = "";
      const first = S.items.find((x) => !x.archived && x.status === T.stage);
      // 넓은 화면에서는 고른 단계의 첫 고객을 바로 보여 준다.
      if (first && current()?.status !== T.stage && wide.matches)
        return go(
          { view: "list", id: first.id, tab: TAB_FOR[first.status] },
          "#" + b.id,
        );
      if (S.ui.view === "new") return go({ view: "list" }, "#" + b.id);
      draw();
    },
    "show-all"() {
      T.stage = "all";
      focusNext = "#q";
      draw();
    },
    "show-archive"() {
      T.stage = T.stage === "archive" ? "all" : "archive";
      T.q = "";
      draw();
    },
    tab(b) {
      S.ui.tab = b.dataset.tab;
      T.shown = PAGE;
      try {
        history.replaceState(clone(S.ui), "");
      } catch {
        /* 파일로 직접 열면 주소 기록이 막힐 수 있다. */
      }
      persist();
      draw();
    },
    stage(b) {
      const status = b.dataset.status;
      act(
        "stage",
        { id: S.ui.id, status },
        {
          ok: `‘${status}’ 단계로 옮겼어요.`,
          done: () => go({ tab: TAB_FOR[status] }),
        },
      );
    },
    unarchive: () =>
      act(
        "archive",
        { id: S.ui.id },
        {
          ok: "보관을 풀었어요.",
          done() {
            T.stage = "all";
            go({});
          },
        },
      ),
    "jump-quote"() {
      T.editQuote = S.ui.id;
      S.ui.tab = "quote";
      persist();
      focusNext = "#ln-0";
      draw();
    },
    "jump-tasks": () => openTab("tasks", "#task-0"),
    "jump-logs": () => openTab("logs", "#f-title"),
    share: () =>
      act("share", { id: S.ui.id }, { ok: "신청서를 7일 동안 열었어요." }),
    revoke: () => act("revoke", { id: S.ui.id }, { ok: "신청서를 닫았어요." }),
    dialog(b) {
      T.dialog = b.dataset.kind;
      draw();
    },
    close: () => document.getElementById("dialog").close(),
    "line-add": () =>
      editLines(
        (l) => l.push({ name: "", amount: "" }),
        (l) => "#ln-" + (l.length - 1),
      ),
    "line-del": (b) =>
      editLines(
        (l) => l.splice(Number(b.dataset.i), 1),
        (l) => "#ln-" + Math.min(Number(b.dataset.i), l.length - 1),
      ),
    template() {
      const area = document.getElementById("f-scope");
      const next =
        (area.value.trim() ? area.value.trimEnd() + "\n" : "") + SCOPE_TEMPLATE;
      if (next.length > 2000) return toast("글자 수가 넘쳐서 넣지 못했어요.");
      area.value = next;
      area.dispatchEvent(new Event("input", { bubbles: true }));
      area.focus();
    },
    "quote-edit"() {
      T.editQuote = S.ui.id;
      focusNext = "#ln-0";
      draw();
    },
    "quote-cancel"() {
      T.editQuote = null;
      delete S.drafts["quote:" + S.ui.id];
      persist();
      focusNext = "#quote-edit";
      draw();
    },
    more() {
      T.shown += PAGE;
      draw();
    },
    "print-view"() {
      const dirty = S.drafts["quote:" + S.ui.id];
      go({ view: "print" });
      scrollTo(0, 0);
      if (dirty)
        toast(
          "마지막으로 저장한 견적이에요. 고치던 내용은 아직 들어 있지 않아요.",
        );
    },
    "print-back": () => go({ view: "detail", tab: "quote" }),
    print() {
      try {
        window.print();
      } catch {
        toast("이 브라우저에서는 인쇄 창을 열 수 없어요.");
      }
    },
    "notice-close"() {
      notice = "";
      draw();
    },
  };
  app.addEventListener("click", (e) => {
    const b = e.target.closest("[data-do]");
    if (b && !b.disabled) actions[b.dataset.do]?.(b);
  });
  app.addEventListener("keydown", (e) => {
    if (e.target.getAttribute?.("role") !== "tab") return;
    const at = TABS.findIndex(([id]) => id === S.ui.tab);
    const to = {
      ArrowRight: (at + 1) % TABS.length,
      ArrowLeft: (at + TABS.length - 1) % TABS.length,
      Home: 0,
      End: TABS.length - 1,
    }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    focusNext = "#tab-" + TABS[to][0];
    actions.tab({ dataset: { tab: TABS[to][0] } });
  });

  const wide = matchMedia("(min-width: 901px)");
  settle();
  try {
    history.replaceState(clone(S.ui), "");
  } catch {
    /* 파일로 직접 열면 주소 기록이 막힐 수 있다. */
  }
  draw();
})();
