/* 체험용 가상 자료. 상호, 사람, 사연은 모두 지어낸 것이다. */

const DAY = 86400000;

/* "# 제목 @r1,r2" 형식의 짧은 글을 명세 항목으로 바꾼다. */
function spec(prefix, text) {
  const out = [];
  for (const line of text.trim().split("\n")) {
    const h = line.match(/^(#{1,2}) (.+?)(?: @([\w,]+))?$/);
    if (h)
      out.push({
        id: prefix + out.length,
        level: h[1].length,
        title: h[2],
        body: "",
        refs: h[3] ? h[3].split(",") : [],
      });
    else out.at(-1).body += (out.at(-1).body ? "\n" : "") + line;
  }
  return out;
}
const tests = (prefix, rows) =>
  rows.map(([result, item, expect, memo, refs], i) => ({
    id: prefix + i,
    result,
    item,
    expect,
    memo,
    refs: refs ? refs.split(",") : [],
  }));
const rows = (list) =>
  list.map(([id, text, from]) => ({ id, text, ...(from ? { from } : {}) }));

export function seed(now = Date.now()) {
  const at = (days, hour, minute) => {
    const d = new Date(now - days * DAY);
    d.setHours(hour, minute, 0, 0);
    return d.getTime();
  };

  /* 1. 처음 열리는 프로젝트 */
  const first = rows([
    [
      "r1",
      "매주 반찬을 보내 주는 정기배송 주문을 홈페이지로 받고 싶어요.",
      "고객",
    ],
    [
      "r2",
      "손님이 2인·4인 세트를 고르고 배송 요일을 정할 수 있어야 해요.",
      "고객",
    ],
    ["r3", "결제는 카드로 매주 자동으로 되면 좋겠어요.", "고객"],
    ["r4", "이번 주만 건너뛰기를 손님이 직접 할 수 있게 해 주세요.", "고객"],
  ]);
  const second = [
    ...first,
    ...rows([
      [
        "r5",
        "배송 이틀 전 오후 6시가 지나면 그 주 주문은 못 바꾸게 막아야 해요.",
        "고객",
      ],
      ["r6", "손님 대부분이 휴대폰으로 보는 50대예요.", "고객"],
    ]),
  ];
  const latest = [
    ...second,
    ...rows([
      [
        "r7",
        "주문이 들어오면 관리자 화면에서 요일별로 몇 세트인지 한눈에 보고 싶어요.",
        "고객",
      ],
      ["r8", "배송 전날 문자로 알려 주면 좋겠어요.", "고객"],
      [
        "r9",
        "알레르기 재료를 미리 적어 두면 그 반찬은 빼 주고 싶어요.",
        "고객",
      ],
      ["r10", "앱은 나중에 생각할게요. 3월 둘째 주에 열고 싶어요.", "고객"],
    ]),
  ];
  const v1 = {
    request: first,
    spec: spec(
      "a",
      `
# 목적 @r1
- 배경: 전화와 메모로 받던 정기배송 주문을 홈페이지에서 받는다
- 쓰는 사람: 손님, 가게 주인
# 기능 명세
## 상품과 옵션 선택 @r2
- 입력: 2인 또는 4인 세트, 배송 요일
- 결과: 고른 세트와 한 주 금액
- 예외: 요일을 고르지 않으면 다음으로 넘어가지 않는다
## 결제 @r3
- 입력: 카드 정보
- 결과: 매주 결제한 내역
- 예외: 결제에 실패하면 문구로 알린다
# 화면 흐름
1. 세트와 배송 요일을 고른다
2. 받을 곳을 적고 카드를 등록한다
3. 다음 배송일을 확인한다
# 미정 사항
- 건너뛰기를 언제까지 받을지
- 배송할 수 있는 동네와 배송비`,
    ),
    tests: tests("ta", [
      [
        "대기",
        "2인 세트에서 4인 세트로 바꾼다",
        "금액이 바로 바뀐다",
        "",
        "r2",
      ],
      [
        "대기",
        "정상 카드로 첫 주 결제를 한다",
        "화면 금액과 승인 금액이 같다",
        "",
        "r3",
      ],
    ]),
  };
  const v2 = {
    request: second,
    spec: spec(
      "b",
      `
# 목적 @r1
- 배경: 전화와 메모로 받던 정기배송 주문을 홈페이지에서 받는다
- 쓰는 사람: 손님, 가게 주인
- 성공 기준: 손님이 전화하지 않고도 주문을 바꿀 수 있다
# 기능 명세
## 상품과 옵션 선택 @r2
- 입력: 2인 또는 4인 세트, 배송 요일
- 결과: 고른 세트와 한 주 금액
- 예외: 요일을 고르지 않으면 다음으로 넘어가지 않는다
## 결제 @r3
- 입력: 카드 정보
- 결과: 매주 결제한 내역과 다음 결제일
- 예외: 결제에 실패하면 이유를 알리고 하루 뒤 한 번 더 시도한다
## 정기 이용 관리 @r4,r5
- 입력: 쉬고 싶은 주
- 결과: 바뀐 배송 일정
- 예외: 배송 이틀 전 오후 6시가 지나면 바꿀 수 없다고 알린다
# 화면 흐름
1. 세트와 배송 요일을 고른다
2. 받을 곳을 적고 카드를 등록한다
3. 다음 배송일을 확인한다
4. 쉬고 싶은 주가 있으면 건너뛴다
# 지켜야 할 조건 @r6
- 쓰는 환경: 휴대폰으로 보는 50대 손님이 많아 글자와 단추를 크게 한다
# 미정 사항
- 배송할 수 있는 동네와 배송비`,
    ),
    tests: tests("tb", [
      [
        "통과",
        "2인 세트에서 4인 세트로 바꾼다",
        "금액이 바로 바뀐다",
        "시안에서 확인",
        "r2",
      ],
      [
        "대기",
        "정상 카드로 첫 주 결제를 한다",
        "화면 금액과 승인 금액이 같다",
        "",
        "r3",
      ],
      [
        "실패",
        "배송 이틀 전 오후 6시 1분에 건너뛰기를 누른다",
        "바꿀 수 없다는 안내와 다음 가능한 주가 보인다",
        "안내는 나오는데 다음 주가 안 보여요",
        "r5",
      ],
      [
        "대기",
        "폭 360px 휴대폰에서 주문을 끝까지 해 본다",
        "글자와 단추가 잘리지 않는다",
        "",
        "r6",
      ],
    ]),
  };
  const banchan = {
    id: "banchan",
    name: "두루미반찬 정기배송 홈페이지",
    client: "두루미반찬 윤 사장님",
    archived: false,
    versions: [
      {
        id: "b2",
        no: 2,
        stamp: at(2, 17, 20),
        note: "건너뛰기 마감 시각과 휴대폰 조건을 더함",
        ...v2,
      },
      { id: "b1", no: 1, stamp: at(6, 11, 5), note: "첫 상담 뒤 정리", ...v1 },
    ],
    base: { ...v2, request: latest },
  };

  /* 2. 요구사항만 받은 프로젝트 */
  const repair = {
    id: "repair",
    name: "한결수선 접수 페이지",
    client: "한결수선 오 실장님",
    archived: false,
    versions: [],
    base: {
      request: rows([
        ["s1", "옷 수선 접수를 받는 간단한 페이지가 필요해요.", "고객"],
        [
          "s2",
          "고칠 곳을 사진으로 찍어 올리면 견적을 답해 드리고 싶어요.",
          "고객",
        ],
        ["s3", "하루 접수는 최대 20건까지만 받을게요.", "고객"],
        ["s4", "직원 두 명이 같이 봐야 해요.", "고객"],
        ["s5", "택배로도 받을지는 아직 고민 중이에요.", "고객"],
      ]),
      spec: [],
      tests: [],
    },
  };

  /* 3. 검수까지 끝난 프로젝트 */
  const farmSpec = {
    request: rows([
      ["f1", "딸기 따기 체험 예약을 홈페이지에서 받고 싶어요."],
      ["f2", "한 시간에 최대 24명까지만 받아요."],
      ["f3", "비가 오면 예약한 분들께 문자를 보내야 해요."],
    ]),
    spec: spec(
      "f",
      `
# 목적 @f1
- 배경: 딸기 따기 체험 예약을 홈페이지에서 받는다
- 쓰는 사람: 체험 손님, 농장 직원
# 기능 명세
## 예약 @f1,f2
- 입력: 날짜, 시간, 인원
- 결과: 예약 번호와 준비물 안내
- 예외: 한 시간에 24명이 차면 그 시간을 고를 수 없다
## 알림 보내기 @f3
- 입력: 날짜와 안내 문구
- 결과: 예약한 사람에게 보낸 기록
- 예외: 발송에 실패한 연락처를 따로 보여 준다
# 제외 범위
- 온라인 결제는 받지 않는다`,
    ),
    tests: tests("tf", [
      [
        "통과",
        "24명이 찬 시간을 고른다",
        "고를 수 없고 가까운 빈 시간이 보인다",
        "",
        "f2",
      ],
      [
        "통과",
        "비 오는 날 안내 문자를 보낸다",
        "예약한 사람에게 한 번만 간다",
        "직원 번호로 시험",
        "f3",
      ],
      [
        "통과",
        "휴대폰에서 예약을 끝까지 해 본다",
        "예약 번호가 보인다",
        "",
        "f1",
      ],
    ]),
  };
  const farm = {
    id: "farm",
    name: "푸른들농장 체험 예약",
    client: "푸른들농장 한 대표님",
    archived: false,
    versions: [
      {
        id: "f1v",
        no: 1,
        stamp: at(19, 15, 40),
        note: "납품 확인본",
        ...farmSpec,
      },
    ],
    base: farmSpec,
  };
  const old = {
    id: "studio",
    name: "작은방 사진관 소개 페이지",
    client: "작은방 사진관",
    archived: true,
    versions: [],
    base: {
      request: rows([["o1", "사진관 소개와 오시는 길만 있으면 돼요."]]),
      spec: [],
      tests: [],
    },
  };

  const items = [banchan, repair, farm, old].map((x) => ({
    ...x,
    draft: { request: x.base.request, spec: x.base.spec, tests: x.base.tests },
  }));
  // 저장본과 편집본이 같은 배열을 나눠 쓰지 않도록 글로 바꿨다가 다시 읽는다.
  const state = {
    v: 1,
    items,
    ui: {
      view: "detail",
      id: "banchan",
      tab: "spec",
      review: false,
      preview: false,
      q: "",
      archived: false,
      version: null,
      withRequest: false,
      withTests: true,
      cmp: null,
      form: { name: "", request: "" },
      guest: { what: "", must: "", refer: "", when: "" },
      sent: null,
    },
  };
  return JSON.parse(JSON.stringify(state));
}
