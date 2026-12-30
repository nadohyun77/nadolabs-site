/* 요구사항 문장을 낱말 규칙으로 나눠 명세서와 검수표 초안을 만든다.
   인공지능도 통신도 쓰지 않는다. 같은 입력이면 항상 같은 결과가 나온다. */

export const uid = () =>
  Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);

const EXCLUDE =
  /나중에 .*(생각|할게|하면|추가|해도|붙)|다음에 (할|하)|추후|이번(에는|엔|에)? ?(빼|안 |제외)|제외(할게|해도|하고 (시작|진행|열))|필요 ?(는|가|도)? ?없|안 ?해도|없어도|하지 않아도/;
const OPEN =
  /모르겠|고민|미정|아직|정하지 못|못 정|상의|알아서|어떻게|얼마나|까요|나요|\?$/;
const LIMITED =
  /막아|막고|막게|막혀|못 ?(바꾸|하|사|고르|주문|예약|보|쓰)|안 ?되게|안 ?돼|까지만|만 가능|넘으면|넘기면|넘지|지나면|마감|최대|최소|이상|이하|한도|제한/;
const SCHEDULE =
  /(\d+ ?월|다음 ?달|다음 ?주|올해|내년|연말|연초|봄|여름|가을|겨울).*(열|오픈|시작|공개|끝|완성|까지)|예산|견적은|비용은/;
const DEVICE =
  /(휴대폰|핸드폰|스마트폰)(?! ?번호)|모바일|태블릿|컴퓨터로|PC|어르신|[4-9]0대|글씨|글자/i;
const REFER = /^참고 ?:|참고(할|한|해서)|비슷한 (사이트|서비스|앱)/;
const PURPOSE =
  /(홈페이지|사이트|웹|앱|서비스|프로그램|시스템|페이지).*(싶|만들|필요|주세요|원해)|만들고 싶|받고 싶/;
const PEOPLE = [
  "손님",
  "고객",
  "회원",
  "환자",
  "보호자",
  "학생",
  "학부모",
  "강사",
  "직원",
  "담당자",
  "사장",
  "관리자",
];

/* words: 이 묶음으로 보는 낱말, flow: 화면 흐름 순서, asks: [이 말이 있으면 묻지 않음, 확인할 내용] */
const KINDS = [
  {
    title: "관리자 현황 화면",
    words: /관리자|한눈에|현황|집계|엑셀|통계|매출/g,
    flow: 90,
    input: "조회 기간과 상태",
    result: "조건에 맞는 건수와 목록",
    except: "자료가 없으면 빈 화면 대신 안내 문구를 보여 준다",
    step: "관리자가 들어온 내역을 모아 보고 처리 상태를 바꾼다",
    tests: [
      [
        "새 내역이 들어온 뒤 관리자 화면을 연다",
        "방금 들어온 내역과 건수가 보인다",
      ],
      [
        "관리자가 아닌 사람이 관리자 화면 주소로 들어간다",
        "내용이 보이지 않고 로그인 화면으로 간다",
      ],
    ],
    asks: [[/엑셀|내려받/, "관리자 화면의 자료를 엑셀로 내려받아야 하는지"]],
  },
  {
    title: "알림 보내기",
    words: /문자|알림|알려|카톡|카카오톡|메일|푸시/g,
    flow: 80,
    input: "받는 사람과 보낼 시점",
    result: "정해진 문구로 한 번만 발송한 기록",
    except: "발송에 실패하면 관리자 화면에 실패로 남긴다",
    step: "정해진 시점에 안내 알림을 받는다",
    tests: [
      ["알림을 보낼 시점이 된다", "대상자에게 한 번만 발송되고 기록이 남는다"],
      ["잘못된 연락처로 알림을 보낸다", "실패로 표시되고 다시 보낼 수 있다"],
    ],
    asks: [
      [/\d+ ?원|발송비/, "알림 발송 비용을 누가 내는지와 발신 번호 등록 여부"],
      [/문구/, "알림에 넣을 문구"],
    ],
  },
  {
    title: "결제",
    words: /결제|카드|계좌|입금|환불|페이/g,
    flow: 50,
    input: "결제 수단과 결제할 금액",
    result: "결제 결과와 영수 내역",
    except: "결제에 실패하면 이유를 알리고 주문을 확정하지 않는다",
    step: "금액을 확인하고 결제한다",
    tests: [
      [
        "정상 카드로 결제한다",
        "화면 금액과 승인 금액이 같고 완료 내역이 남는다",
      ],
      [
        "결제 도중 창을 닫거나 실패한다",
        "주문이 확정되지 않고 다시 결제할 수 있다",
      ],
    ],
    asks: [
      [/대행사|PG/i, "결제 대행사 계약 여부와 사용할 결제 수단"],
      [/환불/, "취소와 환불 기준"],
    ],
  },
  {
    title: "정기 이용 관리",
    words: /정기|구독|매주|매달|매월|건너뛰|자동 ?연장|해지/g,
    flow: 40,
    input: "이용 주기, 시작일, 쉬는 회차",
    result: "다음 이용일과 바뀐 일정",
    except: "이미 준비가 시작된 회차는 바꿀 수 없다고 알린다",
    step: "이용 주기를 정하고 다음 일정을 확인한다",
    tests: [
      ["이번 회차만 건너뛴다", "이번 회차만 빠지고 다음 일정은 그대로 남는다"],
      ["정기 이용을 해지한다", "다음 회차부터 주문과 결제가 생기지 않는다"],
    ],
    asks: [[/해지/, "정기 이용을 해지하는 방법과 기준일"]],
  },
  {
    title: "고객별 요청 기록",
    words: /알레르기|요청 ?사항|메모|취향|특이/g,
    flow: 35,
    input: "고객이 고르거나 적은 요청 내용",
    result: "주문과 함께 보이는 요청 내용",
    except: "반영할 수 없는 요청이면 확정 전에 고객에게 알린다",
    step: "미리 알려 둘 요청을 적는다",
    tests: [
      [
        "고객이 요청 내용을 저장한 뒤 주문한다",
        "관리자 화면의 주문에 같은 내용이 보인다",
      ],
      ["요청 내용을 고친다", "다음 주문부터 고친 내용이 적용된다"],
    ],
    asks: [
      [/목록에서|체크/, "요청 내용을 목록에서 고르게 할지 직접 적게 할지"],
    ],
  },
  {
    title: "쿠폰과 할인",
    words: /쿠폰|할인|포인트|적립/g,
    flow: 45,
    input: "쿠폰 번호 또는 할인 조건",
    result: "할인 금액과 최종 금액",
    except: "기간이 지났거나 이미 쓴 쿠폰은 이유를 알린다",
    step: "쓸 수 있는 할인을 적용한다",
    tests: [
      [
        "쓸 수 있는 쿠폰을 적용한다",
        "할인 금액이 최종 금액에 한 번만 반영된다",
      ],
      ["기간이 지난 쿠폰을 입력한다", "적용되지 않고 이유가 보인다"],
    ],
    asks: [[/중복/, "할인을 겹쳐 쓸 수 있는지"]],
  },
  {
    title: "후기",
    words: /후기|리뷰|별점|평점/g,
    flow: 75,
    input: "별점, 글, 사진",
    result: "작성자와 날짜가 있는 후기 목록",
    except: "이용한 적이 없으면 쓸 수 없다고 알린다",
    step: "이용한 뒤 후기를 남긴다",
    tests: [
      ["이용을 마친 고객이 후기를 쓴다", "목록에 별점과 글이 보인다"],
      ["이용하지 않은 사람이 후기를 쓴다", "저장되지 않고 이유가 보인다"],
    ],
    asks: [[/숨기|삭제/, "부적절한 후기를 처리하는 기준"]],
  },
  {
    title: "재고와 품절",
    words: /재고|품절|남은|수량/g,
    flow: 25,
    input: "상품별 남은 수량",
    result: "남은 수량에 맞춘 판매 상태",
    except: "수량이 모자라면 확정하지 않고 가능한 수량을 알린다",
    step: "남은 수량을 확인한다",
    tests: [
      [
        "마지막 한 개를 두 사람이 동시에 주문한다",
        "한 사람만 확정되고 다른 사람은 품절 안내를 본다",
      ],
    ],
    asks: [],
  },
  {
    title: "예약",
    words: /예약|날짜|시간대|달력|캘린더|방문일/g,
    flow: 30,
    input: "날짜, 시간, 인원 또는 항목",
    result: "예약 번호와 예약 내용",
    except: "이미 찼거나 쉬는 날이면 고를 수 없게 한다",
    step: "가능한 날짜와 시간을 골라 예약한다",
    tests: [
      ["가능한 날짜로 예약한다", "예약 번호가 보이고 관리자 화면에도 나타난다"],
      ["같은 시간을 두 사람이 동시에 예약한다", "정한 자리 수만큼만 확정된다"],
    ],
    asks: [[/취소/, "예약을 바꾸거나 취소할 수 있는 기한"]],
  },
  {
    title: "상품과 옵션 선택",
    words: /세트|메뉴|상품|옵션|종류|사이즈|고르|선택|크기/g,
    flow: 20,
    input: "상품과 옵션",
    result: "고른 내용과 금액",
    except: "고르지 않은 필수 옵션이 있으면 그 자리를 알려 준다",
    step: "원하는 상품과 옵션을 고른다",
    tests: [
      ["옵션을 바꿔 고른다", "고른 내용과 금액이 바로 바뀐다"],
      [
        "필수 옵션을 고르지 않고 넘어간다",
        "넘어가지 않고 빠진 옵션을 알려 준다",
      ],
    ],
    asks: [[/\d+ ?원/, "상품과 옵션별 가격"]],
  },
  {
    title: "회원과 로그인",
    words: /회원|로그인|가입|비밀번호|내 정보|마이페이지/g,
    flow: 15,
    input: "이름, 연락처, 로그인 정보",
    result: "로그인한 상태와 내 이용 내역",
    except: "정보가 틀리면 어느 쪽이 틀렸는지 밝히지 않고 다시 입력받는다",
    step: "가입하거나 로그인한다",
    tests: [
      ["새로 가입한 뒤 다시 로그인한다", "내 정보와 이용 내역이 보인다"],
      ["틀린 비밀번호를 여러 번 입력한다", "로그인되지 않고 잠시 막힌다"],
    ],
    asks: [[/카카오|네이버|간편/, "간편 로그인을 쓸지"]],
  },
  {
    title: "주문",
    words: /주문|장바구니|구매/g,
    flow: 36,
    input: "고른 상품, 수량, 주문자 정보",
    result: "주문 번호와 주문 내용",
    except: "두 번 눌러도 주문은 하나만 만든다",
    step: "주문 내용을 확인하고 확정한다",
    tests: [
      ["주문 단추를 빠르게 두 번 누른다", "주문이 하나만 만들어진다"],
      ["주문을 마친다", "주문 번호와 고른 내용이 그대로 보인다"],
    ],
    asks: [[/취소/, "주문을 취소할 수 있는 기한"]],
  },
  {
    title: "배송 정보",
    words: /배송|택배|배달|주소|송장/g,
    flow: 38,
    input: "받는 사람, 주소, 요청 사항",
    result: "배송 예정일과 진행 상태",
    except: "배송할 수 없는 지역이면 결제 전에 알린다",
    step: "받을 곳과 받을 날을 정한다",
    tests: [
      ["배송 가능한 주소를 입력한다", "배송 예정일이 보인다"],
      ["배송할 수 없는 주소를 입력한다", "결제 전에 안내가 보인다"],
    ],
    asks: [[/지역|전국/, "배송할 수 있는 지역과 배송비"]],
  },
  {
    title: "사진과 파일 올리기",
    words: /사진|이미지|첨부|파일|업로드|올리/g,
    flow: 34,
    input: "사진 또는 파일",
    result: "올린 자료 미리보기",
    except: "크기나 형식이 맞지 않으면 올리기 전에 알린다",
    step: "필요한 사진이나 파일을 올린다",
    tests: [
      ["휴대폰으로 찍은 사진을 올린다", "바른 방향으로 미리보기가 보인다"],
      ["허용하지 않는 형식을 올린다", "올라가지 않고 가능한 형식을 알려 준다"],
    ],
    asks: [[/\d+ ?(장|MB|메가)/i, "올릴 수 있는 개수와 크기, 보관 기간"]],
  },
  {
    title: "문의와 접수",
    words: /문의|상담|접수|신청|견적/g,
    flow: 32,
    input: "이름, 연락처, 내용",
    result: "접수 번호와 처리 상태",
    except: "연락처 형식이 틀리면 입력한 내용은 남기고 다시 입력받는다",
    step: "내용을 적어 접수한다",
    tests: [
      [
        "필수 내용을 채워 접수한다",
        "접수 번호가 보이고 관리자 화면에도 나타난다",
      ],
      ["연락처를 비우고 접수한다", "접수되지 않고 적은 내용은 그대로 남는다"],
    ],
    asks: [[/보관|파기/, "접수한 개인정보를 보관하는 기간"]],
  },
  {
    title: "검색과 걸러 보기",
    words: /검색|찾|필터|정렬/g,
    flow: 18,
    input: "검색어와 조건",
    result: "조건에 맞는 목록",
    except: "결과가 없으면 조건을 바꾸도록 안내한다",
    step: "필요한 항목을 찾는다",
    tests: [
      ["있는 항목의 이름 일부로 찾는다", "해당 항목이 목록에 나온다"],
      ["없는 낱말로 찾는다", "결과가 없다는 안내와 다음 행동이 보인다"],
    ],
    asks: [],
  },
  {
    title: "직원과 권한",
    words: /직원|권한|담당자/g,
    flow: 92,
    input: "직원 계정과 맡은 일",
    result: "맡은 일에 맞는 화면",
    except: "권한이 없는 작업은 막고 이유를 알린다",
    step: "직원이 맡은 내역만 확인한다",
    tests: [
      ["권한이 없는 직원이 다른 사람의 내역을 연다", "내용이 보이지 않는다"],
    ],
    asks: [[/명/, "직원 수와 나눌 권한"]],
  },
  {
    title: "공지와 소식",
    words: /공지|게시판|소식|자주 묻는|FAQ/gi,
    flow: 12,
    input: "제목과 내용",
    result: "최신 순서의 글 목록",
    except: "제목이 비어 있으면 저장하지 않는다",
    step: "공지와 자주 묻는 내용을 확인한다",
    tests: [["관리자가 새 글을 올린다", "고객 화면 목록의 맨 위에 보인다"]],
    asks: [],
  },
  {
    title: "소개와 위치 안내",
    words: /소개|가격표|안내 ?페이지|포트폴리오|지도|위치|오시는|길찾기/g,
    flow: 10,
    input: "소개 글, 사진, 위치",
    result: "처음 온 사람이 읽는 안내 화면",
    except: "지도를 불러오지 못해도 주소와 연락처는 보인다",
    step: "소개와 위치를 확인한다",
    tests: [
      ["지도를 불러올 수 없는 상태로 연다", "주소와 전화번호를 볼 수 있다"],
    ],
    asks: [[/사진은|글은/, "소개 글과 사진을 준비하는 사람"]],
  },
];

const plain = (s) => s.trim().replace(/[.。!]+$/, "");
const sentences = (text) =>
  text
    .split(/(?<=[.!?。])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

function shortName(sentence) {
  const base = plain(sentence);
  if (base.length <= 22) return base;
  let out = "";
  for (const w of base.split(/\s+/)) {
    if ((out + " " + w).trim().length > 20) break;
    out = (out + " " + w).trim();
  }
  return (out || base.slice(0, 20)) + "…";
}

function kindOf(sentence) {
  let best = null;
  let top = 0;
  for (const k of KINDS) {
    const n = (sentence.match(k.words) || []).length;
    if (n > top) {
      top = n;
      best = k;
    }
  }
  return best;
}

/* rows: [{id, text}], context: 전체 요구사항(일부만 초안으로 만들 때 이미 답이 있는지 확인하는 데 쓴다) */
export function buildDraft(rows, context = rows) {
  const used = rows.filter((r) => r.text.trim());
  const everything = context.map((r) => r.text).join("\n");
  const partial = used.length < context.filter((r) => r.text.trim()).length;
  const groups = new Map();
  const conditions = [];
  const excluded = [];
  const open = [];
  const extraTests = [];
  let purpose = null;

  const group = (key, make) => {
    if (!groups.has(key))
      groups.set(key, { ...make(), asked: [], rules: [], refs: new Set() });
    return groups.get(key);
  };

  for (const row of used) {
    for (const s of sentences(row.text)) {
      const text = plain(s);
      if (text.replace(/[^\p{L}\p{N}]/gu, "").length < 3) {
        open.push([`"${text}"의 뜻을 고객에게 확인`, row.id]);
        continue;
      }
      if (EXCLUDE.test(s)) {
        excluded.push([text, row.id]);
        continue;
      }
      if (REFER.test(s)) {
        conditions.push([text, row.id]);
        continue;
      }
      if (OPEN.test(s)) {
        open.push([text, row.id]);
        continue;
      }
      const limited = LIMITED.test(s);
      if (!limited && SCHEDULE.test(s)) {
        conditions.push(["일정과 비용: " + text, row.id]);
        continue;
      }
      if (!purpose && PURPOSE.test(s)) purpose = { text, id: row.id };
      const device = DEVICE.test(s);
      if (device) {
        conditions.push(["쓰는 환경: " + text, row.id]);
        extraTests.push(
          [
            "폭 360px 휴대폰에서 처음부터 끝까지 써 본다",
            "글자와 단추가 잘리지 않고 옆으로 밀리지 않는다",
            row.id,
          ],
          [
            "휴대폰 글자 크기를 가장 크게 바꾼다",
            "내용이 겹치지 않고 모두 읽힌다",
            row.id,
          ],
        );
      }
      const kind = kindOf(s);
      if (limited) {
        extraTests.push([
          `조건을 어겨 본다: ${text}`,
          "처리되지 않고 이유와 가능한 방법이 보인다",
          row.id,
        ]);
        if (kind) {
          const g = group(kind.title, () => ({ kind }));
          g.rules.push(text);
          g.refs.add(row.id);
        } else conditions.push([text, row.id]);
        continue;
      }
      if (kind) {
        const g = group(kind.title, () => ({ kind }));
        // 목적에 이미 쓴 문장은 기능에 되풀이하지 않는다.
        if (purpose?.text !== text) g.asked.push(text);
        g.refs.add(row.id);
      } else if (!device && purpose?.id !== row.id) {
        const name = shortName(s);
        const g = group("?" + name, () => ({ name }));
        g.asked.push(text);
        g.refs.add(row.id);
      }
    }
  }

  const spec = [];
  const tests = [];
  const add = (level, title, lines, refs = []) =>
    spec.push({
      id: uid(),
      level,
      title,
      body: lines.join("\n"),
      refs: [...new Set(refs)],
    });
  const test = (item, expect, ref) => {
    if (!tests.some((t) => t.item === item))
      tests.push({
        id: uid(),
        result: "대기",
        item,
        expect,
        memo: "",
        refs: ref ? [ref] : [],
      });
  };

  if (!partial || purpose) {
    const people = PEOPLE.filter((p) =>
      new RegExp(p + "(?! ?(가입|정보|센터|화면))").test(everything),
    );
    add(
      1,
      "목적",
      purpose
        ? [
            `- 배경: ${purpose.text}`,
            `- 쓰는 사람: ${people.join(", ") || "미정"}`,
          ]
        : ["- 배경: 미정", `- 쓰는 사람: ${people.join(", ") || "미정"}`],
      purpose ? [purpose.id] : [],
    );
    if (!purpose) open.unshift(["누가 어떤 문제를 해결하려고 쓰는지", null]);
  }

  const features = [...groups.values()];
  if (features.length) add(1, "기능 명세", []);
  for (const g of features) {
    const refs = [...g.refs];
    const lines = [
      ...g.asked.map((t) => `- 요청: ${t}`),
      `- 입력: ${g.kind?.input || "미정"}`,
      `- 결과: ${g.kind?.result || "미정"}`,
      `- 예외: ${g.kind?.except || "미정"}`,
      ...g.rules.map((t) => `- 지킬 조건: ${t}`),
    ];
    add(2, g.kind?.title || g.name, lines, refs);
    if (g.kind) {
      for (const [item, expect] of g.kind.tests) test(item, expect, refs[0]);
      for (const [answered, ask] of g.kind.asks)
        if (!answered.test(everything)) open.push([ask, null]);
    } else {
      test(
        `${g.name}: 처음부터 끝까지 써 본다`,
        "요청한 결과를 화면에서 확인할 수 있다",
        refs[0],
      );
      open.push([`"${g.name}"에서 입력할 내용과 끝났다고 볼 기준`, null]);
    }
  }
  for (const t of extraTests) test(...t);

  const steps = features
    .filter((g) => g.kind)
    .sort((a, b) => a.kind.flow - b.kind.flow)
    .map((g) => g.kind.step);
  if (steps.length)
    add(
      1,
      "화면 흐름",
      [
        ...(partial ? [] : ["첫 화면에서 무엇을 할 수 있는지 확인한다"]),
        ...steps,
      ].map((s, i) => `${i + 1}. ${s}`),
    );
  const listed = (title, list) =>
    list.length &&
    add(
      1,
      title,
      list.map(([t]) => "- " + t),
      list.map(([, id]) => id).filter(Boolean),
    );
  listed("지켜야 할 조건", conditions);
  listed("제외 범위", excluded);
  listed("미정 사항", open);

  return {
    spec,
    tests,
    count: {
      features: features.length,
      tests: tests.length,
      open: open.length,
    },
  };
}

/* 이미 쓴 명세서는 그대로 두고 초안의 내용을 같은 제목 아래에 더한다. */
export function mergeSpec(spec, extra) {
  const out = spec.map((s) => ({ ...s, refs: [...s.refs] }));
  const endOf = (at) => {
    let i = at + 1;
    while (i < out.length && out[i].level > 1) i++;
    return i;
  };
  const join = (to, from) => {
    const have = to.body
      .split("\n")
      .map((l) => l.replace(/^\s*\d+\.\s*/, "").trim());
    let no = Math.max(
      0,
      ...[...to.body.matchAll(/^\s*(\d+)\./gm)].map((m) => +m[1]),
    );
    const fresh = from.body
      .split("\n")
      .filter(
        (l) => l.trim() && !have.includes(l.replace(/^\s*\d+\.\s*/, "").trim()),
      )
      .map((l) => (/^\s*\d+\./.test(l) ? l.replace(/\d+/, () => ++no) : l));
    to.body = [to.body.trimEnd(), ...fresh].filter(Boolean).join("\n");
    to.refs = [...new Set([...to.refs, ...from.refs])];
  };
  let parent = -1;
  for (const s of extra) {
    if (s.level === 1) {
      parent = out.findIndex(
        (o) => o.level === 1 && o.title.trim() === s.title,
      );
      if (parent < 0) {
        // 미정 사항은 늘 맨 끝에 둔다.
        const last = out.findIndex(
          (o) => o.level === 1 && o.title.trim() === "미정 사항",
        );
        parent = last < 0 ? out.length : last;
        out.splice(parent, 0, { ...s });
      } else join(out[parent], s);
      continue;
    }
    const end = parent < 0 ? out.length : endOf(parent);
    const same = out.findIndex(
      (o, i) =>
        i > parent && i < end && o.level === 2 && o.title.trim() === s.title,
    );
    if (same >= 0) join(out[same], s);
    else out.splice(end, 0, { ...s });
  }
  return out;
}
