// Draws the chat's background: small football, chat, task and poll signs in thin lines. It repeats without a seam.
// Run: node tools/chat-pattern.mjs   It writes public/img/chat-pattern.svg, which the style sheet uses as a stencil, so light and dark share one file.
import fs from 'node:fs';
const S = {
  ball: '<circle cx="12" cy="12" r="9"/><path d="M12 8l3.800 2.800-1.400 4.400H9.600l-1.400-4.400zM12 8V3.200M15.800 10.800l4.600-1.600M14.400 15.200l2.800 4M9.600 15.200l-2.800 4M8.200 10.800L3.600 9.200"/>',
  chat: '<path d="M5 4.500h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-6.500L8 20.500v-4H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM8 9h8M8 12.300h5"/>',
  task: '<rect x="4.500" y="4.500" width="15" height="16.500" rx="2.500"/><path d="M9 4.500V3h6v1.500M8.500 13l2.500 2.500 4.800-5"/>',
  poll: '<path d="M4 20.500h16M6.500 20V12M12 20V4.500M17.500 20V9"/>',
  whistle: '<circle cx="9" cy="14" r="6"/><path d="M9 8h12v4h-6.300M9 14h.1M8 4.500V3M12 5l1-1.500"/>',
  cup: '<path d="M7.500 4h9v5.500a4.500 4.500 0 0 1-9 0zM7.500 5.500H4c0 3 1.500 4.500 3.700 4.800M16.500 5.500H20c0 3-1.500 4.500-3.700 4.800M12 14v3.500M8.500 20.500h7l-1-3h-5z"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>',
  goal: '<path d="M3 19V6h18v13M3 10h18M3 14.500h18M8 6v13M12 6v13M16 6v13"/>',
  shirt: '<path d="M8.500 4L3.500 7l2 4.500 2-1V20h9v-9.500l2 1 2-4.500-5-3a3.500 3.500 0 0 1-7 0z"/>',
  day: '<rect x="4" y="5.500" width="16" height="15" rx="2.500"/><path d="M4 10h16M8.500 3v4M15.500 3v4"/>',
};
const names = ['ball', 'chat', 'task', 'cup', 'poll', 'mic', 'whistle', 'ball', 'shirt', 'chat', 'goal', 'poll', 'ball', 'day', 'task', 'chat', 'whistle', 'cup', 'ball', 'poll', 'shirt', 'task', 'mic', 'ball', 'goal', 'chat', 'day', 'poll', 'ball', 'task'];
const W = 400, H = 400, COLS = 5, ROWS = 6, dots = [], out = []; let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
names.forEach((n, i) => {
  const c = i % COLS, r = Math.floor(i / COLS), x = (c + .5 + (r % 2 ? .5 : 0)) * W / COLS + (rnd() - .5) * 12, y = (r + .5) * H / ROWS + (rnd() - .5) * 10, a = Math.round((rnd() - .5) * 50), k = 1.15 + rnd() * .35;
  for (const dx of [0, -W]) if (x + dx > -30) out.push(`<g transform="translate(${(x + dx).toFixed(1)} ${y.toFixed(1)}) rotate(${a}) scale(${k.toFixed(2)}) translate(-12 -12)">${S[n]}</g>`);
  dots.push(`<circle cx="${((x + W / COLS / 2) % W).toFixed(1)}" cy="${(y + (rnd() - .5) * 22).toFixed(1)}" r="1.300"/>`);
});
fs.writeFileSync('public/img/chat-pattern.svg', `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" fill="none" stroke="#000" stroke-width="1.250" stroke-linecap="round" stroke-linejoin="round">${out.join('')}${dots.join('')}</svg>\n`.replace(/(\.\d*?[1-9])0+(?=\D)/g, '$1'));
