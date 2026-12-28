// One line of typed text, without hidden characters. Stops with the given sentence when it is empty or too long.
import { Halt } from './halt.js';
export const text = (v, max, m) => { const s = typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim() : ''; if (!s || s.length > max) throw new Halt(422, m); return s; };
