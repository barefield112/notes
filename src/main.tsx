import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { getData, loadStore } from './state/store';
import './app/base.css';

// Desktop testing aid: ?sat=47&sab=34 simulates iPhone safe areas.
const params = new URLSearchParams(location.search);
for (const [k, v] of [['sat', '--sat-fallback'], ['sab', '--sab-fallback']]) {
  const n = params.get(k);
  if (n) document.documentElement.style.setProperty(v, `${parseInt(n, 10)}px`);
}

const frame = params.get('frame'); // e.g. frame=390x844 pins the spectator view to a device size
if (frame) {
  const [w, h] = frame.split('x').map((n) => parseInt(n, 10));
  const st = document.createElement('style');
  st.textContent = `.ios-notes.fullscreen{right:auto!important;bottom:auto!important;width:${w}px!important;height:${h}px!important}`;
  document.head.appendChild(st);
}

// Enables :active styles on iOS Safari.
document.addEventListener('touchstart', () => {}, { passive: true });

loadStore()
  .then(() => {
    // Testing aid: ?open=<noteId> starts on that note (e.g. open=list-note, open=input-note).
    const open = params.get('open');
    const perf = getData()?.performance;
    if (open && perf) {
      localStorage.setItem(
        'notes-force:route',
        JSON.stringify({ session: perf.id, stack: [{ screen: 'folders' }, { screen: 'list', folder: getData()!.settings.folderTitle }, { screen: 'note', id: open }] }),
      );
    }
  })
  .catch((e) => console.error(e))
  .finally(() => {
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  });

if (import.meta.env.PROD) {
  import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true }));
}
