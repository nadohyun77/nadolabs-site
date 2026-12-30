// 핀리뷰 체험판: 시안 위에 요청을 남기고, 수정본을 비교하고, 고객 승인까지 받는다.
// 서버 없이 움직이며 상태는 demo.load / demo.save 한 덩어리로만 보관한다.
import { samples, seed } from './seed.js'

const LIMIT = 2_400_000 // 탭 저장 공간(글자 수). 사파리 한도에 맞췄다.
const IMAGE_MAX = 600_000 // 올린 이미지 한 장의 최대 글자 수
const SLICE = 1.2 // 확인서에서 긴 시안을 나누는 높이 비율(폭 = 1)
const ZOOMS = [[1, '맞춤'], [1.5, '1.5배'], [2, '2배']]
const STATES = { open: ['처리 전', 'todo'], doing: ['작업 중', 'doing'], done: ['처리 완료', 'ok'] }
const KINDS = { reply: '답글', doing: '작업 시작', done: '처리 완료', reopen: '다시 열기' }

const demo = window.demo
const app = document.getElementById('app')
const toastBox = document.getElementById('toast')
const images = new Map()
const broken = new Set()

/* 상태 */
const state = restore()
const ui = {
  event: null, tab: 'left', panel: 'requests', ver: 0, zoom: 1, compare: false, split: 50,
  hideDone: false, sheet: false, filter: 'active', query: '',
  form: blank(), error: '', field: '', drop: false, stamp: false
}
function blank() {
  return { mode: 'new', name: '', image: '', info: '', note: '', tall: false, work: 0, done: [] }
}
function usable(s) {
  return (
    s?.v === 1 && ['worker', 'client'].includes(s.role) && Array.isArray(s.items) &&
    s.items.every(x => x && typeof x.id === 'string' && Array.isArray(x.events) && x.versions?.length &&
      x.events.every(e => STATES[e?.state] && Array.isArray(e.log)))
  )
}
function restore() {
  const first = seed()
  let s
  try {
    s = demo ? demo.load(first) : first
  } catch {
    s = first
  }
  if (!usable(s)) s = first
  s.drafts ||= {}
  s.memos ||= {}
  if (!['list', 'review', 'doc'].includes(s.view)) s.view = 'review'
  return s
}
function persist() {
  clearTimeout(persist.timer)
  persist.timer = 0
  if (!demo) return true
  try {
    return demo.save(state) !== false
  } catch {
    return false
  }
}
// 글을 쓰는 동안에는 조금 모아서 저장한다.
function persistSoon() {
  clearTimeout(persist.timer)
  persist.timer = setTimeout(persist, 400)
}
// 저장 공간이 모자라면 바꾸기 전으로 되돌린다. 저장이 아예 막힌 브라우저면 화면에서만 이어 간다.
function commit(change) {
  const before = structuredClone(state.items)
  clearError()
  change()
  if (persist()) return true
  const after = state.items
  state.items = before
  if (persist()) {
    ui.error = '저장 공간이 부족해서 바꾸지 않았어요. 쓰지 않는 검수를 보관한 뒤 영구 삭제하고 다시 해 주세요.'
    return false
  }
  state.items = after
  return true
}

/* 도우미 */
const h = v =>
  String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const current = () => state.items.find(x => x.id === state.sel)
const isClient = () => state.role === 'client'
const locked = x => !!x.approved || x.archived
const left = x => x.events.filter(e => e.state !== 'done').length
const latest = x => x.versions.length
const shownVer = x => (ui.ver >= 1 && ui.ver <= latest(x) ? ui.ver : latest(x))
const key = (id = state.sel) => `${state.role}:${id}`
const draftOf = x => (locked(x) ? null : state.drafts[key(x.id)])
const newId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
const now = () => new Date().toISOString()
const fmt = new Intl.DateTimeFormat('ko-KR', {
  month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Seoul'
})
const when = v => (Number.isNaN(Date.parse(v)) ? '' : fmt.format(new Date(v)))
const time = v => `<time datetime="${h(v)}">${h(when(v))}</time>`
const used = () => JSON.stringify(state).length
const size = n => (n < 1e6 ? Math.max(1, Math.round(n / 1e3)) + 'KB' : (n / 1e6).toFixed(1) + 'MB')
const who = (x, by) => (by === 'worker' ? `${x.people.worker} 작업자` : `${x.people.client} 고객`)
const safeImage = src => /^(assets\/[\w-]+\.svg|data:image\/(png|jpeg|webp);base64,[\w+/=]+)$/.test(src)
const linked = text =>
  String(text ?? '')
    .split(/(https?:\/\/[^\s<>"']+)/)
    .map((part, i) => (i % 2 ? `<a href="${h(part)}" target="_blank" rel="noopener noreferrer">${h(part)}</a>` : h(part)))
    .join('')

const ICONS = {
  back: 'M15 5l-7 7 7 7', plus: 'M12 5v14M5 12h14', more: 'M5 12h.01M12 12h.01M19 12h.01',
  link: 'M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1',
  up: 'M12 19V6M6 11l6-6 6 6', compare: 'M12 3v18M4 6h4v12H4M20 6h-4v12h4', check: 'M5 12.500l4.500 4.500L19 7.500',
  down: 'M6 9l6 6 6-6', print: 'M7 9V4h10v5M7 17H4v-7h16v7h-3M7 14h10v6H7z'
}
const icon = name => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`
const button = (act, label, { id = '', cls = '', attr = '' } = {}) =>
  `<button type="button" class="btn ${cls}" data-act="${act}" data-id="${h(id)}" ${attr}>${label}</button>`
const choice = (act, options, on, label) =>
  `<div class="seg" role="group" aria-label="${label}">${options
    .map(([id, text]) => button(act, text, { id, attr: `aria-pressed="${String(on) === String(id)}"` }))
    .join('')}</div>`

function badge(x) {
  const [label, tone] = x.archived ? ['보관', 'mute'] : x.approved ? ['승인 완료', 'ok']
    : left(x) ? [`남은 요청 ${left(x)}건`, 'todo'] : x.events.length ? ['승인 대기', 'wait'] : ['요청 대기', 'mute']
  return `<span class="badge is-${tone}">${label}</span>`
}
const slot = (src, alt = '', extra = '') => `<span data-img="${h(src)}" data-alt="${h(alt)}" ${extra}></span>`

function imageOf(src) {
  if (!safeImage(src)) broken.add(src)
  else if (!images.has(src)) {
    const img = new Image()
    img.draggable = false
    img.addEventListener('error', () => {
      broken.add(src)
      images.delete(src)
      draw()
    })
    img.addEventListener('load', () => img.closest('.sheet')?.style.setProperty('--w', img.naturalWidth + 'px'))
    img.src = src
    images.set(src, img)
  }
  return images.get(src)
}

/* 그리기 */
function draw(focus) {
  const active = app.contains(document.activeElement) ? document.activeElement : null
  const mark = active && keyOf(active)
  const caret = active && 'selectionStart' in active && active.selectionStart != null ? [active.selectionStart, active.selectionEnd] : null
  const scrolls = new Map([...app.querySelectorAll('[data-keep]')].map(el => [el.dataset.keep, [el.scrollLeft, el.scrollTop]]))
  const box = document.createElement('div')
  if (!current() && ['review', 'doc'].includes(state.view)) state.view = 'list'
  if (isClient() && current() && !['review', 'doc'].includes(state.view)) state.view = 'review'
  box.className = `pr pr-${state.view} is-${state.role}`
  box.innerHTML = (state.view === 'review' && isClient() && !current().share ? closed : { list, create, review, doc }[state.view])()
  fill(box)
  app.replaceChildren(box)
  document.title = state.view === 'list' ? '검수 목록, 핀리뷰 체험판' : state.view === 'create' ? '시안 올리기, 핀리뷰 체험판' : `${current().name}, 핀리뷰 체험판`
  ui.drop = ui.stamp = false
  for (const el of app.querySelectorAll('[data-keep]')) {
    const pos = scrolls.get(el.dataset.keep)
    if (pos) [el.scrollLeft, el.scrollTop] = pos
  }
  if (state.view === 'list') search()
  if (focus) {
    const target = app.querySelector(focus)
    target?.focus({ preventScroll: true })
    if (target && !target.closest('.stage')) target.scrollIntoView({ block: 'nearest' })
  } else if (mark) {
    const again = [...app.querySelectorAll('button,input,textarea,summary,[tabindex]')].find(v => keyOf(v) === mark)
    ;(again || app.querySelector('[data-home]'))?.focus({ preventScroll: true })
    if (again && caret) again.setSelectionRange(...caret)
  }
}
const keyOf = el =>
  el.dataset.act ? `${el.dataset.act}|${el.dataset.id}` : el.dataset.keep ? `keep|${el.dataset.keep}` : el.name ? `${el.name}|${el.dataset.id || ''}` : ''

function fill(box) {
  for (const el of box.querySelectorAll('[data-img]')) {
    const { img: src, alt } = el.dataset
    const original = broken.has(src) ? null : imageOf(src)
    if (!original || broken.has(src)) {
      const small = el.closest('.thumb')
      el.outerHTML = `<span class="broken">${small ? '이미지 없음' : `이미지를 열 수 없어요. ${button('retry', '다시 불러오기', { id: src })}`}</span>`
      continue
    }
    const img = 'copy' in el.dataset ? original.cloneNode() : original
    img.alt = alt || ''
    img.style.top = el.dataset.top || ''
    if (img.naturalWidth) el.closest('.sheet')?.style.setProperty('--w', img.naturalWidth + 'px')
    el.replaceWith(img)
  }
}

const alertBox = () =>
  ui.error ? `<div class="alert" role="alert"><p>${h(ui.error)}</p>${button('dismiss', '닫기', { cls: 'is-quiet' })}</div>` : ''
const logo = '<span class="logo"><img src="assets/icon.svg" alt="" width="26" height="26"><b>핀리뷰</b></span>'
const roleSwitch = () => `<div class="role">${choice('role', [['worker', '작업자'], ['client', '고객']], state.role, '누구의 화면으로 볼까요')}</div>`

/* 검수 목록 */
function list() {
  const all = state.items
  const top = `<header class="top"><div class="top-in">${logo}<span class="grow"></span>${current() ? roleSwitch() : ''}</div></header>`
  if (!all.length)
    return `${top}<section class="page welcome">${alertBox()}<h1 data-home tabindex="-1">화면 위에 바로 짚어 주는 검수</h1>
      <p>웹 시안을 올리면 고객이 바꿀 곳을 눌러 요청을 남겨요. 요청을 모두 처리하면 승인을 받고 확인서를 뽑아요.</p>${button('create', '첫 검수 만들기', { cls: 'is-main' })}</section>`
  const groups = {
    active: ['진행 중', x => !x.archived && !x.approved],
    done: ['승인 완료', x => !x.archived && x.approved],
    archive: ['보관', x => x.archived]
  }
  const shown = all.filter(groups[ui.filter][1])
  return `${top}<section class="page">
    <div class="page-head"><h1 data-home tabindex="-1">검수 목록</h1>${button('create', icon('plus') + '새 검수', { cls: 'is-main' })}</div>
    ${alertBox()}
    <div class="filters">${choice('filter', Object.entries(groups).map(([k, [label, test]]) => [k, `${label} <b>${all.filter(test).length}</b>`]), ui.filter, '상태별로 보기')}
      <label class="search"><span class="sr">검수나 고객 이름 찾기</span><input type="search" name="query" value="${h(ui.query)}" placeholder="검수나 고객 이름 찾기" autocomplete="off"></label></div>
    <ul class="cards">${shown.map(x => `<li data-name="${h((x.name + ' ' + x.client).toLowerCase())}"><button type="button" class="card" data-act="open" data-id="${h(x.id)}">
        <span class="thumb">${slot(x.versions.at(-1).image, '', 'data-copy')}</span>
        <span class="card-text"><strong>${h(x.name)}</strong>${badge(x)}<small>${h(x.client)}, ${latest(x)}차 시안, 요청 ${x.events.length}건</small></span></button></li>`).join('')}</ul>
    <p class="none" data-none hidden></p>
    <p class="storage"><label>이 탭의 저장 공간 <progress max="${LIMIT}" value="${used()}"></progress></label> ${size(used())} / ${size(LIMIT)}</p></section>`
}
// 한글 조합이 끊기지 않게, 찾기는 다시 그리지 않고 카드만 숨긴다.
function search() {
  const none = app.querySelector('[data-none]')
  if (!none) return
  const q = ui.query.trim().toLowerCase()
  let count = 0
  for (const li of app.querySelectorAll('.cards > li')) {
    li.hidden = !li.dataset.name.includes(q)
    if (!li.hidden) count++
  }
  none.hidden = count > 0
  none.textContent = q ? '이 이름과 맞는 검수가 없어요.'
    : { active: '진행 중인 검수가 없어요.', done: '아직 승인받은 검수가 없어요.', archive: '보관한 검수가 없어요.' }[ui.filter]
}

/* 새 검수, 수정본 올리기 */
function create() {
  const f = ui.form
  const round = f.mode === 'round'
  const x = current()
  const rest = round ? x.events.map((e, i) => [e, i + 1]).filter(([e]) => e.state !== 'done') : []
  const bad = name => (ui.field === name ? 'aria-invalid="true"' : '')
  const title = round ? `${latest(x) + 1}차 수정본 올리기` : '새 검수'
  return `<header class="top"><div class="top-in">${button('back', icon('back') + (round ? '검수로' : '목록'), { cls: 'is-quiet' })}${logo}</div></header>
    <section class="page is-narrow"><h1 data-home tabindex="-1">${title}</h1>
    ${round ? `<p class="lead">${h(x.name)}</p>` : ''}${alertBox()}
    <form class="form" data-form="create" novalidate>
      ${round ? '' : `<label class="field">검수 이름<input name="name" value="${h(f.name)}" maxlength="100" placeholder="예: 메인 화면" autocomplete="off" ${bad('name')}></label>`}
      <div class="field"><span id="file-label">시안 이미지</span>
        <label class="drop ${f.image ? 'has-image' : ''}"><input type="file" name="file" class="sr" accept="image/png,image/jpeg,image/webp" aria-labelledby="file-label" aria-describedby="file-help">
        ${f.work ? '<span role="status">이미지를 준비하고 있어요.</span>'
          : f.image ? `<span class="preview">${slot(f.image, '올릴 시안 미리 보기', 'data-copy')}</span><span>${h(f.info)} <u>다른 이미지로 바꾸기</u></span>`
          : '<strong>이미지 고르기</strong><span>끌어다 놓거나 캡처한 화면을 붙여넣어도 돼요</span>'}</label>
        <div class="row between"><p id="file-help" class="help">PNG, JPG, WebP. 이미지는 이 탭 안에만 있고 어디에도 보내지 않아요.</p>
        ${f.image || !sampleFor() ? '' : button('sample', round ? '준비된 수정본 쓰기' : '예시 시안 쓰기')}</div>
        ${f.tall ? '<p class="help is-warn">세로로 긴 시안이에요. 두세 장으로 나눠 올리면 핀 위치가 더 정확해요.</p>' : ''}</div>
      ${round ? `<label class="field">무엇을 바꿨나요?<textarea name="note" rows="3" maxlength="300" placeholder="예: 버튼 색을 바꾸고 가격을 고쳤어요" ${bad('note')}>${h(f.note)}</textarea></label>
        ${rest.length ? `<fieldset class="field checks"><legend>이번에 처리한 요청</legend>${rest.map(([e, no]) => `<label><input type="checkbox" name="solved" value="${h(e.id)}" data-id="${h(e.id)}" ${f.done.includes(e.id) ? 'checked' : ''}><span class="no">${no}</span><span>${h(e.title)}</span></label>`).join('')}</fieldset>` : ''}` : ''}
      <div class="row"><button class="btn is-main">${round ? '수정본 올리기' : '검수 만들기'}</button>${button('back', '취소', { id: 'form' })}</div>
    </form></section>`
}
const sampleFor = () => {
  if (ui.form.mode === 'new') return samples.blank
  const s = samples[state.sel]
  return s && !current().versions.some(v => v.image === s.image) ? s : null
}

/* 검수 화면 */
// 같은 자리에 찍힌 핀은 뒤엣것을 옆으로 옮겨 번호가 가려지지 않게 한다.
function place(x, i, y = x.events[i].top) {
  const e = x.events[i]
  const n = x.events.slice(0, i).filter(v => v.left === e.left && v.top === e.top).length
  return `--x:${Number(e.left)}%;--y:${Number(y)}%;--n:${e.left > 80 ? -n : n}`
}
const flip = v => (v > 92 ? 'is-flip' : '')

function review() {
  const x = current()
  const lock = locked(x)
  const ver = shownVer(x)
  const old = ver !== latest(x)
  const compare = ui.compare && latest(x) > 1
  const right = compare ? Math.max(2, ver) : ver
  const draft = !old && !compare && draftOf(x)
  const canPin = !lock && !old && !compare
  const pins = compare ? '' : x.events.map((e, i) => {
    if (old ? e.v !== ver : ui.hideDone && e.state === 'done' && ui.event !== e.id) return ''
    return `<button type="button" class="pin is-${e.state} ${flip(e.left)}" style="${place(x, i)}" data-act="pin" data-id="${h(e.id)}" aria-pressed="${ui.event === e.id}" aria-label="요청 ${i + 1}, ${STATES[e.state][0]}: ${h(e.title)}">${i + 1}</button>`
  }).join('')
  const client = isClient()
  return `<header class="top"><div class="top-in">
      ${logo}${client ? '' : button('back', icon('back') + '<span>목록</span>', { cls: 'is-quiet is-back', attr: 'aria-label="검수 목록"' })}
      <div class="title"><h1 data-home tabindex="-1">${h(x.name)}</h1>${badge(x)}</div>
      ${roleSwitch()}
      <div class="tools">${client ? '' : `${lock ? '' : button('share', icon('link') + '고객 링크', { cls: 'is-wide' }) + button('round', icon('up') + '수정본 올리기', { cls: 'is-main' })}${x.approved && !x.archived ? button('follow', '후속 검수 만들기') : ''}`}
        ${client ? button('doc', x.approved ? '확인서' : '내역서') : `<details class="menu"><summary aria-label="더 보기">${icon('more')}</summary><div>
          ${lock ? '' : button('share', '고객 링크', { id: 'menu', cls: 'is-slim' })}
          ${button('doc', x.approved ? '검수 확인서 보기' : '검수 내역서 보기')}
          ${button('archive', x.archived ? '보관 해제' : '보관')}
          ${x.archived ? button('purge', '영구 삭제', { cls: 'is-danger' }) : ''}</div></details>`}</div>
    </div></header>
    <div class="work ${ui.sheet ? 'is-open' : ''}">
      <nav class="rail" aria-label="시안 버전">${x.versions.map((v, i) => i + 1).reverse().map(n => `<button type="button" data-act="ver" data-id="${n}" aria-pressed="${ver === n}"><span class="thumb">${slot(x.versions[n - 1].image, '', 'data-copy')}</span><span class="rail-name">${n}차${n === latest(x) ? ' <small>최신</small>' : ''}</span></button>`).join('')}</nav>
      <section class="view" aria-label="시안">
        <div class="bar">${choice('zoom', ZOOMS, ui.zoom, '시안 크기')}
          ${latest(x) > 1 ? button('compare', icon('compare') + '비교', { attr: `aria-pressed="${compare}" aria-label="이전 시안과 비교"`, cls: 'is-toggle' }) : ''}
          ${!compare && !old && x.events.some(e => e.state === 'done') ? button('hide', '완료 핀 숨기기', { attr: `aria-pressed="${ui.hideDone}"`, cls: 'is-toggle is-wide' }) : ''}
          <span class="grow"></span>${canPin ? button('add', icon('plus') + '요청 추가', { cls: 'is-soft' }) : ''}</div>
        ${alertBox()}
        ${compare ? `<label class="split"><span>${right - 1}차</span><input type="range" name="split" min="0" max="100" value="${ui.split}" aria-label="왼쪽 ${right - 1}차, 오른쪽 ${right}차 경계 위치"><span>${right}차</span></label>`
          : old ? `<p class="note">${ver}차 시안과 그때 남긴 요청을 보고 있어요. ${button('ver', `최신 ${latest(x)}차 보기`, { id: latest(x), cls: 'is-link' })}</p>` : ''}
        <div class="stage" data-keep="stage-${h(x.id)}" tabindex="0" role="region" aria-label="시안 이미지. 방향키로 움직이고${canPin ? ' 엔터를 누르면 가운데에 요청을 남겨요' : ' 볼 수 있어요'}">
          <div class="sheet ${canPin ? 'can-pin' : ''}" style="--zoom:${ui.zoom};--split:${ui.split}%" ${canPin ? 'data-act="place"' : ''}>
            ${slot(x.versions[right - 1].image, `${x.name} ${right}차 시안`)}
            ${compare ? `<span class="before">${slot(x.versions[right - 2].image, `${x.name} ${right - 1}차 시안`, 'data-copy')}</span><span class="split-line" aria-hidden="true"></span>` : ''}${pins}
            ${draft ? `<button type="button" class="pin is-draft ${ui.drop ? 'is-drop' : ''} ${flip(draft.left)}" style="--x:${Number(draft.left)}%;--y:${Number(draft.top)}%;--n:0" data-act="draft" aria-label="새 요청 위치. 방향키로 옮겨요">+</button>` : ''}
          </div></div>
      </section>
      <aside class="panel" aria-label="요청과 이력">
        <button type="button" class="handle" data-act="sheet" aria-expanded="${ui.sheet}"><span>요청 ${x.events.length}건, 남은 요청 ${left(x)}건</span>${icon('down')}</button>
        <div class="panel-body">
          <div class="panel-tabs">${choice('panel', [['requests', `요청 <b>${x.events.length}</b>`], ['history', '이력']], ui.panel, '패널 내용')}</div>
          <div class="scroll" data-keep="panel-${ui.panel}">${draft ? composer(draft) : ''}${ui.panel === 'history' ? history(x) : requests(x, lock)}</div>
          ${verdict(x)}
        </div>
      </aside>
    </div>`
}

const composer = d => `<form class="composer" data-form="note" novalidate>
    <h2>새 요청</h2>
    <label class="field">무엇을 어떻게 바꿀까요?<textarea name="text" rows="4" maxlength="500" placeholder="예: 버튼 글씨를 더 크게 해 주세요" ${ui.field === 'text' ? 'aria-invalid="true"' : ''}>${h(d.text)}</textarea></label>
    <p class="count" data-count>${d.text.length} / 500</p>
    <fieldset class="spot"><legend>핀 위치</legend>
      <label>가로 <input type="number" name="left" min="0" max="100" step="1" inputmode="numeric" value="${h(d.left)}" ${ui.field === 'left' ? 'aria-invalid="true"' : ''}> %</label>
      <label>세로 <input type="number" name="top" min="0" max="100" step="1" inputmode="numeric" value="${h(d.top)}" ${ui.field === 'top' ? 'aria-invalid="true"' : ''}> %</label></fieldset>
    <p class="help">핀을 끌어서 옮길 수도 있어요.</p>
    <div class="row"><button class="btn is-main">요청 등록</button>${button('discard', '취소')}</div></form>`

function requests(x, lock) {
  const tabs = { left: ['남은 요청', e => e.state !== 'done'], done: ['처리 완료', e => e.state === 'done'], all: ['전체', () => true] }
  const shown = x.events.map((e, i) => [e, i + 1]).filter(([e]) => tabs[ui.tab][1](e))
  if (!x.events.length)
    return `<h2 class="sr" data-list tabindex="-1">요청</h2><p class="none">${lock ? '남긴 요청이 없어요.' : '아직 요청이 없어요. 시안에서 바꿀 곳을 누르면 여기에 쌓여요.'}</p>`
  return `<h2 class="sr" data-list tabindex="-1">요청</h2>
    ${choice('tab', Object.entries(tabs).map(([k, [label, test]]) => [k, `${label} ${x.events.filter(test).length}`]), ui.tab, '요청 나눠 보기')}
    ${shown.length ? '' : `<p class="none">${ui.tab === 'left' ? '남은 요청이 없어요.' : '아직 처리한 요청이 없어요.'}</p>`}
    <ol class="reqs">${shown.map(([e, no]) => request(x, e, no, lock)).join('')}</ol>`
}

function request(x, e, no, lock) {
  const on = ui.event === e.id
  const replies = e.log.filter(v => v.kind === 'reply').length
  return `<li class="${on ? 'is-on' : ''}">
    <button type="button" class="req" data-act="pick" data-id="${h(e.id)}" aria-expanded="${on}">
      <span class="no is-${e.state}">${no}</span>
      <span class="req-main"><span class="req-text">${h(e.title)}</span>
      <span class="req-meta"><span class="badge is-${STATES[e.state][1]}">${STATES[e.state][0]}</span><small>${e.v}차에서 요청${replies ? `, 답글 ${replies}개` : ''}</small></span></span></button>
    ${on ? `<div class="more"><p class="help">${h(who(x, e.by))}, ${time(e.at)}</p>${/https?:\/\//.test(e.title) ? `<p>${linked(e.title)}</p>` : ''}<ol class="talk">${e.log
          .map(v => `<li class="by-${v.by}"><b>${h(who(x, v.by))}</b>${time(v.at)}${v.kind === 'reply' ? '' : `<span class="badge is-${v.kind === 'done' ? 'ok' : v.kind === 'doing' ? 'doing' : 'todo'}">${KINDS[v.kind]}</span>`}${v.text ? `<p>${linked(v.text)}</p>` : ''}</li>`)
          .join('')}</ol>${lock ? '' : respond(e)}</div>` : ''}</li>`
}

function respond(e) {
  const done = e.state === 'done'
  const label = isClient() ? '답글' : done ? '답글이나 다시 여는 이유' : '답글이나 처리 내용'
  const hint = isClient() ? '예: 이 방향이 좋아요' : done ? '예: 휴대폰 화면도 고쳐야 해요' : '예: 버튼 색을 짙은 초록으로 바꿨어요'
  const act = (value, text, cls = '') => `<button class="btn ${cls}" value="${value}">${text}</button>`
  return `<form data-form="respond" data-id="${h(e.id)}" novalidate>
    <label class="field">${label}<textarea name="memo" data-id="${h(e.id)}" rows="2" maxlength="500" placeholder="${hint}" ${ui.field === 'memo' ? 'aria-invalid="true"' : ''}>${h(state.memos[key(e.id)] || '')}</textarea></label>
    <div class="row">${
      isClient() ? act('reply', '답글 남기기', 'is-main') + (done ? button('again', '이 자리에 다시 요청', { id: e.id }) : '')
        : done ? act('reopen', '요청 다시 열기') + act('reply', '답글 남기기')
        : act('done', '처리 완료', 'is-main') + act('reply', '답글 남기기') + (e.state === 'open' ? act('doing', '작업 시작') : '')
    }</div></form>`
}

function history(x) {
  const rows = x.versions.map((v, i) => ({ at: v.at, n: i + 1, html: `<span class="thumb">${slot(v.image, '', 'data-copy')}</span><div><b>${i + 1}차 시안을 올렸어요</b>${time(v.at)}<p>${h(v.note)}</p>${button('ver', `${i + 1}차 보기`, { id: i + 1, cls: 'is-link' })}</div>`, cls: 'is-ver' }))
  const line = (e, no, by, at, what, text) => ({ at, html: `<span class="no is-plain">${no}</span><div><b>${h(who(x, by))}, ${what}</b>${time(at)}${text ? `<p>${h(text)}</p>` : ''}${button('pin', '요청 보기', { id: e.id, cls: 'is-link', attr: `aria-label="${no}번 요청 보기"` })}</div>` })
  x.events.forEach((e, i) => {
    rows.push(line(e, i + 1, e.by, e.at, '요청', e.title))
    for (const v of e.log) rows.push(line(e, i + 1, v.by, v.at, KINDS[v.kind], v.text))
  })
  if (x.approved) rows.push({ at: x.approved.at, cls: 'is-ok', html: `<span class="no is-done">${icon('check')}</span><div><b>${h(who(x, 'client'))}, ${x.approved.v}차 시안 승인</b>${time(x.approved.at)}</div>` })
  return `<h2 class="sr">이력</h2><ol class="history">${rows
    .map((r, i) => [r, i])
    .sort(([a, i], [b, j]) => (a.at < b.at ? 1 : a.at > b.at ? -1 : j - i))
    .map(([r]) => `<li class="${r.cls || ''}">${r.html}</li>`)
    .join('')}</ol>`
}

function verdict(x) {
  const box = (cls, title, text, act = '') => `<section class="verdict ${cls}"><h2>${title}</h2><p>${text}</p>${act}</section>`
  if (x.archived) return box('', '보관한 검수예요', '내용을 바꾸거나 고객과 나누려면 보관을 해제하세요.', button('archive', '보관 해제', { id: 'panel' }))
  if (x.approved)
    return `<section class="verdict is-ok"><span class="stamp ${ui.stamp ? 'is-new' : ''}" aria-hidden="true">승인<br>완료</span><div><h2>${isClient() ? '승인했어요' : '고객이 승인했어요'}</h2><p>${h(when(x.approved.at))}, ${x.approved.v}차 시안</p>${button('doc', '확인서 보기', { id: 'panel', cls: 'is-main' })}</div></section>`
  const n = left(x)
  if (isClient())
    return n ? box('', `승인까지 요청 ${n}건 남았어요`, '모두 처리되면 여기에서 승인할 수 있어요.', button('role', '작업자 화면에서 처리해 보기', { id: 'worker', cls: 'is-soft' }))
      : box('is-ready', x.events.length ? '요청을 모두 처리했어요' : '바꿀 곳이 없나요?', '시안을 확인하고 승인해 주세요.', button('approve', '이 시안 승인하기', { cls: 'is-main' }))
  if (n) {
    const ready = samples[x.id] && !x.versions.some(v => v.image === samples[x.id].image)
    return box('', `남은 요청 ${n}건`, ready ? `${latest(x) + 1}차 수정본이 준비돼 있어요. 올리면서 한 번에 처리해 보세요.` : '번호를 눌러 처리 내용을 적거나 수정본을 올려 주세요.', button('round', '수정본 올리기', { id: 'panel', cls: 'is-soft' }))
  }
  if (!x.events.length) return box('', '고객의 요청을 기다려요', '고객 화면으로 바꿔 시안에 요청을 남겨 보세요.', button('role', '고객 화면으로 보기', { id: 'client', cls: 'is-soft' }))
  return box('is-ready', '이제 고객이 승인할 차례예요', '요청을 모두 처리했어요.', button('role', '고객 화면에서 승인해 보기', { id: 'client', cls: 'is-main' }))
}

const closed = () => `<header class="top"><div class="top-in">${logo}<span class="grow"></span>${roleSwitch()}</div></header>
  <section class="page is-narrow welcome"><h1 data-home tabindex="-1">고객 링크가 닫혀 있어요</h1>
  <p>링크를 닫거나 검수를 보관하면 고객은 시안을 볼 수 없어요. 작업자 화면에서 링크를 다시 열어 주세요.</p>${button('role', '작업자 화면으로', { id: 'worker', cls: 'is-main' })}</section>`

/* 확인서 */
function doc() {
  const x = current()
  const ok = !!x.approved
  return `<header class="top no-print"><div class="top-in">${button('leave', icon('back') + '검수로', { cls: 'is-quiet' })}${logo}<span class="grow"></span>${button('print', icon('print') + '인쇄 또는 PDF 저장', { cls: 'is-main' })}</div></header>
    <article class="paper">
      <h1 data-home tabindex="-1">${ok ? '검수 확인서' : '검수 내역서'}</h1>
      <p class="paper-note">체험판에서 만든 예시 문서예요. 실제 승인 증빙으로 쓸 수 없어요.${ok ? '' : ' 아직 고객이 승인하지 않은 검수예요.'}</p>
      <dl><div><dt>검수 이름</dt><dd>${h(x.name)}</dd></div><div><dt>문서 번호</dt><dd>${h(x.no || x.id)}</dd></div>
        <div><dt>작업자, 고객</dt><dd>${h(x.people.worker)}, ${h(x.people.client)}${x.client ? ` (${h(x.client)})` : ''}</dd></div>
        <div><dt>상태</dt><dd>${ok ? `고객 승인 완료, ${x.approved.v}차 시안` : '승인 전'}</dd></div>
        ${ok ? `<div><dt>승인 일시</dt><dd>${h(when(x.approved.at))} (한국 시간)</dd></div>` : ''}
        <div><dt>요청</dt><dd>전체 ${x.events.length}건, 처리 완료 ${x.events.length - left(x)}건, 남은 요청 ${left(x)}건</dd></div></dl>
      ${ok ? '<div class="sign"><span>작업자 서명</span><span>고객 서명</span></div>' : ''}
      <h2>수정본 이력</h2>
      <ol class="paper-vers">${x.versions.map((v, i) => `<li><b>${i + 1}차</b> <span>${h(v.note)}</span> <small>${h(when(v.at))}</small></li>`).join('')}</ol>
      <h2>요청과 처리 이력</h2>
      ${x.events.length ? `<div class="table" tabindex="0" role="region" aria-label="요청과 처리 이력 표"><table><thead><tr><th scope="col">번호</th><th scope="col">요청</th><th scope="col">처리 이력</th><th scope="col">상태</th></tr></thead><tbody>${x.events
          .map((e, i) => `<tr><td>${i + 1}</td><td>${h(e.title)}<small>${e.v}차, ${h(when(e.at))}<br>가로 ${Number(e.left)}%, 세로 ${Number(e.top)}%</small></td><td>${e.log.map(v => `<div><b>${KINDS[v.kind]}</b> ${h(v.text)}<small>${h(who(x, v.by))}, ${h(when(v.at))}</small></div>`).join('') || '없음'}</td><td>${STATES[e.state][0]}</td></tr>`)
          .join('')}</tbody></table></div>` : '<p>남긴 요청이 없어요.</p>'}
      <h2 class="new-page">${latest(x)}차 시안과 핀 위치</h2>${slices(x)}
    </article>`
}
// 긴 시안이 한 쪽에 작게 뭉개지지 않도록 쪽 크기에 맞춰 나눈다.
function slices(x) {
  const src = x.versions.at(-1).image
  const img = imageOf(src)
  if (!img || broken.has(src)) return '<p class="none">이미지를 열 수 없어요.</p>'
  if (!img.naturalWidth) {
    img.addEventListener('load', () => state.view === 'doc' && draw(), { once: true })
    return '<p role="status">시안을 준비하고 있어요.</p>'
  }
  const ratio = img.naturalHeight / img.naturalWidth
  const count = Math.max(1, Math.ceil(ratio / SLICE - 0.02))
  return Array.from({ length: count }, (_, k) => {
    const from = k * SLICE
    const tall = k === count - 1 ? ratio - from : SLICE
    const pins = x.events.map((e, i) => [e, i, (e.top / 100) * ratio]).filter(([, , y]) => Math.min(count - 1, Math.floor(y / SLICE)) === k)
    return `<div class="slice" style="aspect-ratio:1/${tall}">${slot(src, `${x.name} 시안 ${k + 1}/${count}`, `data-copy data-top="${(-from / tall) * 100}%"`)}${pins
      .map(([e, i, y]) => `<span class="pin is-${e.state} ${flip(e.left)}" style="${place(x, i, ((y - from) / tall) * 100)}">${i + 1}</span>`).join('')}</div>`
  }).join('')
}

/* 동작 */
function go(view, focus = '[data-home]') {
  state.view = view
  clearError()
  if (view !== 'create') persist()
  draw(focus)
  app.scrollTop = 0
}
function resetView() {
  Object.assign(ui, { event: null, tab: 'left', panel: 'requests', ver: 0, zoom: 1, compare: false, sheet: false, hideDone: false })
}
const actions = {
  dismiss() {
    clearError()
    draw('[data-home]')
  },
  retry(src) {
    broken.delete(src)
    draw()
  },
  role(id) {
    if (state.role === id) return
    state.role = id
    const x = current()
    Object.assign(ui, { event: null, ver: 0, compare: false, sheet: false, panel: 'requests', tab: x && !left(x) ? 'all' : 'left' })
    if (id === 'client' && state.view !== 'doc') state.view = 'review'
    clearError()
    persist()
    draw()
  },
  create() {
    ui.form = blank()
    go('create', 'input[name=name]')
  },
  round() {
    ui.form = { ...blank(), mode: 'round' }
    go('create')
  },
  follow() {
    const name = current().name
    const m = name.match(/^(.*?)\s*\((\d+)차 검수\)$/s)
    ui.form = { ...blank(), name: `${(m ? m[1] : name).slice(0, 88)} (${m ? Number(m[2]) + 1 : 2}차 검수)` }
    go('create')
  },
  sample() {
    const s = sampleFor()
    const f = ui.form
    Object.assign(f, { image: s.image, info: '준비된 예시 시안이에요.', tall: false, work: 0 })
    if (f.mode === 'round') {
      f.note ||= s.note
      f.done = current().events.filter(e => e.state !== 'done').map(e => e.id)
    } else f.name ||= s.name
    clearError()
    draw('.form .is-main')
  },
  async back() {
    if (state.view === 'create') {
      const f = ui.form
      if ((f.image || f.note.trim()) && !(await ask({ title: '올리던 내용을 지울까요?', body: '아직 저장하지 않은 내용이라 되살릴 수 없어요.', yes: '지우고 나가기' }))) return
      ui.form = blank()
      return go(f.mode === 'round' ? 'review' : 'list')
    }
    resetView()
    go('list')
  },
  filter(id) {
    ui.filter = id
    draw()
  },
  open(id) {
    state.sel = id
    resetView()
    if (current().approved || !left(current())) ui.tab = 'all'
    go('review')
  },
  doc() { go('doc') },
  leave() { go('review') },
  ver(id) {
    Object.assign(ui, { ver: Number(id), compare: false, event: null })
    draw()
  },
  compare() {
    ui.compare = !ui.compare
    ui.split = 50
    draw()
  },
  hide() {
    ui.hideDone = !ui.hideDone
    draw()
  },
  zoom(id) {
    const stage = app.querySelector('.stage')
    const at = [(stage.scrollLeft + stage.clientWidth / 2) / stage.scrollWidth, (stage.scrollTop + stage.clientHeight / 2) / stage.scrollHeight]
    ui.zoom = Number(id)
    draw()
    const next = app.querySelector('.stage')
    next.scrollLeft = at[0] * next.scrollWidth - next.clientWidth / 2
    next.scrollTop = at[1] * next.scrollHeight - next.clientHeight / 2
  },
  panel(id) {
    ui.panel = id
    draw()
  },
  sheet() {
    ui.sheet = !ui.sheet
    draw()
  },
  tab(id) {
    ui.tab = id
    draw()
  },
  place(_, e) {
    const r = app.querySelector('.sheet').getBoundingClientRect()
    startDraft(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100)
  },
  draft() {},
  // 지금 보이는 부분의 가운데에 핀을 두고, 끌거나 숫자로 위치를 고치게 한다.
  add() {
    const a = app.querySelector('.stage').getBoundingClientRect()
    const b = app.querySelector('.sheet').getBoundingClientRect()
    const mid = (p, q, r, t) => ((Math.max(p, r) + Math.min(q, t)) / 2 - r) / (t - r)
    startDraft(mid(a.left, a.right, b.left, b.right) * 100, mid(a.top, a.bottom, b.top, b.bottom) * 100)
  },
  again(id) {
    const x = current()
    const i = x.events.findIndex(e => e.id === id)
    startDraft(x.events[i].left, x.events[i].top, `${i + 1}번 요청 다시: `)
  },
  async discard() {
    if (state.drafts[key()]?.text.trim() && !(await ask({ title: '작성 중인 요청을 지울까요?', body: '아직 등록하지 않은 내용이라 되살릴 수 없어요.', yes: '지우기' }))) return
    delete state.drafts[key()]
    clearError()
    persist()
    draw('[data-list]')
  },
  pin(id) {
    const e = current().events.find(v => v.id === id)
    ui.event = id
    ui.panel = 'requests'
    ui.sheet = true
    if (ui.tab !== 'all' && (ui.tab === 'done') !== (e.state === 'done')) ui.tab = 'all'
    if (ui.ver && ui.ver !== e.v) ui.ver = 0
    ui.compare = false
    draw()
    showPicked()
  },
  pick(id) {
    ui.event = ui.event === id ? null : id
    if (ui.event) {
      const e = current().events.find(v => v.id === id)
      if (ui.ver && ui.ver !== e.v) ui.ver = 0
      ui.compare = false
    }
    draw()
    if (ui.event) showPicked()
  },
  async approve() {
    if (state.drafts[key()]?.text.trim()) return fail('작성 중인 요청이 있어요. 등록하거나 취소한 뒤 승인해 주세요.')
    if (!(await ask({ title: '이 시안을 승인할까요?', body: '승인하면 되돌릴 수 없고, 이 검수에는 요청을 더 남길 수 없어요.', yes: '승인' }))) return
    const x = current()
    if (!isClient() || locked(x) || left(x)) return
    const ok = commit(() => {
      const item = current()
      item.approved = { at: now(), v: latest(item) }
    })
    if (ok) {
      delete state.drafts[key()]
      Object.assign(ui, { tab: 'all', event: null, stamp: true, sheet: true, ver: 0, compare: false })
      persist()
      toast('승인했어요. 확인서를 볼 수 있어요.')
    }
    draw('.verdict .is-main')
  },
  async share() {
    const x = current()
    const open = x.share
    const pick = await dialog(`<h2 id="dlg-title">고객 링크</h2>
      <p>${open ? `${h(when(open.until))}까지 열려 있어요. 고객은 가입하지 않고 이 검수만 볼 수 있어요.` : '닫혀 있어요. 고객은 지금 이 검수를 볼 수 없어요.'}</p>
      <p class="help">체험판이라 진짜 주소를 만들거나 누구에게 보내지 않아요. 고객에게 어떻게 보이는지는 바로 확인할 수 있어요.</p>
      <div class="row">${open ? '<button type="button" class="btn is-main" value="client">고객 화면 보기</button><button type="button" class="btn" value="close">링크 닫기</button>' : '<button type="button" class="btn is-main" value="open">7일 동안 열기</button>'}<button type="button" class="btn" value="">그만두기</button></div>`)
    if (pick === 'client') return actions.role('client')
    if (!pick) return
    commit(() => (current().share = pick === 'open' ? { until: new Date(Date.now() + 7 * 86400000).toISOString() } : null))
    draw()
    if (!ui.error) toast(pick === 'open' ? '고객 링크를 열었어요. 실제 주소는 만들지 않았어요.' : '고객 링크를 닫았어요.')
  },
  async archive() {
    const was = current().archived
    if (!was && !(await ask({ title: '이 검수를 보관할까요?', body: '고객 링크가 바로 닫혀요. 보관은 언제든 해제할 수 있지만 링크는 다시 열어야 해요.', yes: '보관' }))) return
    const ok = commit(() => Object.assign(current(), { archived: !was, share: null }))
    draw('[data-home]')
    if (ok) toast(was ? '보관을 해제했어요. 고객 링크는 닫혀 있어요.' : '검수를 보관했어요.')
  },
  async purge() {
    if (!(await ask({ title: '이 검수를 영구 삭제할까요?', body: '시안과 요청 이력, 승인 기록을 되살릴 수 없어요.', yes: '영구 삭제' }))) return
    const id = state.sel
    const ok = commit(() => {
      state.items = state.items.filter(x => x.id !== id)
    })
    if (!ok) return draw()
    state.sel = state.items.find(x => !x.archived)?.id ?? state.items[0]?.id ?? null
    for (const k of Object.keys(state.drafts)) if (k.endsWith(':' + id)) delete state.drafts[k]
    ui.filter = 'active'
    go('list')
    toast('검수를 영구 삭제했어요.')
  },
  async print() {
    await Promise.allSettled([...app.querySelectorAll('.slice img')].map(v => v.decode()))
    window.print()
  }
}

const forms = {
  create() {
    const f = ui.form
    const round = f.mode === 'round'
    if (f.work) return fail('이미지를 준비하고 있어요. 잠시만 기다려 주세요.')
    if (!round && !f.name.trim()) return fail('검수 이름을 적어 주세요.', 'name')
    if (!f.image) return fail('시안 이미지를 골라 주세요. 파일이 없으면 예시 시안을 쓸 수 있어요.', 'file')
    if (round && !f.note.trim()) return fail('무엇을 바꿨는지 적어 주세요.', 'note')
    if (used() + f.image.length + 1000 > LIMIT) return fail('저장 공간이 부족해요. 쓰지 않는 검수를 보관한 뒤 영구 삭제하면 공간이 생겨요.')
    const at = now()
    const id = newId('pr-')
    const ok = commit(() => {
      if (round) {
        const x = current()
        const n = x.versions.push({ image: f.image, note: f.note.trim(), at })
        for (const e of x.events)
          if (e.state !== 'done' && f.done.includes(e.id)) {
            e.state = 'done'
            e.log.push({ at, by: 'worker', kind: 'done', text: `${n}차 수정본에 반영했어요.` })
          }
      } else
        state.items.unshift({
          id, no: `PR-${1 + Math.max(1000, ...state.items.map(x => Number(/^PR-(\d+)$/.exec(x.no)?.[1]) || 0))}`, name: f.name.trim(), client: '', people: { worker: '김하늘', client: '체험' }, archived: false, approved: null,
          share: { until: new Date(Date.now() + 7 * 86400000).toISOString() },
          versions: [{ image: f.image, note: '첫 시안이에요', at }], events: []
        })
    })
    if (!ok) return draw('.alert button')
    if (!round) state.sel = id
    ui.form = blank()
    resetView()
    ui.filter = 'active'
    ui.query = ''
    if (round && !left(current())) ui.tab = 'done'
    if (round) ui.sheet = true
    go('review')
    toast(round ? `${latest(current())}차 수정본을 올렸어요.` : '검수를 만들었어요. 시안을 눌러 요청을 남겨 보세요.')
  },
  note(_, form) {
    const d = state.drafts[key()]
    if (!d.text.trim()) return fail('요청 내용을 적어 주세요.', 'text')
    for (const name of ['left', 'top'])
      if (form.elements[name].value === '' || !form.elements[name].validity.valid) {
        const typed = form.elements[name].value
        fail('핀 위치는 0부터 100까지 정수로 적어 주세요.', name)
        app.querySelector(`[name=${name}]`).value = typed
        return
      }
    const id = newId('e')
    const ok = commit(() => {
      const x = current()
      x.events.push({ id, v: latest(x), title: d.text.trim(), left: Number(d.left), top: Number(d.top), state: 'open', by: state.role, at: now(), log: [] })
    })
    if (!ok) return draw('.alert button')
    delete state.drafts[key()]
    persist()
    Object.assign(ui, { tab: 'left', event: id, panel: 'requests' })
    draw(`.req[data-id="${id}"]`)
    toast('요청을 등록했어요.')
  },
  respond(id, _, kind) {
    const text = (state.memos[key(id)] || '').trim()
    if (!text && kind !== 'doing') return fail({ done: '처리 내용을 적어 주세요.', reopen: '다시 여는 이유를 적어 주세요.' }[kind] || '답글을 적어 주세요.', 'memo')
    const ok = commit(() => {
      const e = current().events.find(v => v.id === id)
      e.log.push({ at: now(), by: state.role, kind, text })
      if (kind !== 'reply') e.state = kind === 'reopen' ? 'open' : kind
    })
    if (!ok) return draw('.alert button')
    delete state.memos[key(id)]
    persist()
    if (kind === 'done') {
      ui.event = null
      draw('[data-list]')
    } else {
      if (kind === 'reopen') ui.tab = 'left'
      draw(`.req[data-id="${id}"]`)
    }
    toast(kind === 'done' && !left(current()) ? '모두 처리했어요. 고객이 승인할 수 있어요.' : { reply: '답글을 남겼어요.', doing: '작업 중으로 바꿨어요.', done: '처리 완료로 바꿨어요.', reopen: '요청을 다시 열었어요.' }[kind])
  }
}

const clamp = v => Math.min(100, Math.max(0, Math.round(v)))
function startDraft(x, y, text = '') {
  const old = state.drafts[key()]
  state.drafts[key()] = { left: clamp(x), top: clamp(y), text: old?.text || text }
  clearError()
  Object.assign(ui, { drop: true, sheet: true, event: null, ver: 0, compare: false })
  persist()
  draw('.composer textarea')
  const area = app.querySelector('.composer textarea')
  area.setSelectionRange(area.value.length, area.value.length)
  reveal('.pin.is-draft')
}
// 핀을 옮길 때는 다시 그리지 않고 위치만 바꾼다.
function moveDraft(x, y) {
  const d = state.drafts[key()]
  const pin = app.querySelector('.pin.is-draft')
  d.left = clamp(x)
  d.top = clamp(y)
  pin.style.setProperty('--x', d.left + '%')
  pin.style.setProperty('--y', d.top + '%')
  pin.classList.toggle('is-flip', d.left > 92)
  app.querySelector('[name=left]').value = d.left
  app.querySelector('[name=top]').value = d.top
  persistSoon()
}
function showPicked() {
  reveal('.pin[aria-pressed=true]')
  const row = app.querySelector('.reqs .is-on')
  const box = row?.closest('.scroll')
  if (box) box.scrollTop += row.getBoundingClientRect().top - box.getBoundingClientRect().top - 12
}
// 휴대폰에서는 아래 패널이 시안을 덮으므로, 가려지지 않는 부분의 가운데로 옮긴다.
function reveal(selector) {
  const stage = app.querySelector('.stage')
  const pin = app.querySelector(selector)
  if (!stage || !pin) return
  const s = stage.getBoundingClientRect()
  const p = app.querySelector('.panel').getBoundingClientRect()
  const bottom = p.left < s.right - 20 && p.top < s.bottom ? p.top : s.bottom
  const r = pin.getBoundingClientRect()
  if (r.top < s.top + 8 || r.bottom > bottom - 8) stage.scrollTop += r.top - (s.top + bottom) / 2
  if (r.left < s.left + 8 || r.right > s.right - 8) stage.scrollLeft += r.left - (s.left + s.right) / 2
}

/* 이벤트 */
app.addEventListener('click', e => {
  const el = e.target.closest('[data-act]')
  if (!el || drag.moved) return (drag.moved = false)
  actions[el.dataset.act]?.(el.dataset.id, e)
})
app.addEventListener('submit', e => {
  e.preventDefault()
  forms[e.target.dataset.form]?.(e.target.dataset.id, e.target, e.submitter?.value)
})
app.addEventListener('input', e => {
  const { name, value, dataset } = e.target
  const draft = state.drafts[key()]
  if (name === 'query') {
    ui.query = value
    search()
  } else if (name === 'split') {
    ui.split = Number(value)
    app.querySelector('.sheet').style.setProperty('--split', value + '%')
  } else if (name === 'name') ui.form.name = value
  else if (name === 'note') ui.form.note = value
  else if (name === 'memo') {
    state.memos[key(dataset.id)] = value
    persistSoon()
  } else if (name === 'text') {
    draft.text = value
    app.querySelector('[data-count]').textContent = `${value.length} / 500`
    persistSoon()
  } else if (name === 'left' || name === 'top') {
    if (value !== '' && e.target.validity.valid) {
      draft[name] = Number(value)
      app.querySelector('.pin.is-draft')?.style.setProperty(name === 'left' ? '--x' : '--y', value + '%')
      persistSoon()
    }
  }
  if (e.target.getAttribute('aria-invalid')) e.target.removeAttribute('aria-invalid')
})
app.addEventListener('change', e => {
  if (e.target.name === 'file') takeFile(e.target)
  else if (e.target.name === 'solved') {
    const id = e.target.value
    ui.form.done = e.target.checked ? [...ui.form.done, id] : ui.form.done.filter(v => v !== id)
  } else if (persist.timer) persist()
})
document.addEventListener('paste', e => state.view === 'create' && takeFile(e.clipboardData, e))
app.addEventListener('dragover', e => state.view === 'create' && e.preventDefault())
app.addEventListener('drop', e => {
  if (state.view !== 'create') return
  e.preventDefault()
  takeFile(e.dataTransfer)
})

const drag = { on: false, moved: false }
app.addEventListener('pointerdown', e => {
  drag.moved = false
  if (!e.target.closest('.pin.is-draft') || e.button) return
  drag.on = true
  drag.from = [e.clientX, e.clientY]
  e.target.setPointerCapture(e.pointerId)
})
app.addEventListener('pointermove', e => {
  if (!drag.on) return
  if (!drag.moved && Math.hypot(e.clientX - drag.from[0], e.clientY - drag.from[1]) < 4) return
  drag.moved = true
  const r = app.querySelector('.sheet').getBoundingClientRect()
  moveDraft(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100)
})
for (const type of ['pointerup', 'pointercancel']) app.addEventListener(type, () => (drag.on = false))

app.addEventListener('keydown', e => {
  if (e.isComposing) return
  const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
  if (step && e.target.matches('.pin.is-draft')) {
    e.preventDefault()
    const d = state.drafts[key()]
    const k = e.shiftKey ? 5 : 1
    moveDraft(d.left + step[0] * k, d.top + step[1] * k)
    reveal('.pin.is-draft')
  } else if (e.key === 'Enter' && e.target.matches('.stage') && app.querySelector('.can-pin')) {
    e.preventDefault()
    actions.add()
  } else if (e.key === 'Escape') {
    const menu = app.querySelector('.menu[open]')
    if (menu) {
      menu.open = false
      menu.querySelector('summary').focus()
    } else if (state.view === 'review' && e.target.closest('.composer, .pin.is-draft')) {
      e.preventDefault()
      actions.discard()
    } else if (state.view === 'review' && (ui.event || ui.sheet)) {
      const id = ui.event
      ui.event = null
      ui.sheet = false
      draw()
      if (id && app.contains(document.activeElement)) app.querySelector(`.pin[data-id="${id}"]`)?.focus({ preventScroll: true })
    }
  }
})
document.addEventListener('pointerdown', e => {
  const menu = app.querySelector('.menu[open]')
  if (menu && !menu.contains(e.target)) menu.open = false
})

/* 알림과 대화 상자 */
function clearError() {
  ui.error = ''
  ui.field = ''
}
function fail(message, field = '') {
  ui.error = message
  ui.field = field
  draw(field ? `[name=${field}]` : undefined)
}
function toast(text) {
  clearTimeout(toast.timer)
  toastBox.textContent = text
  toastBox.classList.add('is-on')
  toast.timer = setTimeout(() => {
    toastBox.classList.remove('is-on')
    toastBox.textContent = ''
  }, 3600)
}
function dialog(html) {
  return new Promise(resolve => {
    const d = document.createElement('dialog')
    d.setAttribute('aria-labelledby', 'dlg-title')
    d.innerHTML = html
    d.addEventListener('click', e => {
      const b = e.target.closest('button')
      if (b) d.close(b.value)
      else if (e.target === d) d.close('')
    })
    d.addEventListener('close', () => {
      d.remove()
      resolve(d.returnValue)
    })
    document.body.append(d)
    d.showModal()
  })
}
const ask = async ({ title, body, yes }) =>
  (await dialog(`<h2 id="dlg-title">${h(title)}</h2><p>${h(body)}</p><div class="row"><button type="button" class="btn is-main" value="yes">${h(yes)}</button><button type="button" class="btn" value="" autofocus>그만두기</button></div>`)) === 'yes'

/* 이미지 준비 */
function takeFile(source, event) {
  const file = [...(source?.files || [])][0]
  if (!file) return // 글자를 붙여넣은 경우는 그대로 둔다.
  event?.preventDefault()
  prepare(file)
}
async function prepare(file) {
  const f = ui.form
  const turn = (prepare.turn = (prepare.turn || 0) + 1)
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return fail('PNG, JPG, WebP 이미지만 올릴 수 있어요.', 'file')
  if (file.size > 40_000_000) return fail('40MB보다 큰 이미지예요. 더 작은 이미지로 올려 주세요.', 'file')
  clearError()
  f.work = turn
  draw()
  let next, error
  try {
    next = await shrink(file)
  } catch (e) {
    error = e.message
  }
  if (turn !== prepare.turn || f !== ui.form) return
  f.work = 0
  if (next) Object.assign(f, next)
  if (state.view !== 'create') return
  if (error) fail(error, 'file')
  else draw()
}
async function shrink(file) {
  let source
  try {
    source = await createImageBitmap(file)
  } catch {
    throw new Error('이미지를 열 수 없어요. 파일이 깨지지 않았는지 확인해 주세요.')
  }
  try {
    const { width, height } = source
    const canvas = document.createElement('canvas')
    const paint = canvas.getContext('2d')
    let scale = Math.min(1, 1600 / width, 16000 / height, Math.sqrt(16e6 / (width * height)))
    for (let i = 0; i < 6; i++) {
      canvas.width = Math.max(1, Math.round(width * scale))
      canvas.height = Math.max(1, Math.round(height * scale))
      paint.fillStyle = '#fff'
      paint.fillRect(0, 0, canvas.width, canvas.height)
      paint.imageSmoothingQuality = 'high'
      paint.drawImage(source, 0, 0, canvas.width, canvas.height)
      const image = await encode(canvas)
      if (image.length <= IMAGE_MAX) return { image, info: `${canvas.width}×${canvas.height}, ${size(image.length)}.`, tall: height / width > 3 }
      scale *= Math.max(0.4, Math.sqrt(IMAGE_MAX / image.length) * 0.92)
    }
  } finally {
    source.close()
  }
  throw new Error('이미지를 충분히 줄이지 못했어요. 화면을 나눠서 올려 주세요.')
}
// 사파리는 webp 대신 png를 돌려주므로 jpeg로 바꾼다.
async function encode(canvas) {
  const make = type => new Promise(done => canvas.toBlob(done, type, 0.86))
  let blob = await make('image/webp')
  if (blob?.type !== 'image/webp') blob = await make('image/jpeg')
  if (!blob) throw new Error('이미지를 처리하지 못했어요. 더 작은 이미지로 올려 주세요.')
  return new Promise((done, reject) => {
    const reader = new FileReader()
    reader.onload = () => done(reader.result)
    reader.onerror = () => reject(new Error('이미지를 읽지 못했어요. 다시 골라 주세요.'))
    reader.readAsDataURL(blob)
  })
}

draw()
