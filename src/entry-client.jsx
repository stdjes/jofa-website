import '@fontsource-variable/urbanist/wght.css';
import '@fontsource-variable/hanken-grotesk/wght.css';
import './design.css';
import './site.css';
import { hydrateRoot } from 'react-dom/client';
import { useEffect } from 'react';
import { App } from './app.jsx';
import { startMotion } from './motion.js';
import { startSweep } from './sweep.js';
import { startLively } from './lively.js';
import { calm } from './tools.jsx';
import { startNudge } from './nudge.js';
const view = JSON.parse(document.getElementById('view').textContent), root = document.getElementById('root'), t0 = performance.now();
let begun = false;
// The loading screen leaves once the letters and the main picture are ready, or after three seconds.
async function begin() {
  if (begun) return; begun = true;
  const pic = document.querySelector('.hero .pl'), late = new Promise(r => setTimeout(r, 3000));
  await Promise.race([late, Promise.all([document.fonts.ready, pic?.decode?.().catch(() => {})])]);
  if (!calm()) await new Promise(r => setTimeout(r, Math.max(0, 650 - (performance.now() - t0))));
  document.documentElement.classList.add('ready'); startMotion(root); startSweep(root); startLively();
}
startNudge();
const Start = () => { useEffect(() => { begin(); }, []); return <App view={view} />; };
hydrateRoot(root, <Start />);
