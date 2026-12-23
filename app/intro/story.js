// Plays the story intro and closes when it ends. Skip button, Esc or Enter to skip; Space to pause.
(() => {
  const film = document.getElementById('film');
  let finished = false;
  function finish() {
    if (finished) return;
    finished = true;
    film.pause();
    document.body.classList.add('bye');
    setTimeout(() => window.story.done(), 350);
  }
  film.onended = finish;
  film.onerror = finish;                       // never keep the Pack waiting for a film that won't play
  document.getElementById('skip').addEventListener('click', finish);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); finish(); }
    if (e.key === ' ') { e.preventDefault(); if (film.paused) film.play().catch(finish); else film.pause(); }
  });
  const wait = setTimeout(finish, 15000);      // not started after 15 seconds: carry on without it
  film.onplaying = () => clearTimeout(wait);
  window.story.config().then(({ muted }) => {
    film.muted = muted;
    document.getElementById('muted').hidden = !muted;
    film.play().catch(finish);
  }, finish);
})();
