/* 체험판 가상 데이터. 고객사, 주소, 금액은 모두 지어낸 것이고 .example 주소는 실제로 접속되지 않아요. */
(() => {
  "use strict";
  const HOUR = 3600000;
  const DAY = 24 * HOUR;
  const pad = (n) => String(n).padStart(2, "0");
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const AGENCY = "초록등대 웹스튜디오";

  // now: 이번 달 요청 [내용, 종류, 추가 비용, 완료 여부, 요청한 곳]
  // pool: 지난달 완료 작업 재료
  // down: 지난 장애 [며칠 전, 시작 시각, 이어진 시간, 응답 코드]
  const CLIENTS = [
    {
      id: "stay", name: "달무리 스테이", url: "https://dalmuri-stay.example", limit: 4, price: 180000,
      began: 17, end: 208, ms: 420, sim: "error", down: [[0, -1, 2, 503], [41, 3, 2, 503]],
      now: [
        ["자동 점검: 응답 오류 503 확인", "장애", 0, false, "자동 점검"],
        ["연말 객실 요금표 교체", "콘텐츠", 0, true, "예약 담당"],
        ["바비큐장 이용 안내 문구 수정", "수정", 0, true, "예약 담당"],
        ["예약 달력에 연박 할인 표시 추가", "개발", 220000, true, "대표"],
        ["객실 사진 12장 교체", "콘텐츠", 0, false, "예약 담당"],
      ],
      pool: [["성수기 요금 안내 배너 교체", "콘텐츠", 0], ["예약 확인 문자 문구 수정", "수정", 0], ["오시는 길 지도 이미지 교체", "콘텐츠", 0], ["취소 규정 페이지 추가", "개발", 88000], ["보안 인증서 갱신 확인", "보안", 0]],
    },
    {
      id: "dental", name: "온기담은 치과", url: "https://ongidam-dental.example", limit: 5, price: 220000,
      began: 26, end: 341, ms: 310, sim: "ok", down: [[63, 2, 1, 0]],
      now: [
        ["의료진 소개 사진 교체", "콘텐츠", 0, true, "원무과"],
        ["연말 휴진 안내 팝업 등록", "콘텐츠", 0, true, "원무과"],
        ["진료 시간표 모바일 줄바꿈 수정", "수정", 0, true, "원무과"],
        ["신년 진료 일정 팝업 등록", "콘텐츠", 0, false, "원무과"],
      ],
      pool: [["휴진 안내 팝업 등록", "콘텐츠", 0], ["진료 과목 설명 문구 수정", "수정", 0], ["상담 신청 양식 항목 추가", "개발", 110000], ["관리자 비밀번호 정책 점검", "보안", 0], ["주차 안내 이미지 교체", "콘텐츠", 0]],
    },
    {
      id: "table", name: "목요일의 식탁", url: "https://thursday-table.example", limit: 5, price: 350000,
      began: 11, end: 24, ms: 980, sim: "slow", down: [[12, 20, 1, 502], [77, 11, 2, 500]],
      now: [
        ["연말 선물 세트 기획전 페이지 제작", "개발", 330000, true, "마케팅팀"],
        ["메인 배너 3종 교체", "콘텐츠", 0, true, "마케팅팀"],
        ["품절 상품 표시 문구 수정", "수정", 0, true, "운영팀"],
        ["배송 마감 시간 안내 추가", "콘텐츠", 0, true, "운영팀"],
        ["상품 후기 사진 크기 최적화", "수정", 0, true, "운영팀"],
        ["쿠폰 적용 안내 문구 수정", "수정", 0, true, "마케팅팀"],
        ["설 연휴 배송 일정 공지", "콘텐츠", 0, true, "운영팀"],
        ["첫 화면 응답이 느린 원인 확인", "장애", 0, false, "운영팀"],
        ["새해 정기구독 안내 페이지 추가", "개발", 275000, false, "마케팅팀"],
      ],
      pool: [["기획전 배너 교체", "콘텐츠", 0], ["상품 상세 이미지 교체", "콘텐츠", 0], ["장바구니 할인 문구 수정", "수정", 0], ["정기 배송 안내 페이지 제작", "개발", 242000], ["결제 모듈 버전 점검", "보안", 0], ["검색 결과 정렬 추가", "개발", 165000]],
    },
    {
      id: "book", name: "고래서점", url: "https://gorae-books.example", limit: 2, price: 90000,
      began: 8, end: 126, ms: 260, sim: "ok", down: [],
      now: [
        ["12월 북토크 신청 페이지 등록", "콘텐츠", 0, true, "점장"],
        ["영업 시간 변경 반영", "수정", 0, true, "점장"],
        ["1월 추천 도서 목록 교체", "콘텐츠", 0, false, "점장"],
      ],
      pool: [["추천 도서 목록 교체", "콘텐츠", 0], ["북토크 신청 페이지 등록", "콘텐츠", 0], ["푸터 안내 문구 수정", "수정", 0]],
    },
    {
      id: "tax", name: "한결나무 세무회계", url: "https://hangyeol-namu-tax.example", limit: 3, price: 130000,
      began: 34, end: 9, ms: 230, sim: "ok", down: [],
      now: [
        ["연말정산 안내 게시글 등록", "콘텐츠", 0, true, "사무장"],
        ["상담 신청 알림 메일 주소 변경", "수정", 0, true, "사무장"],
        ["부가세 신고 일정표 교체", "콘텐츠", 0, false, "사무장"],
      ],
      pool: [["신고 일정표 교체", "콘텐츠", 0], ["세무 상담 신청 양식 점검", "수정", 0], ["자료실 게시판 권한 수정", "보안", 0], ["업종별 상담 페이지 추가", "개발", 132000]],
    },
    {
      id: "camp", name: "솔밭너머 캠핑장", url: "https://solbat-camp.example", limit: 3, price: 120000,
      began: 5, end: 160, ms: 540, sim: "ok", down: [[29, 1, 3, 0]],
      now: [
        ["동계 이용 수칙 게시", "콘텐츠", 0, true, "관리실"],
        ["사이트 배치도 이미지 교체", "콘텐츠", 0, true, "관리실"],
        ["장작 추가 구매 항목 넣기", "개발", 77000, true, "관리실"],
        ["예약 확인 화면 글자 크기 조정", "수정", 0, false, "관리실"],
      ],
      pool: [["예약 마감일 안내 수정", "수정", 0], ["단풍철 공지 등록", "콘텐츠", 0], ["계절 배경 사진 교체", "콘텐츠", 0], ["예약 취소 버튼 추가", "개발", 99000]],
    },
    {
      id: "arch", name: "이음새 건축사무소", url: "https://ieumsae-arch.example", limit: 2, price: 100000,
      began: 14, end: 292, ms: 690, sim: "ok", down: [],
      now: [
        ["준공 사례 2건 등록", "콘텐츠", 0, true, "디자인팀"],
        ["포트폴리오 영문 설명 추가", "콘텐츠", 55000, false, "디자인팀"],
      ],
      pool: [["준공 사례 등록", "콘텐츠", 0], ["수상 내역 추가", "콘텐츠", 0], ["이미지 확대 보기 오류 수정", "수정", 0], ["사례 분류 필터 추가", "개발", 154000]],
    },
    {
      id: "ballet", name: "나래깃 발레학원", url: "https://naraegit-ballet.example", limit: 3, price: 110000,
      began: 21, end: 75, ms: 380, sim: "ok", down: [[52, 14, 1, 500]],
      now: [
        ["겨울방학 특강 시간표 등록", "콘텐츠", 0, true, "원장"],
        ["정기 공연 사진첩 추가", "콘텐츠", 0, false, "원장"],
        ["체험 수업 신청 양식 문구 수정", "수정", 0, true, "원장"],
      ],
      pool: [["반별 시간표 교체", "콘텐츠", 0], ["체험 수업 신청 양식 점검", "수정", 0], ["공연 안내 페이지 추가", "개발", 88000], ["강사 소개 문구 수정", "수정", 0]],
    },
    {
      id: "pottery", name: "옛길 도예공방", url: "https://yetgil-pottery.example", limit: 1, price: 60000,
      began: 19, end: -38, ms: 450, sim: "ok", down: [], archived: true, now: [],
      pool: [["수업 일정표 교체", "콘텐츠", 0], ["작품 사진 교체", "콘텐츠", 0]],
    },
  ];

  // 같은 시각에는 늘 같은 값이 나오는 난수
  function noise(seed) {
    let t = (seed + 0x6d2b79f5) | 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  window.careSeed = () => {
    const now = new Date();
    const todayDay = now.getDate();
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const hour = Math.floor(now / HOUR) * HOUR;
    const first = +new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const clients = CLIENTS.map((c, n) => {
      const start = iso(new Date(now.getFullYear(), now.getMonth() - c.began, 1 + ((n * 7) % 24)));
      const end = iso(new Date(+new Date(now.getFullYear(), now.getMonth(), todayDay + c.end)));
      let seq = 0;
      const job = ([title, kind, fee, done = true, who = ""], date) => ({
        id: `${c.id}-${++seq}`, title, kind, fee, done, who, date,
        ...(who === "자동 점검" ? { auto: true } : {}),
      });
      const events = c.now.map((j, i) => {
        const part = (i + 1) / (c.now.length + 1);
        const day = j[4] === "자동 점검" ? todayDay
          : j[3] ? 1 + Math.floor(part * (todayDay - 1))
          : Math.min(lastDay, todayDay + (i % 3));
        return job(j, iso(new Date(now.getFullYear(), now.getMonth(), day)));
      });
      for (let back = 1; back <= 5; back++) {
        const many = c.pool.length - ((back + n) % 3 === 0 ? 2 : (back + n) % 2);
        for (let i = 0; i < Math.max(1, many); i++) {
          const pick = c.pool[(i + back) % c.pool.length];
          const date = iso(new Date(now.getFullYear(), now.getMonth() - back, 3 + ((i * 6 + n * 2 + back) % 25)));
          if (date >= start && date <= end) events.push(job(pick, date));
        }
      }

      // 한 시간에 한 번 점검한 기록을 만들고 날짜별로 묶는다.
      const today = +new Date(now.getFullYear(), now.getMonth(), todayDay);
      const outages = c.down.map(([ago, at, hours, code]) => {
        const from = ago === 0 ? hour + at * HOUR : today - ago * DAY + at * HOUR;
        return { from, to: from + hours * HOUR, code };
      });
      const days = {};
      const log = [];
      const until = c.archived ? today + c.end * DAY : hour;
      const slowFrom = c.sim === "slow" ? hour - 5 * HOUR : Infinity;
      for (let t = Math.max(first, +new Date(start + "T00:00")); t <= until; t += HOUR) {
        const r = noise(t / HOUR + n * 7919);
        const out = outages.find((o) => t >= o.from && t < o.to);
        const busy = 1 + 0.22 * Math.sin(((new Date(t).getHours() - 8) / 24) * 2 * Math.PI);
        const ms = out ? (out.code ? 240 : 6000)
          : t >= slowFrom ? Math.round(1650 + r * 700)
          : Math.round(c.ms * busy * (0.82 + r * 0.36));
        const code = out ? out.code : 200;
        const day = (days[iso(new Date(t))] ||= [0, 0, 0, 0]);
        day[0]++;
        if (!code || code >= 400) day[1]++;
        else {
          if (ms >= 1500) day[2]++;
          day[3] += ms;
        }
        log.push([t, code, ms]);
      }
      return {
        id: c.id, name: c.name, agency: AGENCY, url: c.url, limit: c.limit, price: c.price,
        start, end, archived: !!c.archived, base: c.ms, sim: c.sim, events, days, log: log.slice(-48),
      };
    });

    const month = iso(now).slice(0, 7);
    return {
      v: 1,
      clients,
      auto: true,
      month,
      view: "home",
      id: "stay",
      waiting: true,
      notes: {
        [`stay:${month}`]: "예약 달력에 연박 할인이 바로 보이도록 바꿨어요. 이달 확인한 서버 오류는 원인을 찾아 다음 보고서에 정리해 드릴게요.",
        [`table:${month}`]: "선물 세트 기획전 방문이 늘어 첫 화면 응답이 느려졌어요. 이미지 용량을 줄이는 작업을 먼저 진행하고 있어요.",
      },
      sent: { [`book:${month}`]: iso(now) },
    };
  };
})();
