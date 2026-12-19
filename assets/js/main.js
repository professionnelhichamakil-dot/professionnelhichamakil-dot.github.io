// Menu mobile
const btn = document.querySelector('.menu-btn');
const nav = document.querySelector('.nav');
if (btn && nav) {
  btn.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    btn.setAttribute('aria-expanded', open);
  });
}
// Page contact : reprend le service choisi dans l'objet de l'e-mail
const sujet = new URLSearchParams(location.search).get('sujet');
const mail = document.querySelector('[data-mail]');
if (sujet && mail) {
  const url = new URL(mail.href);
  const base = url.searchParams.get('subject') || '';
  mail.href = 'mailto:' + url.pathname + '?subject=' + encodeURIComponent(base + ' : ' + sujet);
}
