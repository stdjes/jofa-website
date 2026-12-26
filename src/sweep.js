// Sends the light across every yellow button once each two seconds. All share one beat, and each has its own fixed place in it,
// so neighbouring buttons never flash together, however long the page stays open.
const BEAT = 2, ALL = '.btn:not(.o):not(.k):not(.run),.fab';
const pace = el => {
  if (el.dataset.sw) return;
  const used = new Set([...document.querySelectorAll('[data-sw]')].map(x => +x.dataset.sw)); let k = 0; while (used.has(k)) k++;
  el.style.setProperty('--sw-d', (-((performance.now() / 1000 + k * .618 * BEAT) % BEAT)).toFixed(3) + 's'); el.dataset.sw = k;
};
export function startSweep(root) {
  const all = el => { if (el.matches?.(ALL)) pace(el); el.querySelectorAll?.(ALL).forEach(pace); };
  all(root); new MutationObserver(list => { for (const m of list) m.addedNodes.forEach(all); }).observe(root, { childList: true, subtree: true });
}
