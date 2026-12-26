(() => {
  const images = window.nekoMusicParty || {};
  for (const img of document.querySelectorAll('img[data-party]')) {
    const src = images[img.dataset.party];
    if (src) img.src = src;
  }
  const form = document.getElementById('song-form');
  const input = document.getElementById('song-query');
  const finder = document.querySelector('.finder');
  if (!form || !input) return;
  const setKind = kind => {
    const radio = form.querySelector(`input[name="kind"][value="${kind}"]`);
    if (!radio) return;
    radio.checked = true;
    radio.dispatchEvent(new Event('change', { bubbles: true }));
  };
  document.getElementById('usada-lyrics')?.addEventListener('click', () => {
    setKind('lyrics');
    finder?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => input.focus({ preventScroll: true }), 350);
  });
  for (const card of document.querySelectorAll('.party-card')) {
    card.addEventListener('click', () => {
      setKind('mood');
      input.value = card.dataset.query || '';
      finder?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      form.requestSubmit();
    });
  }
})();
