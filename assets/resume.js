const printControl = document.getElementById('cv-print');
if (printControl) {
  printControl.hidden = false;
  printControl.addEventListener('click', () => window.print());
}

const resumeLinks = [...document.querySelectorAll('.cv-nav a')];
const resumeSections = resumeLinks.map(link => document.getElementById(link.hash.slice(1)));
if (resumeSections.length && 'IntersectionObserver' in window) {
  const highlight = () => {
    const marker = Math.min(200, window.innerHeight * .24);
    let current = 0;
    resumeSections.forEach((section, index) => {
      if (section.getBoundingClientRect().top <= marker) current = index;
    });
    resumeLinks.forEach((link, index) => {
      if (index === current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  };
  const updates = new IntersectionObserver(highlight, { rootMargin: '-10% 0px -60% 0px' });
  resumeSections.forEach(section => updates.observe(section));
  highlight();
}
