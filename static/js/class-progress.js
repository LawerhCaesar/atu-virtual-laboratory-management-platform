(() => {
  const panel = document.querySelector('#class-progress');
  const status = document.querySelector('#refresh-status');
  const url = new URL(location.href);
  url.searchParams.set('fragment', '1');
  // Background polling must not keep an unattended academic session alive indefinitely.
  let activity = Date.now();
  for (const name of ['pointerdown', 'keydown', 'scroll', 'pointermove']) {
    document.addEventListener(name, () => { activity = Date.now(); }, {passive: true});
  }
  async function refresh() {
    try {
      if (document.hidden || panel.contains(document.activeElement)) return;
      if (Date.now() - activity > 60000) {
        status.textContent = 'Refresh paused while idle. Move or press a key to resume.';
        return;
      }
      const response = await fetch(url, {cache: 'no-store', redirect: 'error'});
      if (!response.ok) throw new Error();
      const fragment = document.createElement('template');
      fragment.innerHTML = await response.text();
      if (!fragment.content.querySelector('[data-progress]')) throw new Error();
      if (panel.contains(document.activeElement)) return;
      const scroll = panel.querySelector('.table-responsive').scrollLeft;
      panel.replaceChildren(fragment.content);
      panel.querySelector('.table-responsive').scrollLeft = scroll;
      status.textContent = 'Refreshes every 20 seconds';
    } catch {
      status.textContent = 'Showing earlier data. Reload to check your connection or sign in again.';
    } finally {
      setTimeout(refresh, 20000);
    }
  }
  setTimeout(refresh, 20000);
})();
