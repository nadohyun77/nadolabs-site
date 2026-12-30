// 가상 고객 자료. 이름, 주소, 금액 모두 지어낸 예시다. 날짜는 여는 날에 맞춰 계산한다.
(() => {
  "use strict";
  globalThis.HandoffSeed = () => {
    const now = Date.now();
    const ago = (days, hours = 0) =>
      new Date(now - days * 86400000 - hours * 3600000).toISOString();
    const day = (n) => new Date(now + n * 86400000).toLocaleDateString("sv-SE");
    let seq = 0;
    const log = (...rows) =>
      rows.map(([stamp, title]) => ({ id: "seed-" + ++seq, stamp, title }));
    const base = {
      memo: "",
      archived: false,
      applies: [],
      tasks: {},
      quote: null,
      quoteHistory: [],
      contract: null,
      link: null,
    };
    const items = [
      {
        ...base,
        id: "sodam",
        no: 7,
        name: "소담도자기 공방",
        status: "계약 확정",
        memo: "공방 수업 예약을 받는 홈페이지예요. 제작 업체 담당자가 퇴사하면서 수정 요청에 답이 없었대요.",
        applies: [
          {
            stamp: ago(12, 3),
            url: "sodam-pottery.example",
            situation: "제작 업체와 연락이 안 돼요",
            access: ["없음", "있음", "있음", "없음", "있음"],
            want: "수업 시간표를 직접 고치고 싶은데 관리자 화면에 들어갈 수 없어요. 예약 확인 메일도 지난달부터 오지 않아요.",
          },
        ],
        tasks: { 1: ago(2, 5), 4: ago(2, 4), 2: ago(1, 2) },
        quote: {
          stamp: ago(8),
          lines: [
            { name: "권한 이전과 계정 정리", amount: 450000 },
            { name: "소스·데이터 백업과 복원 확인", amount: 380000 },
            { name: "예약 확인 메일 복구", amount: 250000 },
          ],
          vat: "별도",
          billing: "한 번 결제",
          end: day(75),
          scope:
            "포함: 도메인과 호스팅 명의 확인, 백업본 1부 전달, 관리자 계정 새로 만들기, 메일 발송 복구\n제외: 디자인 개편, 새 기능 개발\n지급 조건: 계약할 때 50%, 인수를 마친 뒤 50%",
        },
        contract: { stamp: ago(5), proof: "견적서에 서명해 방문 때 전달" },
        events: log(
          [ago(1, 2), "인계 확인 3/5: 소스·데이터 백업 넘겨받음"],
          [
            ago(1, 3),
            "[작업] 백업본을 시험 서버에서 열어 수업 예약 214건이 그대로 보이는지 확인했어요.",
          ],
          [ago(2, 4), "인계 확인 2/5: 외부 서비스 넘겨받음"],
          [ago(2, 5), "인계 확인 1/5: 호스팅·서버 넘겨받음"],
          [
            ago(3, 1),
            "[고객 연락] 도메인이 이전 업체 명의로 되어 있어요. 업체 대표가 이번 주 안에 명의를 옮겨 주기로 했어요.",
          ],
          [ago(5), "계약 확정"],
          [ago(5), "[계약] 고객 동의 확인: 견적서에 서명해 방문 때 전달"],
          [ago(8), "견적 작성"],
          [ago(11), "인수 점검"],
          [
            ago(12, 3),
            "[고객 신청] 수업 시간표를 직접 고치고 싶은데 관리자 화면에 들어갈 수 없어요. 예약 확인 메일도 지난달부터 오지 않아요.",
          ],
          [ago(13), "접수"],
        ),
      },
      {
        ...base,
        id: "garam",
        no: 9,
        name: "가람목공소",
        status: "접수",
        link: ago(-6),
        applies: [
          {
            stamp: ago(0, 2),
            url: "garam-wood.example",
            situation: "담당자가 바뀌었어요",
            access: ["없음", "모름", "없음", "있음", "모름"],
            want: "홈페이지를 관리하던 직원이 그만뒀어요. 주문 제작 문의가 어디로 가는지부터 알고 싶고, 작업 사진도 새로 올리고 싶어요.",
          },
        ],
        events: log(
          [
            ago(0, 2),
            "[고객 신청] 홈페이지를 관리하던 직원이 그만뒀어요. 주문 제작 문의가 어디로 가는지부터 알고 싶고, 작업 사진도 새로 올리고 싶어요.",
          ],
          [ago(1), "접수"],
        ),
      },
      {
        ...base,
        id: "haneul",
        no: 10,
        name: "하늘숲 글램핑",
        status: "접수",
        link: ago(-7),
        memo: "성수기 전에 관리 업체를 바꾸고 싶다고 전화로 문의했어요. 신청서를 기다리는 중이에요.",
        events: log(
          [ago(0, 1), "[고객 연락] 신청서에 적을 내용을 전화로 안내했어요."],
          [ago(0, 1), "접수"],
        ),
      },
      {
        ...base,
        id: "neuti",
        no: 8,
        name: "느티나무 영어교실",
        status: "인수 점검",
        memo: "학부모 공지 게시판이 가장 중요해요. 방학 전에 넘겨받고 싶다고 해요.",
        applies: [
          {
            stamp: ago(4),
            url: "neuti-english.example",
            situation: "관리 업체를 옮기고 싶어요",
            access: ["있음", "없음", "모름", "있음", "모름"],
            want: "공지 하나 고치는 데 일주일씩 걸려요. 공지와 시간표는 저희가 직접 고칠 수 있으면 좋겠어요.",
          },
        ],
        tasks: { 0: ago(1, 6) },
        events: log(
          [ago(1, 6), "인계 확인 1/5: 도메인 넘겨받음"],
          [
            ago(2),
            "[작업] 게시판 자료 1,320건을 확인했어요. 첨부 파일은 따로 옮겨야 해요.",
          ],
          [ago(3), "인수 점검"],
          [
            ago(4),
            "[고객 신청] 공지 하나 고치는 데 일주일씩 걸려요. 공지와 시간표는 저희가 직접 고칠 수 있으면 좋겠어요.",
          ],
          [ago(5), "접수"],
        ),
      },
      {
        ...base,
        id: "motungi",
        no: 6,
        name: "모퉁이책방",
        status: "견적 작성",
        applies: [
          {
            stamp: ago(9),
            url: "corner-books.example",
            situation: "그 밖의 사정이 있어요",
            access: ["있음", "있음", "없음", "있음", "없음"],
            want: "지인이 만들어 준 홈페이지예요. 북토크 신청을 받다가 자주 멈춰서 제대로 관리받고 싶어요.",
          },
        ],
        quote: {
          stamp: ago(1),
          lines: [
            { name: "홈페이지 인수와 백업", amount: 600000 },
            { name: "북토크 신청 오류 수정", amount: 350000 },
            { name: "보안 업데이트와 점검", amount: 200000 },
          ],
          vat: "별도",
          billing: "한 번 결제",
          end: day(60),
          scope:
            "포함: 권한 이전, 백업, 신청서 오류 수정, 보안 업데이트\n제외: 온라인 결제 붙이기, 책 소개 글 입력\n지급 조건: 계약할 때 50%, 인수를 마친 뒤 50%",
        },
        quoteHistory: [
          {
            stamp: ago(3),
            lines: [
              { name: "홈페이지 인수와 백업", amount: 600000 },
              { name: "북토크 신청 오류 수정", amount: 450000 },
              { name: "보안 업데이트와 점검", amount: 200000 },
            ],
            vat: "별도",
            billing: "한 번 결제",
            end: day(60),
            scope: "포함: 권한 이전, 백업, 신청서 새로 만들기, 보안 업데이트",
          },
        ],
        events: log(
          [ago(1), "견적 작성"],
          [
            ago(1, 1),
            "[고객 연락] 신청서는 새로 만들지 않고 오류만 고치기로 했어요.",
          ],
          [ago(3), "견적 작성"],
          [ago(7), "인수 점검"],
          [
            ago(9),
            "[고객 신청] 지인이 만들어 준 홈페이지예요. 북토크 신청을 받다가 자주 멈춰서 제대로 관리받고 싶어요.",
          ],
          [ago(10), "접수"],
        ),
      },
      {
        ...base,
        id: "bareun",
        no: 3,
        name: "바른걸음 필라테스",
        status: "운영 중",
        applies: [
          {
            stamp: ago(172),
            url: "bareun-pilates.example",
            situation: "관리 업체를 옮기고 싶어요",
            access: ["있음", "있음", "모름", "있음", "모름"],
            want: "2호점을 열면서 시간표를 지점별로 나눠야 해요. 매달 고칠 일이 있어 꾸준히 맡아 줄 곳을 찾고 있어요.",
          },
        ],
        memo: "두 지점의 시간표가 서로 달라요. 고칠 때 지점을 꼭 확인해 주세요.",
        tasks: {
          0: ago(160),
          1: ago(160),
          2: ago(159),
          3: ago(158),
          4: ago(158),
        },
        quote: {
          stamp: ago(168),
          lines: [{ name: "월 관리비", amount: 180000 }],
          vat: "별도",
          billing: "매월 결제",
          end: day(18),
          scope:
            "포함: 시간표와 공지 수정 월 6건, 매월 백업, 장애 대응\n제외: 새 화면 제작\n지급 조건: 매월 말일",
        },
        contract: { stamp: ago(165), proof: "이메일 답장으로 동의" },
        events: log(
          [ago(1, 4), "[작업] 2호점 저녁 시간표를 새해 시간표로 바꿨어요."],
          [
            ago(6),
            "[장애] 예약 화면이 12분 동안 열리지 않았어요. 서버 저장 공간을 비워 해결했어요.",
          ],
          [ago(9), "[고객 연락] 계약 연장을 함께 이야기하기로 했어요."],
          [ago(28), "[작업] 월간 백업을 마치고 복원까지 확인했어요."],
          [ago(157), "운영 중"],
          [ago(158), "인계 확인 5/5: 외부 서비스 넘겨받음"],
          [ago(165), "계약 확정"],
          [ago(165), "[계약] 고객 동의 확인: 이메일 답장으로 동의"],
          [ago(168), "견적 작성"],
          [ago(171), "인수 점검"],
          [
            ago(172),
            "[고객 신청] 2호점을 열면서 시간표를 지점별로 나눠야 해요. 매달 고칠 일이 있어 꾸준히 맡아 줄 곳을 찾고 있어요.",
          ],
          [ago(172), "접수"],
        ),
      },
      {
        ...base,
        id: "cheongun",
        no: 5,
        name: "청운정밀 부품",
        status: "운영 중",
        applies: [
          {
            stamp: ago(64),
            url: "cheongun-parts.example",
            situation: "담당자가 바뀌었어요",
            access: ["모름", "없음", "없음", "있음", "모름"],
            want: "거래처가 도면을 내려받지 못한다고 해요. 도면 화면부터 고치고 계속 관리받고 싶어요.",
          },
        ],
        memo: "거래처에 보내는 제품 도면 내려받기 화면이 있어요.",
        tasks: {
          0: ago(52),
          1: ago(52),
          2: ago(51),
          3: ago(50),
          4: ago(49),
        },
        quote: {
          stamp: ago(60),
          lines: [
            { name: "월 관리비", amount: 250000 },
            { name: "도면 저장 공간", amount: 40000 },
          ],
          vat: "별도",
          billing: "매월 결제",
          end: day(305),
          scope:
            "포함: 제품 정보 수정 월 10건, 매주 백업, 장애 대응\n제외: 도면 제작과 번역\n지급 조건: 매월 25일",
        },
        contract: { stamp: ago(56), proof: "서명한 계약서를 우편으로 받음" },
        events: log(
          [ago(3), "[작업] 새 제품 도면 14개를 올렸어요."],
          [ago(20), "[작업] 인증서를 갱신했어요."],
          [ago(48), "운영 중"],
          [ago(49), "인계 확인 5/5: 외부 서비스 넘겨받음"],
          [ago(56), "계약 확정"],
          [ago(56), "[계약] 고객 동의 확인: 서명한 계약서를 우편으로 받음"],
          [ago(60), "견적 작성"],
          [ago(63), "인수 점검"],
          [
            ago(64),
            "[고객 신청] 거래처가 도면을 내려받지 못한다고 해요. 도면 화면부터 고치고 계속 관리받고 싶어요.",
          ],
          [ago(64), "접수"],
        ),
      },
      {
        ...base,
        id: "areum",
        no: 2,
        name: "아름드리 꽃집",
        status: "종료",
        applies: [
          {
            stamp: ago(245),
            url: "areum-flower.example",
            situation: "제작 업체와 연락이 안 돼요",
            access: ["있음", "없음", "없음", "모름", "모름"],
            want: "계절마다 상품 사진을 바꿔야 하는데 도와줄 곳이 없어요.",
          },
        ],
        memo: "새 쇼핑몰로 옮기면서 관리를 마쳤어요.",
        tasks: {
          0: ago(230),
          1: ago(230),
          2: ago(229),
          3: ago(229),
          4: ago(228),
        },
        quote: {
          stamp: ago(240),
          lines: [{ name: "월 관리비", amount: 120000 }],
          vat: "포함",
          billing: "매월 결제",
          end: day(-14),
          scope:
            "포함: 상품 사진 교체, 매월 백업\n제외: 상세 화면 제작\n지급 조건: 매월 말일",
        },
        contract: { stamp: ago(236), proof: "서명한 견적서를 받음" },
        events: log(
          [ago(14), "종료"],
          [ago(14), "[작업] 백업본과 계정 목록을 고객에게 돌려줬어요."],
          [ago(227), "운영 중"],
          [ago(236), "계약 확정"],
          [ago(240), "견적 작성"],
          [ago(244), "인수 점검"],
          [
            ago(245),
            "[고객 신청] 계절마다 상품 사진을 바꿔야 하는데 도와줄 곳이 없어요.",
          ],
          [ago(245), "접수"],
        ),
      },
      {
        ...base,
        id: "badang",
        no: 4,
        name: "바당 게스트하우스",
        status: "접수",
        archived: true,
        memo: "예약 플랫폼만 쓰기로 해서 진행하지 않았어요.",
        events: log(
          [ago(70), "[고객 연락] 홈페이지를 닫기로 했다고 연락받았어요."],
          [ago(75), "접수"],
        ),
      },
    ];
    return JSON.parse(
      JSON.stringify({
        version: 1,
        items,
        ui: { role: "staff", view: "list", id: "sodam", tab: "tasks" },
        drafts: {},
        supplier: {
          company: "예시웹관리소",
          owner: "김예시",
          number: "000-00-00000",
          contact: "help@example.com",
        },
        sent: {},
      }),
    );
  };
})();
