(() => {
  "use strict";
  const names = {care:"웹지킴이",proof:"핀리뷰",brief:"기획서랍",rent:"렌트노트",handoff:"인수데스크"};
  const slug = location.pathname.split("/").filter(Boolean).filter(s => Object.hasOwn(names,s)).pop();
  const contact = "/?demo=" + slug + "#contact";
  const key = "nadolabs.showcase.v1." + slug;
  const bar = document.createElement("nado-demo");
  const shadow = bar.attachShadow({mode:"open"});
  shadow.innerHTML = `<style>
  :host{display:block;position:relative;z-index:5;background:#fff;color:#12161c;border-bottom:1px solid #dddedb;flex:none;font:500 14px/1.45 "Noto Sans KR",system-ui,"Malgun Gothic",sans-serif;letter-spacing:-.02em;color-scheme:light}
  *{box-sizing:border-box}nav,div,a,button{display:flex;align-items:center;gap:8px}
  nav{max-width:1080px;padding:6px 3%;margin:auto;min-height:56px;justify-content:space-between}
  a,button{font:inherit;color:inherit;text-decoration:none;border:0;background:none;cursor:pointer;min-height:44px;padding:0 8px;border-radius:7px;white-space:nowrap}
  a:first-child{font-weight:700}svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.8}
  small{color:#545c67;font-size:13px}a:hover,button:hover{background:#f0efeb}
  .cta{border-radius:99px;background:#12161c;color:white;padding:0 14px;font-weight:700}.cta:hover{background:#353b44}
  :focus-visible{outline:3px solid #9f370f;outline-offset:2px}
  output:not(:empty){display:block;text-align:center;padding:6px;background:#fff0c4;color:#472f0c}
  @media(max-width:760px){small{display:none}nav,div{gap:2px}nav{padding:6px 8px}button,a,.cta{font-size:13px;padding:0 7px;gap:4px}}
  @media(max-width:380px){.wide{display:none}nav{padding:6px 3px}}
  @media print{:host{display:none!important}}
  </style><nav aria-label="나도랩스 체험판"><div><a href="../" aria-label="전체 데모 목록"><img src="../mark.svg" alt="" width="25" height="25"><span>데모 목록</span></a><small>나도랩스 자체 제작 · 가상 데이터 체험판</small></div>
  <div><button type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10a8.5 8.5 0 1 1 1 7M4 4v6h6"/></svg>초기화</button>
  <a class="cta" href="${contact}">제작 문의 <span aria-hidden="true">↗</span></a></div></nav><output role="status"></output>`;
  document.body.prepend(bar);
  const notice = msg => shadow.querySelector("output").textContent = msg;
  let memory, resetting = false;
  function load(fallback) {
    try {
      const raw = memory ?? sessionStorage.getItem(key);
      if (raw != null) return JSON.parse(raw) ?? fallback;
    } catch { notice("이전 기록을 읽을 수 없어 예시 자료로 시작해요."); }
    return fallback;
  }
  function save(value) {
    try {
      if (resetting) return false;
      memory = JSON.stringify(value);
      sessionStorage.setItem(key,memory);
      notice("");
      return true;
    } catch {
      notice("탭 저장 공간이 부족하거나 차단됐어요. 새로고침하면 변경 내용이 사라질 수 있어요.");
      return false;
    }
  }
  function reset() {
    if (!confirm(names[slug] + "에서 변경한 내용을 지우고 처음 예시로 돌아갈까요?")) return;
    resetting = true;
    try { sessionStorage.removeItem(key); } catch {}
    memory = undefined;
    location.replace(location.pathname);
  }
  window.demo = Object.freeze({ load, save, reset, contact });
  shadow.querySelector("button").addEventListener("click",reset);
  window.addEventListener("pageshow",e=>{if(e.persisted) location.reload()});
})();