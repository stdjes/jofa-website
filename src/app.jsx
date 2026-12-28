import { Home, Plain } from './home.jsx';
import { PAGES } from './pages.jsx';
import { Loader } from './shell.jsx';
import { Site } from './tools.jsx';
import { useWords } from './words.jsx';
export const App = ({ view }) => { useWords(view.site.words); const Page = PAGES[view.name]; return <Site value={view.site}><Loader />{view.name === 'home' ? <Home data={view.data} /> : Page ? <Page data={view.data} at={view.path} /> : <Plain view={view} />}</Site>; };
