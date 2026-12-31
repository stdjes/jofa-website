// Where the first content comes from on a computer: the owner's own file, or invented samples for anyone else.
import fs from 'node:fs';
import path from 'node:path';
const read = f => { try { return JSON.parse(fs.readFileSync(path.join(import.meta.dirname, f), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } };
export const first = () => read('local.json') || read('sample.json');
