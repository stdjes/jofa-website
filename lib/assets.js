// Which built script and styles a page needs.
import { manifest } from '#platform';
const M = manifest();
export const fileOf = k => M[k].file;
export const cssOf = (k, seen = new Set()) => { if (seen.has(k)) return []; seen.add(k); return [...(M[k]?.imports || []).flatMap(i => cssOf(i, seen)), ...(M[k]?.css || [])]; };
