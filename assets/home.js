const featured = document.getElementById('featured');
const previews = document.querySelectorAll('.switcher button');
previews.forEach(button => button.addEventListener('click', () => {
  const demo = document.querySelector('[data-demo="' + button.dataset.slug + '"]');
  const task = demo.querySelector('span').textContent;
  featured.href = demo.href;
  featured.querySelector('img').src = demo.querySelector('img').src;
  featured.querySelector('img').alt = button.textContent + ' 화면';
  featured.querySelector('span').textContent = button.textContent + ' · ' + task + ' ↗';
  previews.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
}));

const source = new URLSearchParams(location.search).get('demo');
if (source && location.hash === '#contact') {
  const chosen = Array.from(previews).find(item => item.dataset.slug === source);
  const subject = document.getElementById('c-subj');
  if ((chosen || source === 'showcase') && !subject.value) {
    document.getElementById('c-type').value = '제휴·사업';
    subject.value = (chosen ? chosen.textContent : '업무 시스템') + ' 제작 문의';
  }
}
