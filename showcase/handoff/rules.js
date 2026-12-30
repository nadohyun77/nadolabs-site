// 인수데스크 업무 규칙. 화면과 떨어져 있어 규칙만 따로 검사할 수 있다.
(() => {
  "use strict";
  const STAGES = [
    "접수",
    "인수 점검",
    "견적 작성",
    "계약 확정",
    "운영 중",
    "종료",
  ];
  // 인계 항목은 순서 번호로 저장한다. 순서를 바꾸면 예전 기록의 뜻이 달라진다.
  const TASKS = [
    [
      "도메인",
      "소유자와 관리자가 고객 명의인지, 네임서버를 바꿀 수 있는지 확인해요.",
    ],
    [
      "호스팅·서버",
      "우리 계정을 관리자로 초대받거나 고객 명의로 옮기고, 결제일을 확인해요.",
    ],
    [
      "소스·데이터 백업",
      "파일과 데이터베이스를 내려받아 다른 곳에서 열리는지 확인해요.",
    ],
    ["관리자 계정", "새 관리자 계정을 만들고 이전 업체 계정의 권한을 거둬요."],
    [
      "외부 서비스",
      "메일, 결제, 지도, 인증서, 유료 글꼴의 명의와 만료일을 확인해요.",
    ],
  ];
  const ACCESS = ["있음", "없음", "모름"];
  const VAT = ["별도", "포함"];
  const BILLING = ["한 번 결제", "매월 결제"];
  const MAX_LINES = 8;
  const MAX_AMOUNT = 999999999;
  const LINK_DAYS = 7;

  /* 비밀번호처럼 보이는 내용은 저장하지 않는다. */
  const SECRET = [
    /(비밀번호|비번|패스워드|암호|password|passwd|\bpwd?\b)\s*(은|는|이|가)?\s*[:=：]\s*[\x21-\x7e]{3,}/i,
    /(비밀번호|비번|패스워드|암호|password|passwd|\bpwd?\b)\s*(은|는|이|가)?\s*(?=[\x21-\x7e]*[\d!@#$%^&*])[\x21-\x7e]{4,}(?!\s*[년월일회개])/i,
    /(^|\D)\d{6}\s*-\s*[1-8]\d{6}(?!\d)/,
    /(^|\D)\d{4}[- ]?\d{4}[- ]?\d{4}[- ]?\d{4}(?!\d)/,
    /[a-z]+:\/\/[^\s/:@]+:[^\s/@]+@/i,
    /-----BEGIN [A-Z ]*PRIVATE KEY|\bAKIA[0-9A-Z]{16}\b|\bghp_\w{20,}|\bsk[-_]\w{16,}/,
  ];
  const hasSecret = (text) => SECRET.some((r) => r.test(String(text)));

  const check = (ok, message = "입력한 내용을 다시 확인해 주세요.") => {
    if (!ok) throw new Error(message);
  };
  const str = (v, max, min = 1) => {
    check(typeof v === "string");
    const s = v.trim();
    check(
      s.length >= min && s.length <= max,
      `${min ? "1자부터 " : ""}${max.toLocaleString("ko-KR")}자까지 적을 수 있어요.`,
    );
    check(
      !hasSecret(s),
      "비밀번호나 접속 키로 보이는 내용이 있어요. 지운 뒤 다시 저장해 주세요.",
    );
    return s;
  };
  const uid = () =>
    Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  const today = (now = new Date()) => now.toLocaleDateString("sv-SE");
  const isDay = (d) =>
    /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    !Number.isNaN(Date.parse(d)) &&
    new Date(d).toISOString().slice(0, 10) === d;

  function totals(lines, vat) {
    const sum = (lines || []).reduce((n, l) => n + (Number(l.amount) || 0), 0);
    if (vat === "포함") {
      const supply = Math.round(sum / 1.1);
      return { supply, tax: sum - supply, total: sum };
    }
    const tax = Math.round(sum * 0.1);
    return { supply: sum, tax, total: sum + tax };
  }

  const taskCount = (x) => Object.keys(x.tasks || {}).length;
  const linkOpen = (x, now = Date.now()) =>
    !x.archived && x.status !== "종료" && Date.parse(x.link || 0) > now;
  const nextNo = (items) =>
    Math.max(0, ...items.map((x) => Number(x.no) || 0)) + 1;

  /* items를 직접 고친다. 화면은 복사본을 넘기고, 오류가 나면 복사본을 버린다. */
  function run(items, op, b = {}) {
    const stamp = new Date().toISOString();
    const log = (x, title) => x.events.unshift({ id: uid(), stamp, title });
    if (op === "new") {
      const x = {
        id: uid(),
        no: nextNo(items),
        name: str(b.name, 150),
        memo: str(b.memo, 6000, 0),
        status: "접수",
        archived: false,
        applies: [],
        tasks: {},
        quote: null,
        quoteHistory: [],
        contract: null,
        link: null,
        events: [],
      };
      log(x, "접수");
      items.unshift(x);
      return x;
    }
    const x = items.find((v) => v.id === b.id);
    check(x, "인수 건을 찾을 수 없어요.");
    if (op === "purge") {
      check(x.archived, "보관한 건만 지울 수 있어요.");
      items.splice(items.indexOf(x), 1);
      return null;
    }
    if (op === "archive") {
      x.archived = !x.archived;
      x.link = null;
      return x;
    }
    check(!x.archived, "보관을 풀어야 고칠 수 있어요.");
    if (op === "share") {
      check(x.status !== "종료", "종료한 건은 신청을 받을 수 없어요.");
      x.link = new Date(Date.now() + LINK_DAYS * 86400000).toISOString();
    } else if (op === "revoke") {
      x.link = null;
    } else if (op === "apply") {
      check(linkOpen(x), "신청 링크가 닫혔어요.");
      check(x.applies.length < 20, "신청은 20번까지 보낼 수 있어요.");
      check(
        Array.isArray(b.access) &&
          b.access.length === TASKS.length &&
          b.access.every((v) => ACCESS.includes(v)),
      );
      x.applies.unshift({
        stamp,
        url: str(b.url, 250),
        situation: str(b.situation, 100),
        access: [...b.access],
        want: str(b.want, 1200),
      });
      log(x, "[고객 신청] " + x.applies[0].want);
    } else if (op === "quote") {
      check(
        x.status !== "종료",
        "종료한 건은 다시 연 뒤 견적을 고칠 수 있어요.",
      );
      check(
        Array.isArray(b.lines) &&
          b.lines.length > 0 &&
          b.lines.length <= MAX_LINES,
      );
      const lines = b.lines.map((l) => {
        check(
          Number.isInteger(l.amount) && l.amount > 0 && l.amount <= MAX_AMOUNT,
          "금액은 1원부터 999,999,999원까지 적을 수 있어요.",
        );
        return { name: str(l.name, 60), amount: l.amount };
      });
      check(VAT.includes(b.vat) && BILLING.includes(b.billing));
      check(
        isDay(b.end) && b.end >= today(),
        "계약 종료일은 오늘이나 그 뒤로 골라 주세요.",
      );
      check(
        totals(lines, b.vat).total <= MAX_AMOUNT,
        "합계가 999,999,999원을 넘어요.",
      );
      const quote = {
        stamp,
        lines,
        vat: b.vat,
        billing: b.billing,
        end: b.end,
        scope: str(b.scope, 2000),
      };
      if (x.quote) x.quoteHistory.unshift(x.quote);
      x.quote = quote;
      x.contract = null;
      x.status = "견적 작성";
      log(x, "견적 작성");
    } else if (op === "stage") {
      const from = x.status;
      const allowed = {
        "인수 점검": ["접수", "종료"],
        "계약 확정": ["인수 점검", "견적 작성"],
        "운영 중": ["계약 확정"],
        종료: ["계약 확정", "운영 중"],
      }[b.status];
      check(allowed?.includes(from), "지금 단계에서는 옮길 수 없어요.");
      if (b.status === "계약 확정") {
        check(x.quote, "견적을 먼저 작성하세요.");
        check(
          x.quote.end >= today(),
          "견적의 계약 종료일이 지났어요. 날짜를 고친 뒤 확정해 주세요.",
        );
        x.contract = { stamp, proof: str(b.proof, 300) };
        log(x, "[계약] 고객 동의 확인: " + x.contract.proof);
      }
      if (b.status === "운영 중")
        check(
          taskCount(x) === TASKS.length,
          "권한 5가지를 모두 넘겨받아야 운영을 시작할 수 있어요.",
        );
      if (b.status === "종료") x.link = null;
      if (b.status === "인수 점검") x.contract = null;
      x.status = b.status;
      log(x, b.status);
    } else if (op === "task") {
      check(x.status !== "종료", "종료한 건은 고칠 수 없어요.");
      check(TASKS[b.task]);
      if (b.on) x.tasks[b.task] = stamp;
      else delete x.tasks[b.task];
      log(
        x,
        `인계 확인 ${taskCount(x)}/${TASKS.length}: ${TASKS[b.task][0]} ${b.on ? "넘겨받음" : "다시 확인"}`,
      );
    } else if (op === "log") {
      const title = str(b.title, 980);
      check(["작업", "장애", "고객 연락", "계약"].includes(b.kind));
      log(x, `[${b.kind}] ${title}`);
    } else check(false);
    return x;
  }

  globalThis.HandoffRules = {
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
  };
})();
