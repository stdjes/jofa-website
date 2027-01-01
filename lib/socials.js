// The places JOFA can be followed, most used first. Each one's icon is in src/icons.jsx under the same key.
// "hosts" are the only addresses a link may lead to. "make" turns a name such as @jofaballers into its link; without it, a full link is needed.
export const SOCIALS = [
  { k: 'instagram', name: 'Instagram', hosts: ['instagram.com'], make: h => `https://www.instagram.com/${h}/` },
  { k: 'facebook', name: 'Facebook', hosts: ['facebook.com', 'fb.com'], make: h => `https://www.facebook.com/${h}` },
  { k: 'tiktok', name: 'TikTok', hosts: ['tiktok.com'], make: h => `https://www.tiktok.com/@${h}` },
  { k: 'youtube', name: 'YouTube', hosts: ['youtube.com', 'youtu.be'], make: h => `https://www.youtube.com/@${h}` },
  { k: 'x', name: 'X (Twitter)', hosts: ['x.com', 'twitter.com'], make: h => `https://x.com/${h}` },
  { k: 'whatsapp', name: 'WhatsApp channel', hosts: ['whatsapp.com', 'wa.me'] },
  { k: 'threads', name: 'Threads', hosts: ['threads.net', 'threads.com'], make: h => `https://www.threads.net/@${h}` },
  { k: 'snapchat', name: 'Snapchat', hosts: ['snapchat.com'], make: h => `https://www.snapchat.com/add/${h}` },
  { k: 'telegram', name: 'Telegram', hosts: ['t.me', 'telegram.me'], make: h => `https://t.me/${h}` },
  { k: 'linkedin', name: 'LinkedIn', hosts: ['linkedin.com'] },
  { k: 'pinterest', name: 'Pinterest', hosts: ['pinterest.com', 'pin.it'], make: h => `https://www.pinterest.com/${h}/` },
];
export const MOST = 12, socialOf = k => SOCIALS.find(s => s.k === k);
// A name or a link, as people type them, made into the full link. Gives back { url } or { why }.
export function socialLink(k, typed) {
  const s = socialOf(k), t = typeof typed === 'string' ? typed.trim() : ''; if (!s) return { why: 'Choose one from the list.' }; const ask = s.make ? `Type the ${s.name} name, such as @jofa, or paste the full link.` : `Paste the full ${s.name} link.`; if (!t || t.length > 300 || /\s/.test(t)) return { why: ask };
  if (s.make && /^@?[\w.-]{2,60}$/.test(t) && !/^www\./i.test(t) && !s.hosts.some(h => t.toLowerCase().endsWith(h))) return { url: s.make(t.replace(/^@/, '')) };
  try { const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`), h = u.hostname; if (u.protocol === 'https:' && !u.username && !u.password && !u.port && s.hosts.some(x => h === x || h.endsWith('.' + x))) return u.pathname.length > 1 ? { url: u.href } : { why: `That is only the front page of ${s.name}. Paste the link of JOFA’s own page.` }; } catch { /* said below */ }
  return { why: `That is not a ${s.name} link. ${ask}` };
}
