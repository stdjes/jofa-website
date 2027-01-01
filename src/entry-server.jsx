import { renderToString } from 'react-dom/server';
import changelog from '../CHANGELOG.md?raw';
import guide from '../UPDATE-GUIDE.md?raw';
import { App } from './app.jsx';
export const render = view => renderToString(<App view={view} />);
export { changelog, guide };
