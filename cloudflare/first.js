// On Cloudflare the site starts with the invented samples. The real content is then brought over by copy.js,
// so nobody's name is ever part of the code that is uploaded.
import sample from '../seed/sample.json';
export const first = () => structuredClone(sample);
