// 체험판 첫 자료. 사람, 회사, 연락처는 모두 지어낸 것이다.
const DAY = 86400000

// 며칠 전 몇 시(한국 시간)를 ISO 문자열로 만든다.
function ago(days, time) {
  const [hour, minute] = time.split(':').map(Number)
  const kst = Date.now() + 9 * 3600000
  const midnight = kst - (kst % DAY) - 9 * 3600000
  return new Date(midnight - days * DAY + hour * 3600000 + minute * 60000).toISOString()
}
const log = (at, by, kind, text = '') => ({ at, by, kind, text })

// '수정본 올리기'에서 파일 없이 써 볼 수 있는 시안
export const samples = {
  tokgyul: {
    image: 'assets/tokgyul-3.svg',
    note: '담기 버튼을 진하게 키우고 제로 가격, 상자 로고, 고객센터 번호를 고쳤어요'
  },
  blank: { image: 'assets/tokgyul-1.svg', name: '톡귤 첫 시안 살펴보기' }
}

export const seed = () => ({
  v: 1,
  role: 'worker',
  view: 'review',
  sel: 'tokgyul',
  drafts: {},
  memos: {},
  items: [
    {
      id: 'tokgyul',
      no: 'PR-1043',
      name: '톡귤 브랜드 홈페이지',
      client: '톡귤',
      people: { worker: '김하늘', client: '오지은' },
      archived: false,
      approved: null,
      share: { until: ago(-6, '18:00') },
      versions: [
        { image: 'assets/tokgyul-1.svg', note: '첫 시안이에요. 전체 구성부터 봐 주세요', at: ago(5, '11:05') },
        { image: 'assets/tokgyul-2.svg', note: '이름을 크게 키우고 맛마다 색을 나눴어요. 귤밭 그림도 새로 그렸어요', at: ago(2, '16:40') }
      ],
      events: [
        {
          id: 'e1', v: 1, left: 42, top: 9, state: 'done', by: 'client', at: ago(5, '14:12'),
          title: '제품 이름이 한눈에 안 들어와요. 톡귤 두 글자를 제일 크게 보여 주세요.',
          log: [log(ago(2, '16:44'), 'worker', 'done', '글자를 새로 그려서 화면 왼쪽을 꽉 채웠어요. 위쪽 로고도 같은 글자로 맞췄어요.')]
        },
        {
          id: 'e2', v: 1, left: 33, top: 40, state: 'done', by: 'client', at: ago(5, '14:15'),
          title: '세 가지 맛이 다 같은 색이라 구분이 안 돼요. 맛마다 색을 다르게 해 주세요.',
          log: [
            log(ago(4, '10:20'), 'worker', 'reply', '오리지널은 주황, 제로는 분홍, 청귤은 초록으로 나누면 어떨까요?'),
            log(ago(4, '10:52'), 'client', 'reply', '좋아요. 제로는 캔 바탕을 하얗게 해 주세요.'),
            log(ago(2, '16:47'), 'worker', 'done', '캔과 배경 색을 맛마다 나눴고, 제로는 흰 캔으로 바꿨어요.')
          ]
        },
        {
          id: 'e3', v: 1, left: 88, top: 14, state: 'done', by: 'client', at: ago(5, '14:21'),
          title: '캔이 조금 심심해요. 막 땄을 때처럼 시원한 느낌이 났으면 해요.',
          log: [
            log(ago(3, '15:30'), 'worker', 'done', '캔을 기울이고 귤 단면을 크게 넣었어요.'),
            log(ago(3, '17:02'), 'client', 'reopen', '귤은 좋은데 탄산 느낌이 아직 약해요. 기포를 넣어 주세요.'),
            log(ago(2, '16:50'), 'worker', 'done', '캔 둘레에 하얀 기포를 더했어요.')
          ]
        },
        {
          id: 'e4', v: 2, left: 23, top: 24, state: 'doing', by: 'client', at: ago(1, '10:08'),
          title: '한 상자 담기 버튼이 배경에 묻혀요. 더 진하고 크게 해 주세요.',
          log: [log(ago(1, '11:35'), 'worker', 'doing', '로고와 같은 짙은 초록으로 바꿔 볼게요.')]
        },
        {
          id: 'e5', v: 2, left: 62, top: 54, state: 'open', by: 'client', at: ago(1, '10:11'),
          title: '제로는 2,100원이에요. 가격을 바꿔 주세요.',
          log: []
        },
        {
          id: 'e6', v: 2, left: 34, top: 71, state: 'open', by: 'client', at: ago(1, '10:15'),
          title: '귤 상자에도 우리 로고가 있으면 좋겠어요. 노란 종이 라벨 느낌으로요.',
          log: [log(ago(1, '11:40'), 'worker', 'reply', '상자 앞면 가운데에 붙이면 될까요?'), log(ago(1, '13:05'), 'client', 'reply', '네, 가운데가 좋아요.')]
        },
        {
          id: 'e7', v: 2, left: 43, top: 96, state: 'open', by: 'client', at: ago(1, '10:19'),
          title: '고객센터 번호가 예전 번호예요. 070-0000-0000으로 바꿔 주세요.',
          log: []
        }
      ]
    },
    {
      id: 'chosaengdal',
      no: 'PR-1042',
      name: '초승달서재 낭독회 안내',
      client: '초승달서재',
      people: { worker: '김하늘', client: '문가람' },
      archived: false,
      approved: null,
      share: { until: ago(-4, '18:00') },
      versions: [{ image: 'assets/chosaengdal.svg', note: '책등이 밤거리 건물로 보이게 그렸어요', at: ago(3, '13:20') }],
      events: [
        {
          id: 'c1', v: 1, left: 90, top: 77, state: 'done', by: 'client', at: ago(3, '19:02'),
          title: '남은 자리 수를 빨간 글씨로 눈에 띄게 해 주세요.',
          log: [log(ago(1, '09:45'), 'worker', 'done', '세 줄 모두 빨간 글씨로 바꿨어요.')]
        },
        {
          id: 'c2', v: 1, left: 29, top: 89, state: 'done', by: 'client', at: ago(3, '19:06'),
          title: '참가비가 없다는 말을 버튼 옆에 적어 주세요.',
          log: [log(ago(1, '09:48'), 'worker', 'done', '예약 버튼 오른쪽에 적었어요.')]
        }
      ]
    },
    {
      id: 'dunggeunheuk',
      no: 'PR-1038',
      name: '둥근흙 물레 수업 안내',
      client: '둥근흙',
      people: { worker: '김하늘', client: '배온유' },
      archived: false,
      approved: { at: ago(8, '15:26'), v: 1 },
      share: { until: ago(-1, '18:00') },
      versions: [{ image: 'assets/dunggeunheuk.svg', note: '수업 세 가지를 바로 고를 수 있게 놓았어요', at: ago(11, '10:30') }],
      events: [
        {
          id: 'd1', v: 1, left: 96, top: 73, state: 'done', by: 'client', at: ago(10, '16:10'),
          title: '꽃병 수업은 82,000원으로 적어 주세요.',
          log: [log(ago(9, '11:12'), 'worker', 'done', '가격을 82,000원으로 고쳤어요.')]
        }
      ]
    }
  ]
})
