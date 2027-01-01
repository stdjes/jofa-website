import { renderToString } from 'react-dom/server';
import changelog from '../CHANGELOG.md?raw';
import { App } from './app.jsx';
export const render = view => renderToString(<App view={view} />);
// The PDF guide of each version, by its name, ready to attach to an email.
const guides = Object.fromEntries(Object.entries(import.meta.glob('../guides/*.pdf', { query: '?inline', import: 'default', eager: true })).map(([f, url]) => [f.slice(10, -4), url.slice(url.indexOf(',') + 1)]));
export { changelog, guides };
