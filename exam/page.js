// 신청 양식. 홈페이지 문의와 같은 접수 서버(api.nadolabs.com)로 보낸다.
(() => {
  const $ = (id) => document.getElementById(id);
  const API = 'https://api.nadolabs.com/';
  let opened = Date.now();
  const err = $('err'); const send = $('send'); const done = $('done');
  const bad = (el, msg) => { err.textContent = msg; el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', 'err'); el.focus(); };
  $('f').addEventListener('input', (e) => { e.target.removeAttribute('aria-invalid'); e.target.removeAttribute('aria-describedby'); err.textContent = ''; });
  $('f').addEventListener('submit', async (e) => {
    e.preventDefault(); done.textContent = ''; err.textContent = '';
    const where = document.querySelector('[name=where]:checked');
    const subject = $('subject').value.trim(); const email = $('email').value.trim();
    if (!where) return bad(document.querySelector('[name=where]'), '가르치는 곳을 골라 주세요.');
    if (!subject) return bad($('subject'), '과목을 적어 주세요.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return bad($('email'), '메일 주소를 확인해 주세요. 예: name@example.com');
    if (!$('ok').checked) return bad($('ok'), '개인정보 수집·이용에 동의해야 신청할 수 있어요.');
    send.disabled = true; send.textContent = '보내는 중';
    try {
      const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: '제안', app: '해당 없음', email, name: '', subject: '시험지 도구 써 보기 신청', body: `가르치는 곳: ${where.value}\n과목: ${subject}`, consent: true, website: $('web').value, t: opened }) });
      const j = await r.json();
      if (!r.ok || !j.ok) throw new Error(j.error);
      $('f').reset(); opened = Date.now();
      done.textContent = `신청했어요. ${email} 주소로 답장할게요. 며칠 걸릴 수 있어요.`; done.focus();
    } catch {
      err.textContent = '지금은 보내지 못했어요. contact@nadolabs.com으로 메일을 보내 주시면 답장할게요.';
    }
    send.disabled = false; send.textContent = '신청하기';
  });
})();
