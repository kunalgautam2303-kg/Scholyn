// Play the short school illustration once when it enters the viewport.
(() => {
  const scene = document.querySelector('.hm-school-art');
  if (!scene || !('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    scene.classList.add('is-playing');
    observer.disconnect();
  }, { threshold: 0.35 });
  observer.observe(scene);
})();
