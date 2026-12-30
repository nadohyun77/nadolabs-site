import { buildDraft, mergeSpec, uid } from "./rules.js";
import {
  compare,
  esc,
  exportText,
  markdown,
  numbers,
  refList,
  toLines,
} from "./doc.js";
import { seed } from "./sample.js";

const LIMIT = { request: 12000, spec: 20000, tests: 4000, guest: 2000 };
const FIELD = { request: "요구사항", spec: "명세서", tests: "검수표" };
const TABS = [
  ["spec", "명세서"],
  ["tests", "검수표"],
  ["history", "버전 비교"],
  ["doc", "문서 출력"],
];
const RESULTS = ["대기", "통과", "실패"];
const GUEST_FIELDS = [
  ["what", "무엇을 만들고 싶으세요?", "예: 동네 꽃집 예약을 받는 웹사이트"],
  [
    "must",
    "꼭 있어야 하는 기능은요?",
    "예: 날짜 선택, 예약 확인 문자, 관리자 화면",
  ],
  [
    "refer",
    "참고할 서비스나 자료가 있나요?",
    "예: 마음에 드는 사이트와 그 이유",
  ],
  ["when", "일정, 예산, 그 밖에 알려 줄 내용", "예: 3월 초에 열고 싶어요"],
];
const FORM_REQUEST = `꽃집 예약을 받는 홈페이지를 만들고 싶어요.
손님이 날짜와 꽃다발 종류를 고를 수 있으면 좋겠어요.
쉬는 날에는 예약을 막아야 해요.
예약이 들어오면 관리자 화면에서 바로 보고 싶어요.
결제는 가게에서 직접 받을게요. 온라인 결제는 필요 없어요.`;

const root = document.getElementById("app");
const toastBox = document.getElementById("toast");
const $ = (id) => document.getElementById(id);
const clone = (v) => structuredClone(v);
const when = (stamp, year) =>
  new Intl.DateTimeFormat("ko-KR", {
    ...(year ? { year: "numeric" } : {}),
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(stamp));

/* 숫자 뒤에 붙는 을/를 */
const eul = (n) => n + (/[2459]$/.test(String(n)) ? "를" : "을");

/* ---------- 저장과 복원: 공통 스크립트의 demo.load, demo.save만 쓴다 ---------- */

const usable = (v) =>
  v?.v === 1 &&
  Array.isArray(v.items) &&
  v.items.every(
    (x) =>
      typeof x?.id === "string" &&
      Array.isArray(x.versions) &&
      [x.base, x.draft].every((d) =>
        ["request", "spec", "tests"].every((k) => Array.isArray(d?.[k])),
      ),
  ) &&
  typeof v.ui === "object" &&
  v.ui !== null;

function restore() {
  const fresh = seed();
  let saved = fresh;
  try {
    saved = window.demo?.load ? window.demo.load(fresh) : fresh;
  } catch {
    saved = fresh;
  }
  return usable(saved) ? { ...saved, ui: { ...fresh.ui, ...saved.ui } } : fresh;
}
let warned = false;
function persist() {
  let ok = true;
  try {
    if (window.demo?.save) ok = window.demo.save(S) !== false;
  } catch {
    ok = false;
  }
  if (!ok && !warned)
    toast(
      "이 브라우저에 저장하지 못했어요. 새로고침하기 전에 문서 출력에서 파일로 받아 두세요.",
    );
  warned = !ok;
  return ok;
}

const S = restore();
const ui = S.ui;
let composing = false;
let paintLater = false;
let focusNext = "";
let error = "";
let hit = null; // 요구사항과 명세를 이어 볼 때 고른 요구
let lastBody = ""; // 서식 단추가 적용될 본문
persist();

const current = () => S.items.find((x) => x.id === ui.id);

/* ---------- 자료 다듬기 ---------- */

function norm(v) {
  const request = v.request
    .filter((r) => r.text.trim())
    .map((r) => ({
      id: r.id,
      text: r.text.trim(),
      ...(r.from ? { from: r.from } : {}),
    }));
  const alive = new Set(request.map((r) => r.id));
  const refs = (list) => list.filter((id) => alive.has(id));
  return {
    request,
    spec: v.spec
      .filter((s) => s.title.trim() || s.body.trim())
      .map((s) => ({
        id: s.id,
        level: s.level,
        title: s.title.trim() || "제목 없음",
        body: s.body.trim(),
        refs: refs(s.refs),
      })),
    tests: v.tests
      .filter((t) => t.item.trim() || t.expect.trim() || t.memo.trim())
      .map((t) => ({
        id: t.id,
        result: t.result,
        item: t.item.trim(),
        expect: t.expect.trim(),
        memo: t.memo.trim(),
        refs: refs(t.refs),
      })),
  };
}
const dirty = (x) =>
  JSON.stringify(norm(x.draft)) !== JSON.stringify(norm(x.base));
const size = (part, v) => toLines(part, v).join("\n").length;
const covered = (v) => new Set(v.spec.flatMap((s) => s.refs));
const missing = (v) => {
  const have = covered(v);
  return v.request.filter((r) => r.text.trim() && !have.has(r.id));
};
const hasSpec = (v) => v.spec.some((s) => s.title.trim() || s.body.trim());
function fresh(x) {
  if (!x.versions.length) return new Set();
  const known = new Set(x.versions[0].request.map((r) => r.id));
  return new Set(
    x.draft.request.filter((r) => r.from && !known.has(r.id)).map((r) => r.id),
  );
}
function stateOf(x) {
  const last = x.versions[0];
  if (!last)
    return x.base.request.length
      ? ["명세 작성 전", "todo"]
      : ["요구사항 대기", "wait"];
  const pass = last.tests.filter((t) => t.result === "통과").length;
  return pass === last.tests.length
    ? ["검수 완료", "done"]
    : [`검수 ${pass}/${last.tests.length}`, "work"];
}
const baseForm = () => ({
  spec: [
    [1, "목적", "- 배경: \n- 쓰는 사람: "],
    [1, "기능 명세", ""],
    [2, "기능 1", "- 입력: \n- 결과: \n- 예외: "],
    [1, "화면 흐름", "1. "],
    [1, "제외 범위", "- "],
    [1, "미정 사항", "- "],
  ].map(([level, title, body]) => ({
    id: uid(),
    level,
    title,
    body,
    refs: [],
  })),
  tests: [
    ["주요 기능이 명세대로 동작한다", "기능 명세에 적은 결과와 같다"],
    ["잘못된 값을 입력한다", "이유를 알려 주고 입력한 내용은 남는다"],
    ["휴대폰 화면에서 연다", "글자와 단추가 잘리지 않는다"],
  ].map(([item, expect]) => ({
    id: uid(),
    result: "대기",
    item,
    expect,
    memo: "",
    refs: [],
  })),
});

/* ---------- 화면 ---------- */

const icon = (d) =>
  `<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const ICON = {
  up: icon("M10 16V4M5 9l5-5 5 5"),
  down: icon("M10 4v12M5 11l5 5 5-5"),
  del: icon("M5 5l10 10M15 5L5 15"),
  link: icon(
    "M8 12l4-4M7 9l-2 2a2.8 2.8 0 004 4l2-2M13 11l2-2a2.8 2.8 0 00-4-4L9 7",
  ),
  back: icon("M12 4l-6 6 6 6"),
};
const errorBox = () =>
  error ? `<p class="error" role="alert" id="error">${esc(error)}</p>` : "";
const counter = (part, n) => {
  const over = n > LIMIT[part];
  return `<span class="count${over ? " over" : ""}" id="count-${part}">${n.toLocaleString()} / ${LIMIT[part].toLocaleString()}자${over ? ", 줄여야 저장돼요" : ""}</span>`;
};
const chips = (refs, map, live = true) =>
  refList(refs, map)
    .map((n) => {
      const id = [...map].find(([, v]) => v === n)[0];
      return live
        ? `<button type="button" class="chip" data-do="find-req" data-id="${esc(id)}" aria-label="요구 ${n} 보기">요구 ${n}</button>`
        : `<span class="chip">요구 ${n}</span>`;
    })
    .join("");

function paint() {
  if (composing && root.childElementCount) {
    paintLater = true;
    return;
  }
  paintLater = false;
  const active = document.activeElement;
  const kept = root.contains(active) ? active.id : "";
  const range =
    kept && "selectionStart" in active && active.selectionStart !== null
      ? [active.selectionStart, active.selectionEnd]
      : null;
  const sideTop = root.querySelector(".side")?.scrollTop || 0;
  const x = current();
  if (["detail", "guest"].includes(ui.view) && !x) ui.view = "list";
  root.innerHTML =
    bar() +
    `<main>${
      ui.view === "detail"
        ? detailView(x)
        : ui.view === "guest"
          ? guestView(x)
          : ui.view === "new"
            ? newView()
            : listView()
    }</main>`;
  const side = root.querySelector(".side");
  if (side) side.scrollTop = sideTop;
  fit(root);
  const target = focusNext || kept;
  const moved = !!focusNext;
  focusNext = "";
  const el = target && $(target);
  if (el && root.contains(el)) {
    el.focus({ preventScroll: !moved });
    if (range && !moved && "setSelectionRange" in el)
      el.setSelectionRange(...range);
  }
}
function paintPanel() {
  const box = $("panel");
  const x = current();
  if (!box || !x) return;
  box.innerHTML = panel(x);
  fit(box);
}
function commit() {
  persist();
  paint();
}

/* 글 길이에 맞춰 입력 칸 높이를 늘린다. */
const autoSize = CSS.supports("field-sizing", "content");
function fit(scope) {
  if (autoSize) return;
  const list =
    scope.tagName === "TEXTAREA" ? [scope] : scope.querySelectorAll("textarea");
  for (const el of list) {
    el.style.height = "auto";
    if (el.scrollHeight) el.style.height = el.scrollHeight + 2 + "px";
  }
}

function bar() {
  return `<header class="bar"><div><button type="button" class="brand" data-do="list" aria-label="기획서랍, 프로젝트 목록으로"><img src="./icon.svg" alt="" width="30" height="30">기획서랍</button>
    <span class="bar-note">요구사항을 명세서와 검수표로</span>
    ${ui.view === "list" ? "" : '<button type="button" class="bar-go" id="go-list" data-do="list">프로젝트 목록</button>'}</div></header>`;
}

function listRows() {
  const q = ui.q.trim().toLowerCase();
  const rows = S.items.filter(
    (x) =>
      x.archived === ui.archived &&
      (!q ||
        [x.name, x.client, ...x.draft.request.map((r) => r.text)]
          .join("\n")
          .toLowerCase()
          .includes(q)),
  );
  if (!rows.length)
    return `<p class="none">${q ? "검색 결과가 없어요. 다른 낱말로 찾아 보세요." : ui.archived ? "보관한 프로젝트가 없어요." : "진행 중인 프로젝트가 없어요. 새 프로젝트를 만들어 보세요."}</p>`;
  return `<ul class="files">${rows
    .map((x) => {
      const [label, kind] = stateOf(x);
      const n = fresh(x).size;
      return `<li><button type="button" id="open-${esc(x.id)}" data-do="open" data-id="${esc(x.id)}">
        <span class="file-main"><strong>${esc(x.name)}</strong><span>${esc(x.client || x.draft.request[0]?.text || "아직 받은 요구사항이 없어요")}</span></span>
        <span class="file-tags">${n ? `<span class="tag tag-new">새 요구 ${n}건</span>` : ""}${dirty(x) ? '<span class="tag">저장 전 수정</span>' : ""}<span class="tag tag-${kind}">${label}</span></span>
        <span class="file-date">${x.versions[0] ? `버전 ${x.versions[0].no}, ${when(x.versions[0].stamp)}` : "저장한 버전 없음"}</span></button></li>`;
    })
    .join("")}</ul>`;
}
function listView() {
  const n = (v) => S.items.filter((x) => x.archived === v).length;
  return `<div class="page"><header class="head"><h1 id="title" tabindex="-1">프로젝트</h1><button type="button" class="primary" id="go-new" data-do="new">새 프로젝트</button></header>
    <div class="filter"><label class="search"><span class="hidden">프로젝트 검색</span><input id="q" type="search" placeholder="이름이나 요구사항으로 찾기" value="${esc(ui.q)}"></label>
    <div class="seg" role="group" aria-label="보기"><button type="button" id="see-live" data-do="filter" data-v="" aria-pressed="${!ui.archived}">진행 중 ${n(false)}</button><button type="button" id="see-old" data-do="filter" data-v="1" aria-pressed="${ui.archived}">보관 ${n(true)}</button></div></div>
    <div id="files">${listRows()}</div></div>`;
}

function newView() {
  return `<div class="page narrow"><form class="sheet form" data-form="new" novalidate><h1 id="title" tabindex="-1">새 프로젝트</h1>${errorBox()}
    <label for="new-name">프로젝트 이름</label><input id="new-name" data-new="name" maxlength="80" autocomplete="off" value="${esc(ui.form.name)}">
    <label for="new-request">요구사항 <span class="soft">선택</span></label><textarea id="new-request" class="tall" data-new="request" rows="8" maxlength="6000" aria-describedby="new-help" placeholder="고객과 나눈 대화나 메모를 한 줄에 하나씩 넣어 보세요.">${esc(ui.form.request)}</textarea>
    <p class="help" id="new-help">줄마다 번호가 붙어요. 실제 고객 이름이나 연락처는 넣지 마세요.</p>
    <div class="actions"><button class="primary" id="create">프로젝트 만들기</button><button type="button" id="fill" data-do="fill">예시 넣기</button></div></form></div>`;
}

function guestLines() {
  const pre = { what: "", must: "", refer: "참고: ", when: "" };
  return GUEST_FIELDS.flatMap(([k]) =>
    ui.guest[k]
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => pre[k] + l),
  );
}
const guestCount = () => {
  const n = guestLines().join("\n").length;
  return `${n.toLocaleString()} / ${LIMIT.guest.toLocaleString()}자${n > LIMIT.guest ? ", 줄여야 담을 수 있어요" : ""}`;
};
function guestView(x) {
  const head = `<p class="trial">고객이 받아 볼 화면을 미리 써 보는 자리예요. 실제 링크를 만들거나 보내지 않아요.</p>`;
  if (ui.sent)
    return `<div class="page narrow">${head}<div class="sheet form"><p class="to">${esc(x.name)}</p><h1 id="title" tabindex="-1">요구 ${ui.sent.length}건을 적었어요</h1><p>담당자 화면의 요구사항에 "새로 받음"으로 들어갔어요.</p>
      <ul class="sent">${ui.sent.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
      <div class="actions"><button type="button" class="primary" id="to-owner" data-do="open" data-id="${esc(x.id)}">담당자 화면에서 보기</button><button type="button" id="more" data-do="guest">더 적기</button></div></div></div>`;
  return `<div class="page narrow">${head}<form class="sheet form" data-form="guest" novalidate><p class="to">${esc(x.name)}</p><h1 id="title" tabindex="-1">원하는 내용을 알려 주세요</h1>
    <p>아는 만큼만 적어도 괜찮아요. 한 칸만 채워도 돼요.</p>${errorBox()}
    ${GUEST_FIELDS.map(([k, label, hint], i) => `<label for="g-${k}">${label}</label><textarea id="g-${k}" class="tall" data-guest="${k}" rows="${i < 2 ? 3 : 2}" placeholder="${hint}">${esc(ui.guest[k])}</textarea>`).join("")}
    <p class="count" id="count-guest">${guestCount()}</p>
    <div class="actions"><button class="primary" id="send">요구사항에 담기</button><button type="button" id="guest-back" data-do="open" data-id="${esc(x.id)}">돌아가기</button></div></form></div>`;
}

function detailView(x) {
  const [label, kind] = stateOf(x);
  return `<div class="desk${x.archived ? " locked" : ""}"><header class="head"><div><h1 id="title" tabindex="-1">${esc(x.name)}</h1><p class="who"><span class="tag tag-${kind}" id="state-tag">${label}</span>${x.archived ? '<span class="tag">보관됨</span>' : ""}${x.client ? `<span>${esc(x.client)} (가상 고객)</span>` : ""}</p></div>
    <div class="actions">${x.archived ? "" : '<button type="button" class="quiet" id="go-guest" data-do="guest">고객 화면 써 보기</button>'}<button type="button" class="quiet" id="archive" data-do="archive">${x.archived ? "보관 해제" : "보관"}</button></div></header>
    ${x.archived ? '<p class="notice">보관한 프로젝트라 고칠 수 없어요. 다시 작업하려면 보관을 해제하세요.</p>' : ""}
    <div class="cols"><section class="side" aria-labelledby="req-title">${sideView(x)}</section>
    <section class="main" aria-label="문서"><div class="tabs" role="tablist" aria-label="문서 작업">${TABS.map(([k, t]) => `<button type="button" role="tab" id="tab-${k}" data-do="tab" data-v="${k}" aria-selected="${ui.tab === k}" aria-controls="panel" tabindex="${ui.tab === k ? 0 : -1}">${t}</button>`).join("")}</div>
      <div class="sheet" role="tabpanel" id="panel" aria-labelledby="tab-${ui.tab}">${panel(x)}</div>
      ${
        x.archived
          ? ""
          : `<div class="save">${errorBox()}<span id="save-state">${saveState(x)}</span><button type="button" class="quiet" id="undo" data-do="undo"${dirty(x) ? "" : " disabled"}>수정 취소</button><button type="button" class="primary" id="save" data-do="save"${dirty(x) ? "" : " disabled"}>새 버전 저장</button></div>`
      }</section></div></div>`;
}
function saveState(x) {
  const last = x.versions[0];
  if (dirty(x)) return "저장하지 않은 수정이 있어요";
  return last
    ? `버전 ${last.no} 저장됨, ${when(last.stamp)}`
    : "아직 저장한 버전이 없어요";
}
function coverText(x) {
  const all = x.draft.request.filter((r) => r.text.trim()).length;
  if (!all) return "아직 요구사항이 없어요. 한 줄에 하나씩 적어 보세요.";
  if (!hasSpec(x.draft))
    return `요구 ${all}건을 받았고, 명세서는 아직 비어 있어요.`;
  const left = missing(x.draft).length;
  return left
    ? `요구 ${all}건 가운데 <button type="button" id="gaps" data-do="gaps">${left}건이 아직 명세서에 없어요</button>`
    : `요구 ${all}건이 모두 명세서에 들어 있어요.`;
}

function sideView(x) {
  const lock = x.archived;
  const news = fresh(x);
  const have = covered(x.draft);
  const judged = hasSpec(x.draft);
  return `<div class="side-head"><h2 id="req-title">요구사항</h2>${counter("request", size("request", x.draft))}</div>
    <p id="cover">${coverText(x)}</p>
    ${
      lock
        ? ""
        : `<button type="button" class="primary make" id="make" data-do="review">${ui.review ? "초안 닫기" : "초안 만들기"}</button>
    <button type="button" class="to-doc" id="to-doc" data-do="to-doc">문서로 내려가기</button>
    <p class="help rule-note">${ui.review ? "요구를 고치면 초안도 바로 바뀌어요." : "실제 AI가 아니에요. 정해 둔 낱말 규칙으로 문장을 나누고, 이 브라우저 안에서만 처리해요."}</p>`
    }
    <ol class="reqs" id="reqs">${x.draft.request
      .map((r, i) => {
        const isNew = news.has(r.id);
        const gap = judged && r.text.trim() && !have.has(r.id);
        return `<li data-id="${esc(r.id)}" class="${isNew ? "new " : ""}${gap ? "gap " : ""}${hit === r.id ? "hit" : ""}">
        <button type="button" class="no" id="no-${esc(r.id)}" data-do="find-spec" data-id="${esc(r.id)}" aria-label="요구 ${i + 1}, 명세에서 찾기">${i + 1}</button>
        <div><textarea id="q-${esc(r.id)}" data-req="${esc(r.id)}" rows="1" aria-label="요구 ${i + 1}" placeholder="요구를 한 문장으로 적으세요"${lock ? " readonly" : ""}>${esc(r.text)}</textarea><p class="flag">${flagText(isNew, gap)}</p></div>
        ${lock ? "" : `<button type="button" class="icon" data-do="req-del" data-id="${esc(r.id)}" aria-label="요구 ${i + 1} 삭제">${ICON.del}</button>`}</li>`;
      })
      .join("")}</ol>
    ${lock ? "" : '<button type="button" class="quiet add" id="req-add" data-do="req-add">요구 추가</button>'}`;
}
const flagText = (isNew, gap) =>
  [
    isNew ? "<b>새로 받음</b>" : "",
    gap ? "<span>명세서에 없음</span>" : "",
  ].join("");

function panel(x) {
  if (ui.review && !x.archived) return reviewPanel(x);
  return {
    spec: specPanel,
    tests: testsPanel,
    history: historyPanel,
    doc: docPanel,
  }[ui.tab](x);
}

/* 초안 확인: 저장하지 않고 요구사항에서 그때그때 다시 만든다. */
function reviewPanel(x) {
  const all = x.draft.request.filter((r) => r.text.trim());
  if (!all.length)
    return `<h2 id="review-title" tabindex="-1">초안을 만들 요구사항이 없어요</h2><p class="none">왼쪽에 요구를 한 줄 이상 적으면 여기에 초안이 나타나요.</p>`;
  const made = buildDraft(all);
  const map = numbers(x.draft.request);
  const exists = hasSpec(x.draft);
  const left = exists ? missing(x.draft) : [];
  const leftIds = new Set(left.map((r) => r.id));
  return `<div class="review-head"><h2 id="review-title" tabindex="-1">규칙으로 만든 초안</h2>
      <p>기능 ${made.count.features}개, 검수 항목 ${made.count.tests}개, 고객에게 확인할 것 ${made.count.open}개를 찾았어요. AI가 쓴 글이 아니라 요구사항의 낱말에 맞춰 준비된 문장을 고른 결과예요.</p>
      <div class="actions">${
        exists
          ? `${left.length ? `<button type="button" class="primary" id="use-part" data-do="use-part">빠진 요구 ${left.length}건만 더하기</button>` : ""}<button type="button" id="use-all" data-do="use-all"${left.length ? "" : ' class="primary"'}>초안으로 모두 바꾸기</button>`
          : `<button type="button" class="primary" id="use-all" data-do="use-all">명세서와 검수표에 넣기</button>`
      }<button type="button" class="quiet" id="review-close" data-do="review">닫기</button></div>
      ${exists ? `<p class="help">${left.length ? "노란 줄은 지금 명세서에 없는 요구에서 나온 부분이에요." : "모든 요구가 이미 명세서에 있어요."}</p>` : ""}</div>
    <div class="doc review">${made.spec
      .map((s) => {
        const mark = s.refs.some((r) => leftIds.has(r));
        return `<section data-refs="${esc(s.refs.join(" "))}" class="${mark ? "add " : ""}${s.refs.includes(hit) ? "hit" : ""}"><h${s.level + 2}>${esc(s.title)} ${chips(s.refs, map)}</h${s.level + 2}>${markdown(s.body)}</section>`;
      })
      .join("")}
    <section><h3>검수표</h3><ol class="plain-tests">${made.tests
      .map(
        (t) =>
          `<li data-refs="${esc(t.refs.join(" "))}" class="${t.refs.some((r) => leftIds.has(r)) ? "add " : ""}${t.refs.includes(hit) ? "hit" : ""}"><strong>${esc(t.item)}</strong> ${chips(t.refs, map)}<span>${esc(t.expect)}</span></li>`,
      )
      .join("")}</ol></section></div>`;
}

function specPanel(x) {
  const lock = x.archived;
  const { spec, request } = x.draft;
  if (!spec.length)
    return `<h2>명세서</h2><div class="none"><p>아직 비어 있어요. 요구사항으로 초안을 만들거나 빈 양식으로 시작하세요.</p>${lock ? "" : '<div class="actions"><button type="button" class="primary" id="empty-make" data-do="review">초안 만들기</button><button type="button" id="form" data-do="form">빈 양식으로 시작</button></div>'}</div>`;
  const map = numbers(request);
  const view = ui.preview || lock;
  return `<div class="tools"><h2 class="hidden">명세서</h2>${
    lock
      ? ""
      : `<div class="seg" role="group" aria-label="명세서 보기"><button type="button" id="mode-edit" data-do="mode" data-v="" aria-pressed="${!view}">편집</button><button type="button" id="mode-view" data-do="mode" data-v="1" aria-pressed="${view}">미리보기</button></div>`
  }${
    view
      ? ""
      : `<div class="format" role="group" aria-label="서식"><button type="button" id="f-list" data-do="format" data-v="list">목록</button><button type="button" id="f-num" data-do="format" data-v="num">번호</button><button type="button" id="f-bold" data-do="format" data-v="bold">굵게</button></div>`
  }${counter("spec", size("spec", x.draft))}</div>
    ${
      view
        ? `<div class="doc">${specDoc(x.draft, map, true)}</div>`
        : `<div class="secs">${spec.map((s, i) => section(s, i, spec, map)).join("")}</div>
      <div class="actions"><button type="button" class="quiet" id="sec-add1" data-do="sec-add" data-v="1">큰 제목 추가</button><button type="button" class="quiet" id="sec-add2" data-do="sec-add" data-v="2">작은 제목 추가</button></div>`
    }`;
}
const specDoc = (v, map, live) =>
  v.spec
    .map(
      (s) =>
        `<section data-refs="${esc(s.refs.join(" "))}" class="${live && s.refs.includes(hit) ? "hit" : ""}"><h${s.level + 2}>${esc(s.title)} ${chips(s.refs, map, live)}</h${s.level + 2}>${markdown(s.body)}</section>`,
    )
    .join("");
function section(s, i, spec, map) {
  const name = esc(s.title || "제목 없는 항목");
  const id = esc(s.id);
  return `<section class="sec sec-${s.level}${s.refs.includes(hit) ? " hit" : ""}" data-refs="${esc(s.refs.join(" "))}" data-sec="${id}">
    <div class="sec-text"><input id="st-${id}" class="sec-title" data-sec-title="${id}" value="${esc(s.title)}" aria-label="${s.level === 1 ? "큰 제목" : "작은 제목"}" placeholder="제목" autocomplete="off">
    <textarea id="sb-${id}" class="sec-body" data-sec-body="${id}" rows="1" aria-label="${name} 내용" placeholder="${s.level === 1 && spec[i + 1]?.level === 2 ? "소개 글이 필요하면 적으세요" : "내용을 적으세요"}">${esc(s.body)}</textarea></div>
    <div class="sec-side"><div class="sec-refs">${chips(s.refs, map)}<button type="button" class="link" id="sl-${id}" data-do="link" data-kind="spec" data-id="${id}" aria-label="${name}에 요구 연결">${ICON.link}<span>연결</span></button></div>
    <div class="sec-move"><button type="button" class="icon" id="su-${id}" data-do="sec-move" data-v="-1" data-id="${id}" aria-label="${name} 위로"${canMove(spec, i, -1) ? "" : " disabled"}>${ICON.up}</button><button type="button" class="icon" id="sd-${id}" data-do="sec-move" data-v="1" data-id="${id}" aria-label="${name} 아래로"${canMove(spec, i, 1) ? "" : " disabled"}>${ICON.down}</button><button type="button" class="icon" data-do="sec-del" data-id="${id}" aria-label="${name} 삭제">${ICON.del}</button></div></div></section>`;
}
const blockEnd = (spec, i) => {
  if (spec[i].level > 1) return i + 1;
  let e = i + 1;
  while (e < spec.length && spec[e].level > 1) e++;
  return e;
};
function canMove(spec, i, dir) {
  if (spec[i].level > 1) return spec[i + dir]?.level > 1;
  return dir < 0
    ? spec.slice(0, i).some((s) => s.level === 1)
    : blockEnd(spec, i) < spec.length;
}
function moveSection(spec, i, dir) {
  if (!canMove(spec, i, dir)) return;
  if (dir > 0) return moveSection(spec, blockEnd(spec, i), -1);
  let to = i - 1;
  if (spec[i].level === 1) while (spec[to].level > 1) to--;
  spec.splice(to, 0, ...spec.splice(i, blockEnd(spec, i) - i));
}

function tally(tests) {
  const n = (r) => tests.filter((t) => t.result === r).length;
  return tests.length
    ? `통과 ${n("통과")}, 실패 ${n("실패")}, 대기 ${n("대기")}`
    : "항목이 아직 없어요.";
}
function testsPanel(x) {
  const lock = x.archived;
  const { tests, request } = x.draft;
  const map = numbers(request);
  return `<div class="tools"><h2>검수표</h2><p id="tally">${tally(tests)}</p>${counter("tests", size("tests", x.draft))}</div>
    ${
      tests.length
        ? `<ol class="tests">${tests
            .map((t, i) => {
              const id = esc(t.id);
              return `<li data-test="${id}" data-result="${t.result}" data-refs="${esc(t.refs.join(" "))}" class="${t.refs.includes(hit) ? "hit" : ""}"><span class="test-no" aria-hidden="true">${i + 1}</span>
          <div class="test-text"><textarea id="ti-${id}" class="test-item" data-cell="item" rows="1" aria-label="${i + 1}번 확인할 항목" placeholder="무엇을 해 보나요?"${lock ? " readonly" : ""}>${esc(t.item)}</textarea>
          <textarea id="te-${id}" data-cell="expect" rows="1" aria-label="${i + 1}번 기대 결과" placeholder="어떻게 되면 통과인가요?"${lock ? " readonly" : ""}>${esc(t.expect)}</textarea>
          <textarea id="tm-${id}" class="test-memo" data-cell="memo" rows="1" aria-label="${i + 1}번 메모" placeholder="메모"${lock ? " readonly" : ""}>${esc(t.memo)}</textarea></div>
          <div class="test-side"><fieldset class="result"${lock ? " disabled" : ""}><legend class="hidden">${i + 1}번 결과</legend>${RESULTS.map((r) => `<label><input type="radio" name="r-${id}" id="r-${id}-${r}" data-cell="result" value="${r}"${r === t.result ? " checked" : ""}><span>${r}</span></label>`).join("")}</fieldset>
          <div class="sec-refs">${chips(t.refs, map)}${lock ? "" : `<button type="button" class="link" id="tl-${id}" data-do="link" data-kind="tests" data-id="${id}" aria-label="${i + 1}번 항목에 요구 연결">${ICON.link}<span>연결</span></button><button type="button" class="icon" data-do="test-del" data-id="${id}" aria-label="${i + 1}번 항목 삭제">${ICON.del}</button>`}</div></div></li>`;
            })
            .join("")}</ol>`
        : '<p class="none">납품할 때 고객과 함께 확인할 항목을 적어 두세요.</p>'
    }
    ${lock ? "" : `<div class="actions"><button type="button" id="test-add" data-do="test-add">항목 추가</button>${tests.length ? "" : '<button type="button" id="test-form" data-do="test-form">기본 항목 넣기</button>'}</div>`}`;
}

/* 버전 비교 */
function pair(x) {
  const ids = x.versions.map((v) => v.id);
  const ok = (id) => id === "now" || ids.includes(id);
  if (ui.cmp && ok(ui.cmp.a) && ok(ui.cmp.b)) return ui.cmp;
  if (ids.length > 1) return { a: ids[1], b: ids[0] };
  return { a: ids[0], b: "now" };
}
const versionOf = (x, id) =>
  id === "now" ? norm(x.draft) : x.versions.find((v) => v.id === id);
const nameOf = (x, id) => {
  if (id === "now") return "지금 편집 중인 내용";
  const v = versionOf(x, id);
  return `버전 ${v.no}, ${when(v.stamp)}`;
};
function historyPanel(x) {
  if (!x.versions.length)
    return '<h2>버전 비교</h2><p class="none">저장할 때마다 요구사항, 명세서, 검수표가 한 버전으로 남아요. 두 번 이상 저장하면 무엇이 바뀌었는지 볼 수 있어요.</p>';
  const { a, b } = pair(x);
  const from = versionOf(x, a);
  const to = versionOf(x, b);
  const options = (now) =>
    ["now", ...x.versions.map((v) => v.id)]
      .map(
        (id) =>
          `<option value="${esc(id)}"${id === now ? " selected" : ""}>${esc(nameOf(x, id))}</option>`,
      )
      .join("");
  const parts = ["request", "spec", "tests"].map((k) => [
    k,
    compare(toLines(k, from), toLines(k, to)),
  ]);
  const n = (rows, m) => rows.filter((r) => r.mark === m).length;
  return `<div class="tools"><h2>버전 비교</h2></div>
    <div class="cmp"><label for="cmp-a">이전</label><select id="cmp-a" data-cmp="a">${options(a)}</select><label for="cmp-b">이후</label><select id="cmp-b" data-cmp="b">${options(b)}</select></div>
    <div id="diff">${
      parts.every(([, rows]) => !rows.length)
        ? '<p class="none">두 버전의 내용이 같아요.</p>'
        : parts
            .map(([k, rows]) =>
              rows.length
                ? `<h3>${FIELD[k]} <span class="soft">추가 ${n(rows, "+")}줄, 삭제 ${n(rows, "-")}줄</span></h3><div class="diff" tabindex="0" role="group" aria-label="${FIELD[k]} 바뀐 점">${rows.map(diffRow).join("")}</div>`
                : `<h3>${FIELD[k]} <span class="soft">그대로예요</span></h3>`,
            )
            .join("")
    }</div>
    <h3 class="saved-title">저장한 버전</h3><ol class="versions">${x.versions
      .map((v, i) => {
        const id = esc(v.id);
        return `<li><div><strong>버전 ${v.no}</strong> <span class="soft">${when(v.stamp)}</span>
        <label class="hidden" for="vn-${id}">버전 ${v.no} 메모</label><input id="vn-${id}" data-note="${id}" maxlength="80" value="${esc(v.note)}" placeholder="무엇을 바꿨는지 적어 두세요"${x.archived ? " readonly" : ""}></div>
        <div class="actions"><button type="button" class="quiet" id="see-${id}" data-do="see" data-id="${id}">문서 보기</button>${x.archived ? "" : `<button type="button" class="quiet" id="load-${id}" data-do="load" data-id="${id}"${i || dirty(x) ? "" : " disabled"}>불러오기</button>`}</div></li>`;
      })
      .join("")}</ol>`;
}
function diffRow(r) {
  if (r.mark === "…") return '<p class="skip">같은 내용 줄임</p>';
  const kind = { "+": "plus", "-": "minus", " ": "" }[r.mark];
  const tag = { "+": "ins", "-": "del", " ": "span" }[r.mark];
  const partly = r.parts.some(([c]) => !c);
  return `<p class="${kind}"><span class="mark" role="img" aria-label="${{ "+": "추가", "-": "삭제", " ": "그대로" }[r.mark]}">${{ "+": "+", "-": "−", " ": "" }[r.mark]}</span><${tag}>${r.parts.map(([c, t]) => (c && partly ? `<mark>${esc(t)}</mark>` : esc(t))).join("")}</${tag}></p>`;
}

/* 문서 출력 */
const picked = (x) =>
  x.versions.find((v) => v.id === ui.version) || x.versions[0];
function docPanel(x) {
  const v = picked(x);
  if (!v)
    return '<h2>문서 출력</h2><p class="none">명세서와 검수표를 새 버전으로 저장하면 여기서 인쇄하거나 파일로 받을 수 있어요.</p>';
  const map = numbers(v.request);
  return `<div class="out"><h2 class="hidden">문서 출력</h2><label for="version">버전</label><select id="version">${x.versions.map((e) => `<option value="${esc(e.id)}"${e.id === v.id ? " selected" : ""}>${esc(nameOf(x, e.id))}</option>`).join("")}</select>
    <label class="check"><input type="checkbox" id="with-request" data-with="withRequest"${ui.withRequest ? " checked" : ""}> 요구사항 원문</label><label class="check"><input type="checkbox" id="with-tests" data-with="withTests"${ui.withTests ? " checked" : ""}> 검수표</label>
    <div class="actions"><button type="button" class="primary" id="print" data-do="print">인쇄 또는 PDF 저장</button><button type="button" id="file" data-do="file">파일 받기(.md)</button><button type="button" id="copy" data-do="copy">글 복사</button></div>
    ${dirty(x) ? '<p class="notice">저장하지 않은 수정은 이 문서에 없어요. 새 버전으로 저장하면 들어가요.</p>' : ""}${v.no === x.versions[0].no ? "" : '<p class="notice">최신 버전이 아니에요.</p>'}</div>
    <article class="doc print" aria-label="출력할 문서"><header><p class="doc-kind">명세서</p><h2>${esc(x.name)}</h2><p>버전 ${v.no}, ${when(v.stamp, true)}${x.client ? ` / 의뢰 ${esc(x.client)}` : ""}</p></header>
    ${ui.withRequest ? `<section><h3>요구사항 원문</h3><ol>${v.request.map((r) => `<li>${esc(r.text)}</li>`).join("")}</ol></section>` : ""}
    ${specDoc(v, map, false)}
    ${
      ui.withTests
        ? `<section><h3>검수표</h3><div class="scroll" tabindex="0" role="group" aria-label="검수표"><table><thead><tr><th scope="col">번호</th><th scope="col">확인할 항목</th><th scope="col">기대 결과</th><th scope="col">결과</th><th scope="col">요구</th></tr></thead><tbody>${v.tests
            .map(
              (t, i) =>
                `<tr><td>${i + 1}</td><td>${esc(t.item)}${t.memo ? `<br><span class="soft">메모: ${esc(t.memo)}</span>` : ""}</td><td>${esc(t.expect)}</td><td class="res-${t.result}">${t.result}</td><td>${refList(t.refs, map).join(", ")}</td></tr>`,
            )
            .join("")}</tbody></table></div></section>`
        : ""
    }
    <dl class="sign"><div><dt>의뢰인 확인</dt><dd>날짜와 서명</dd></div><div><dt>작업자 확인</dt><dd>날짜와 서명</dd></div></dl></article>`;
}

/* ---------- 알림과 확인 창 ---------- */

let toastTimer;
let undoFn = null;
function toast(text, undo) {
  clearTimeout(toastTimer);
  undoFn = undo || null;
  toastBox.innerHTML = `<div><span>${esc(text)}</span>${undo ? '<button type="button">되돌리기</button>' : ""}</div>`;
  toastTimer = setTimeout(
    () => ((toastBox.innerHTML = ""), (undoFn = null)),
    undo ? 9000 : 5000,
  );
}
toastBox.addEventListener("click", (e) => {
  if (!e.target.closest("button") || !undoFn) return;
  const run = undoFn;
  undoFn = null;
  toastBox.innerHTML = "";
  run();
});
/* 지우거나 바꾸기 전 내용을 잡아 두었다가 알림에서 되돌린다. */
function undoable(x, text, change) {
  const before = clone(x.draft);
  change();
  commit();
  toast(text, () => {
    x.draft = before;
    commit();
  });
}

function modal(html) {
  return new Promise((done) => {
    const back = document.activeElement?.id;
    const box = document.createElement("dialog");
    box.setAttribute("aria-labelledby", "dialog-title");
    box.innerHTML = `<form method="dialog">${html}</form>`;
    box.addEventListener("close", () => {
      const checked = [...box.querySelectorAll("input:checked")].map(
        (el) => el.value,
      );
      const answer = box.returnValue;
      box.remove();
      if (back) $(back)?.focus({ preventScroll: true });
      done(answer ? { answer, checked } : null);
    });
    document.body.append(box);
    box.showModal();
  });
}
const ask = (title, body, yes) =>
  modal(
    `<h2 id="dialog-title">${esc(title)}</h2><p>${esc(body)}</p><div class="actions"><button class="primary" value="yes">${esc(yes)}</button><button value="">취소</button></div>`,
  );

/* ---------- 동작 ---------- */

function fail(message, focus) {
  error = message;
  focusNext = focus || "";
  paint();
  if (!focus) $("error")?.scrollIntoView({ block: "center" });
}
function go(view, id = ui.id) {
  Object.assign(ui, { view, id });
  error = "";
  hit = null;
  commit();
  $("title")?.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
const calm = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
function show(el) {
  const r = el.getBoundingClientRect();
  if (r.top < 0 || r.bottom > innerHeight - 90)
    el.scrollIntoView({ block: "center", behavior: calm() });
}
function markHit() {
  for (const el of root.querySelectorAll("#reqs li"))
    el.classList.toggle("hit", el.dataset.id === hit);
  for (const el of root.querySelectorAll("[data-refs]"))
    el.classList.toggle(
      "hit",
      !!hit && el.dataset.refs.split(" ").includes(hit),
    );
}

function save(x) {
  const v = norm(x.draft);
  for (const k of ["request", "spec", "tests"]) {
    const n = size(k, v);
    if (v[k].length && n <= LIMIT[k]) continue;
    ui.review = false;
    if (k !== "request") ui.tab = k;
    const name = FIELD[k] + (k === "request" ? "이" : "가");
    fail(
      v[k].length
        ? `${name} ${LIMIT[k].toLocaleString()}자를 넘었어요. 줄인 뒤 저장하세요.`
        : `${name} 비어 있어요. 요구사항, 명세서, 검수표를 모두 채워야 저장할 수 있어요.`,
      {
        request: "req-add",
        spec: v.spec[0] ? "st-" + v.spec[0].id : "empty-make",
        tests: "test-add",
      }[k],
    );
    return;
  }
  const no = (x.versions[0]?.no || 0) + 1;
  const old = { base: x.base, draft: x.draft };
  x.versions.unshift({
    id: uid(),
    no,
    stamp: Date.now(),
    note: "",
    ...clone(v),
  });
  x.base = clone(v);
  x.draft = clone(v);
  error = "";
  ui.version = null;
  ui.cmp = null;
  if (!persist()) {
    x.versions.shift();
    Object.assign(x, old);
    persist();
    return fail(
      "이 브라우저의 저장 공간이 부족해 버전을 저장하지 못했어요. 내용을 줄이거나 필요 없는 탭을 닫고 다시 저장하세요.",
    );
  }
  paint();
  toast(`버전 ${eul(no)} 저장했어요.`);
}

const actions = {
  list: () => go("list"),
  new: () => go("new"),
  open(el) {
    const id = el.dataset.id;
    if (id !== ui.id)
      Object.assign(ui, {
        tab: "spec",
        version: null,
        cmp: null,
        preview: false,
      });
    ui.review = false;
    ui.sent = null;
    go("detail", id);
  },
  fill() {
    ui.form = { name: "예시 꽃집 예약 홈페이지", request: FORM_REQUEST };
    focusNext = "create";
    commit();
  },
  filter(el) {
    ui.archived = !!el.dataset.v;
    commit();
  },
  guest() {
    ui.sent = null;
    go("guest");
  },
  async archive(el, x) {
    if (!x.archived) {
      const extra = dirty(x) ? " 저장하지 않은 수정은 버려져요." : "";
      if (
        !(await ask(
          "프로젝트를 보관할까요?",
          "보관을 해제할 때까지 고칠 수 없어요." + extra,
          "보관하기",
        ))
      )
        return;
      x.draft = clone(x.base);
    }
    x.archived = !x.archived;
    ui.review = false;
    error = "";
    focusNext = "archive";
    commit();
    toast(
      x.archived
        ? "보관했어요. 목록의 보관에서 다시 볼 수 있어요."
        : "보관을 해제했어요.",
    );
  },
  tab(el) {
    ui.tab = el.dataset.v;
    ui.review = false;
    error = "";
    focusNext = "tab-" + ui.tab;
    commit();
    const main = root.querySelector(".main");
    if (main.getBoundingClientRect().top < 0) main.scrollIntoView();
  },
  "to-doc"() {
    root.querySelector(".main").scrollIntoView({ behavior: calm() });
    $("tab-" + ui.tab).focus({ preventScroll: true });
  },
  mode(el) {
    ui.preview = !!el.dataset.v;
    commit();
  },

  /* 요구사항 */
  "req-add"(el, x) {
    const r = { id: uid(), text: "" };
    x.draft.request.push(r);
    focusNext = "q-" + r.id;
    commit();
  },
  "req-del"(el, x) {
    const list = x.draft.request;
    const at = list.findIndex((r) => r.id === el.dataset.id);
    undoable(x, `요구 ${eul(at + 1)} 지웠어요.`, () => {
      list.splice(at, 1);
      const near = list[Math.min(at, list.length - 1)];
      focusNext = near ? "q-" + near.id : "req-add";
    });
  },
  gaps(el, x) {
    actions["find-req"]({ dataset: { id: missing(x.draft)[0].id } });
  },
  "find-spec"(el) {
    hit = hit === el.dataset.id ? null : el.dataset.id;
    if (hit && !ui.review && !["spec", "tests"].includes(ui.tab)) {
      ui.tab = "spec";
      commit();
    }
    markHit();
    if (!hit) return;
    const first = root.querySelector("#panel .hit");
    if (first) show(first);
    else
      toast(
        `이 요구와 이어진 ${ui.tab === "tests" ? "검수 항목이" : "명세가"} 없어요.`,
      );
  },
  "find-req"(el) {
    hit = el.dataset.id;
    markHit();
    const row = root.querySelector("#reqs .hit");
    if (!row) return;
    show(row);
    $("no-" + hit)?.focus({ preventScroll: true });
  },

  /* 초안 */
  review(el, x) {
    ui.review = !ui.review;
    error = "";
    if (ui.review) ui.tab = "spec";
    commit();
    if (!ui.review) return;
    $("review-title")?.focus({ preventScroll: true });
    const box = root.querySelector(".main");
    if (box.getBoundingClientRect().top > innerHeight * 0.6)
      box.scrollIntoView({ behavior: calm() });
  },
  "use-part"(el, x) {
    const v = x.draft;
    const left = missing(v);
    const part = buildDraft(left, v.request);
    undoable(
      x,
      `요구 ${left.length}건을 명세서와 검수표에 더했어요. 확인한 뒤 저장하세요.`,
      () => {
        v.spec = mergeSpec(v.spec, part.spec);
        const have = new Set(v.tests.map((t) => t.item.trim()));
        v.tests = [...v.tests, ...part.tests.filter((t) => !have.has(t.item))];
        ui.review = false;
        focusNext = "tab-spec";
      },
    );
  },
  async "use-all"(el, x) {
    if (
      (hasSpec(x.draft) || x.draft.tests.length) &&
      !(await ask(
        "지금 쓴 내용을 초안으로 바꿀까요?",
        "명세서와 검수표가 모두 바뀌고 검수 결과도 대기로 돌아가요. 저장한 버전은 그대로 남아요.",
        "초안으로 바꾸기",
      ))
    )
      return;
    const made = buildDraft(x.draft.request);
    undoable(
      x,
      "초안을 명세서와 검수표에 넣었어요. 확인한 뒤 저장하세요.",
      () => {
        x.draft.spec = made.spec;
        x.draft.tests = made.tests;
        ui.review = false;
        ui.preview = false;
        focusNext = "tab-spec";
      },
    );
  },
  form(el, x) {
    const made = baseForm();
    x.draft.spec = made.spec;
    if (!x.draft.tests.length) x.draft.tests = made.tests;
    focusNext = "sb-" + made.spec[0].id;
    commit();
  },

  /* 명세서 */
  format(el, x) {
    const box = $(lastBody);
    if (!box) return toast("서식을 넣을 본문을 먼저 누르세요.");
    const { selectionStart: a, selectionEnd: b, value } = box;
    if (el.dataset.v === "bold") {
      const text = value.slice(a, b);
      typeIn(box, a, b, `**${text || "굵은 글"}**`);
      box.setSelectionRange(a + 2, a + 2 + (text || "굵은 글").length);
      return;
    }
    const from = value.lastIndexOf("\n", a - 1) + 1;
    const end = value.indexOf("\n", b);
    const to = end < 0 ? value.length : end;
    const lines = value.slice(from, to).split("\n");
    const marker = el.dataset.v === "list" ? /^- / : /^\d+\. /;
    const off = lines.every((l) => marker.test(l));
    const text = lines
      .map((l, i) => {
        const bare = l.replace(/^\s*([-*•]|\d+[.)])\s+/, "");
        return off
          ? bare
          : (el.dataset.v === "list" ? "- " : `${i + 1}. `) + bare;
      })
      .join("\n");
    typeIn(box, from, to, text);
  },
  "sec-add"(el, x) {
    const spec = x.draft.spec;
    const s = {
      id: uid(),
      level: Number(el.dataset.v),
      title: "",
      body: "",
      refs: [],
    };
    const near = spec.findIndex((v) => lastBody.endsWith("-" + v.id));
    if (near < 0) spec.push(s);
    else {
      let at = near + 1;
      if (s.level === 1) while (spec[at]?.level > 1) at++;
      spec.splice(at, 0, s);
    }
    focusNext = "st-" + s.id;
    commit();
  },
  "sec-move"(el, x) {
    const spec = x.draft.spec;
    const id = el.dataset.id;
    moveSection(
      spec,
      spec.findIndex((s) => s.id === id),
      Number(el.dataset.v),
    );
    commit();
    const kept = $(el.id);
    if (kept?.disabled) $((el.dataset.v === "1" ? "su-" : "sd-") + id)?.focus();
    else kept?.focus();
  },
  "sec-del"(el, x) {
    const spec = x.draft.spec;
    const at = spec.findIndex((s) => s.id === el.dataset.id);
    undoable(
      x,
      `"${spec[at].title || "제목 없는 항목"}" 항목을 지웠어요.`,
      () => {
        spec.splice(at, 1);
        const near = spec[Math.min(at, spec.length - 1)];
        focusNext = near ? "st-" + near.id : "empty-make";
      },
    );
  },
  async link(el, x) {
    const item = x.draft[el.dataset.kind].find((v) => v.id === el.dataset.id);
    const list = x.draft.request.filter((r) => r.text.trim());
    if (!list.length) return toast("연결할 요구사항이 없어요.");
    const map = numbers(x.draft.request);
    const got = await modal(
      `<h2 id="dialog-title">어떤 요구에서 나왔나요?</h2><div class="picks">${list.map((r) => `<label><input type="checkbox" value="${esc(r.id)}"${item.refs.includes(r.id) ? " checked" : ""}><b>${map.get(r.id)}</b><span>${esc(r.text)}</span></label>`).join("")}</div><div class="actions"><button class="primary" value="yes">연결하기</button><button value="">취소</button></div>`,
    );
    if (!got) return;
    item.refs = got.checked;
    commit();
  },

  /* 검수표 */
  "test-add"(el, x) {
    const t = {
      id: uid(),
      result: "대기",
      item: "",
      expect: "",
      memo: "",
      refs: [],
    };
    x.draft.tests.push(t);
    focusNext = "ti-" + t.id;
    commit();
  },
  "test-form"(el, x) {
    x.draft.tests = baseForm().tests;
    focusNext = "ti-" + x.draft.tests[0].id;
    commit();
  },
  "test-del"(el, x) {
    const list = x.draft.tests;
    const at = list.findIndex((t) => t.id === el.dataset.id);
    undoable(x, `검수 항목 ${at + 1}번을 지웠어요.`, () => {
      list.splice(at, 1);
      const near = list[Math.min(at, list.length - 1)];
      focusNext = near ? "ti-" + near.id : "test-add";
    });
  },

  /* 버전과 문서 */
  save: (el, x) => save(x),
  async undo(el, x) {
    if (
      !(await ask(
        "수정한 내용을 버릴까요?",
        "마지막으로 저장한 내용으로 돌아가요.",
        "버리기",
      ))
    )
      return;
    error = "";
    undoable(x, "저장한 내용으로 돌아갔어요.", () => (x.draft = clone(x.base)));
  },
  see(el) {
    ui.version = el.dataset.id;
    ui.tab = "doc";
    focusNext = "tab-doc";
    commit();
    window.scrollTo(0, 0);
  },
  async load(el, x) {
    const v = versionOf(x, el.dataset.id);
    const extra = dirty(x)
      ? " 저장하지 않은 명세서와 검수표 수정은 사라져요."
      : "";
    if (
      !(await ask(
        `버전 ${v.no}의 내용을 불러올까요?`,
        "명세서와 검수표를 편집 화면에 가져와요. 저장하면 새 버전이 되고 지금까지의 버전은 남아요." +
          extra,
        "불러오기",
      ))
    )
      return;
    undoable(
      x,
      `버전 ${v.no}의 내용을 불러왔어요. 확인한 뒤 저장하세요.`,
      () => {
        x.draft.spec = clone(v.spec);
        x.draft.tests = clone(v.tests);
        ui.tab = "spec";
        focusNext = "tab-spec";
      },
    );
  },
  print(el, x) {
    const title = document.title;
    document.title = `${x.name} 명세서 버전 ${picked(x).no}`;
    window.print();
    document.title = title;
  },
  file(el, x) {
    const v = picked(x);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(["\ufeff" + docText(x, v)], {
        type: "text/markdown;charset=utf-8",
      }),
    );
    a.download = `${x.name.replace(/[\\/:*?"<>|\s]+/g, " ").trim()} 명세서 v${v.no}.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast("문서 파일을 만들었어요. 내려받은 파일을 확인하세요.");
  },
  async copy(el, x) {
    try {
      await navigator.clipboard.writeText(docText(x, picked(x)));
      toast("문서 글을 복사했어요.");
    } catch {
      toast(
        "복사하지 못했어요. 파일 받기를 쓰거나 문서를 직접 선택해 복사하세요.",
      );
    }
  },
};
const docText = (x, v) =>
  exportText(x.name, `버전 ${v.no}, ${when(v.stamp, true)}`, v, ui);

const forms = {
  new() {
    const name = ui.form.name.trim();
    if (!name) return fail("프로젝트 이름을 적어 주세요.", "new-name");
    const request = ui.form.request
      .split("\n")
      .map((t) => bare(t))
      .filter(Boolean)
      .map((text) => ({ id: uid(), text }));
    const v = { request, spec: [], tests: [] };
    const x = {
      id: uid(),
      name,
      client: "",
      archived: false,
      versions: [],
      base: v,
      draft: clone(v),
    };
    S.items.unshift(x);
    ui.form = { name: "", request: "" };
    ui.archived = false;
    actions.open({ dataset: { id: x.id } });
  },
  guest() {
    const x = current();
    const lines = guestLines();
    if (!lines.length) return fail("한 칸 이상 적어 주세요.", "g-what");
    if (lines.join("\n").length > LIMIT.guest)
      return fail(
        `${LIMIT.guest.toLocaleString()}자까지 담을 수 있어요. 내용을 줄여 주세요.`,
        "g-what",
      );
    const add = lines.map((text) => ({ id: uid(), text, from: "고객" }));
    x.base.request.push(...clone(add));
    x.draft.request.push(...add);
    ui.sent = lines;
    ui.guest = { what: "", must: "", refer: "", when: "" };
    go("guest");
  },
};

/* ---------- 입력 ---------- */

const bare = (t) => t.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim();

/* 되돌리기(Ctrl+Z) 기록이 남도록 브라우저의 입력 명령을 먼저 쓴다. */
function typeIn(box, from, to, text) {
  box.focus();
  box.setSelectionRange(from, to);
  const done = text
    ? document.execCommand("insertText", false, text)
    : document.execCommand("delete");
  if (!done) {
    box.setRangeText(text, from, to, "end");
    box.dispatchEvent(new Event("input", { bubbles: true }));
  }
  box.setSelectionRange(from + text.length, from + text.length);
}

/* 요구 칸에 줄바꿈이 들어오면 여러 요구로 나눈다. */
function splitRequest(x, box, pasted) {
  const list = x.draft.request;
  const at = list.findIndex((r) => r.id === box.dataset.req);
  const before = box.value.slice(0, box.selectionStart).split("\n");
  let parts = box.value.split("\n").map((t) => t.replace(/\r/g, ""));
  let to = before.length - 1;
  let caret = before.at(-1).length;
  if (pasted) {
    parts = parts.map(bare).filter(Boolean);
    if (!parts.length) parts = [""];
    to = parts.length - 1;
    caret = parts[to].length;
  }
  // 원래 연결은 처음 글이 있는 줄에 남긴다.
  const keep = Math.max(
    0,
    parts.findIndex((t) => t.trim()),
  );
  const rows = parts.map((text, i) =>
    i === keep ? { ...list[at], text } : { id: uid(), text },
  );
  list.splice(at, 1, ...rows);
  focusNext = "q-" + rows[to].id;
  commit();
  $("q-" + rows[to].id)?.setSelectionRange(caret, caret);
}

/* 목록에서 줄을 바꾸면 표시를 이어 준다. 빈 목록 줄에서 누르면 목록을 끝낸다. */
function continueList(box) {
  const at = box.selectionStart;
  const lines = box.value.slice(0, at).split("\n");
  const m = lines.at(-2)?.match(/^(\s*)([-*•]|(\d+)([.)]))\s+(.*)$/);
  if (!m) return;
  if (!m[5].trim() && !lines.at(-1))
    typeIn(box, at - 1 - lines.at(-2).length, at, "");
  else
    typeIn(box, at, at, m[1] + (m[3] ? Number(m[3]) + 1 + m[4] : m[2]) + " ");
}

/* 입력하는 동안 화면을 다시 그리지 않고 숫자와 표시만 바꾼다. */
function live(x) {
  const set = (id, fn) => {
    const el = $(id);
    if (el) fn(el);
  };
  for (const k of ["request", "spec", "tests"])
    set("count-" + k, (el) => (el.outerHTML = counter(k, size(k, x.draft))));
  const changed = dirty(x);
  set("save-state", (el) => {
    const text = saveState(x);
    if (el.textContent !== text) el.textContent = text;
  });
  set("save", (el) => (el.disabled = !changed));
  set("undo", (el) => (el.disabled = !changed));
  set("tally", (el) => (el.textContent = tally(x.draft.tests)));
  set("cover", (el) => {
    const html = coverText(x);
    if (el.innerHTML !== html) el.innerHTML = html;
  });
  const have = covered(x.draft);
  const news = fresh(x);
  const judged = hasSpec(x.draft);
  for (const r of x.draft.request) {
    const li = $("no-" + r.id)?.closest("li");
    if (!li) continue;
    const gap = !!(judged && r.text.trim() && !have.has(r.id));
    if (li.classList.contains("gap") === gap) continue;
    li.classList.toggle("gap", gap);
    li.querySelector(".flag").innerHTML = flagText(news.has(r.id), gap);
  }
}

root.addEventListener("click", (e) => {
  const b = e.target.closest?.("[data-do]");
  if (b && !b.disabled) actions[b.dataset.do]?.(b, current());
});
root.addEventListener("mousedown", (e) => {
  // 서식 단추를 눌러도 본문의 선택이 풀리지 않게 한다.
  if (e.target.closest?.("[data-do=format]")) e.preventDefault();
});
root.addEventListener("submit", (e) => {
  e.preventDefault();
  forms[e.target.dataset.form]?.();
});
root.addEventListener("focusin", (e) => {
  if (e.target.dataset.secBody) lastBody = e.target.id;
});
for (const type of ["mouseover", "mouseout"])
  root.addEventListener(type, (e) => {
    const chip = e.target.closest?.(".chip[data-id]");
    if (chip)
      $("no-" + chip.dataset.id)
        ?.closest("li")
        .classList.toggle("near", type === "mouseover");
  });

function onInput(e) {
  const t = e.target;
  const d = t.dataset;
  const x = current();
  const line = !composing && t.tagName === "TEXTAREA" && t.value.includes("\n");
  const pasted =
    e.inputType === "insertFromPaste" || e.inputType === "insertFromDrop";
  if (t.tagName === "TEXTAREA") fit(t);
  if (t.id === "q") {
    ui.q = t.value;
    $("files").innerHTML = listRows();
  } else if (d.new) ui.form[d.new] = t.value;
  else if (d.guest) {
    ui.guest[d.guest] = t.value;
    $("count-guest").textContent = guestCount();
  } else if (!x) return;
  else if (d.req) {
    if (line) return splitRequest(x, t, pasted);
    x.draft.request.find((r) => r.id === d.req).text = t.value;
    live(x);
    if (ui.review) paintPanel();
  } else if (d.secTitle) {
    x.draft.spec.find((s) => s.id === d.secTitle).title = t.value;
    live(x);
  } else if (d.secBody) {
    x.draft.spec.find((s) => s.id === d.secBody).body = t.value;
    live(x);
    if (e.inputType === "insertLineBreak" && !composing) continueList(t);
  } else if (d.cell && d.cell !== "result") {
    const row = x.draft.tests.find(
      (v) => v.id === t.closest("[data-test]").dataset.test,
    );
    if (line) {
      // 검수 칸은 한 줄로 쓰고, 줄바꿈은 새 항목으로 이어 간다.
      const at = t.selectionStart;
      t.value = t.value.replace(/\s*\n\s*/g, pasted ? " " : "");
      row[d.cell] = t.value;
      if (!pasted) return actions["test-add"](t, x);
      t.setSelectionRange(at, at);
    }
    row[d.cell] = t.value;
    live(x);
  } else if (d.note) versionOf(x, d.note).note = t.value;
  else return;
  persist();
}
root.addEventListener("input", onInput);
root.addEventListener("change", (e) => {
  const t = e.target;
  const x = current();
  if (t.id === "version") ui.version = t.value;
  else if (t.dataset.with) ui[t.dataset.with] = t.checked;
  else if (t.dataset.cmp) ui.cmp = { ...pair(x), [t.dataset.cmp]: t.value };
  else if (t.dataset.cell === "result") {
    const li = t.closest("[data-test]");
    x.draft.tests.find((v) => v.id === li.dataset.test).result = t.value;
    li.dataset.result = t.value;
    live(x);
    return persist();
  } else return;
  commit();
});

root.addEventListener("keydown", (e) => {
  const t = e.target;
  if (e.isComposing || e.keyCode === 229) return;
  if (t.getAttribute("role") === "tab") {
    const at = TABS.findIndex(([k]) => k === t.dataset.v);
    const to = {
      ArrowRight: at + 1,
      ArrowLeft: at - 1,
      Home: 0,
      End: TABS.length - 1,
    }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    actions.tab({ dataset: { v: TABS[(to + TABS.length) % TABS.length][0] } });
  } else if (t.dataset.req && !t.readOnly) {
    const x = current();
    const list = x.draft.request;
    const at = list.findIndex((r) => r.id === t.dataset.req);
    const start = t.selectionStart === 0 && t.selectionEnd === 0;
    if (e.key === "Backspace" && start && at > 0) {
      // 앞 요구와 합치고, 이 요구에 걸린 연결도 옮긴다.
      e.preventDefault();
      const [gone] = list.splice(at, 1);
      const prev = list[at - 1];
      const caret = prev.text.length;
      prev.text += gone.text;
      for (const v of [...x.draft.spec, ...x.draft.tests])
        v.refs = [...new Set(v.refs.map((r) => (r === gone.id ? prev.id : r)))];
      focusNext = "q-" + prev.id;
      commit();
      $("q-" + prev.id)?.setSelectionRange(caret, caret);
    } else if (e.key === "ArrowUp" && start && at > 0) {
      e.preventDefault();
      $("q-" + list[at - 1].id).focus();
    } else if (
      e.key === "ArrowDown" &&
      t.selectionStart === t.value.length &&
      at < list.length - 1
    ) {
      e.preventDefault();
      $("q-" + list[at + 1].id).focus();
    }
  }
});
document.addEventListener("keydown", (e) => {
  if (document.querySelector("dialog[open]")) return;
  const x = ui.view === "detail" && current();
  if (
    (e.ctrlKey || e.metaKey) &&
    !e.altKey &&
    (e.key.toLowerCase() === "s" || e.code === "KeyS")
  ) {
    e.preventDefault();
    if (x && !x.archived && !e.isComposing && dirty(x)) save(x);
  } else if (e.key === "Escape" && !e.isComposing && hit) {
    hit = null;
    markHit();
  }
});

/* 한글 조합 중에는 다시 그리지 않고, 조합이 끝나면 밀린 일을 처리한다. */
root.addEventListener("compositionstart", () => (composing = true));
root.addEventListener("compositionend", (e) => {
  composing = false;
  onInput(e);
  if (paintLater) setTimeout(() => paintLater && !composing && paint());
});
root.addEventListener("focusout", () => {
  if (composing) composing = false;
  if (paintLater) setTimeout(() => paintLater && !composing && paint());
});

paint();
