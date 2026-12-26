import { Home, Plain } from './home.jsx';
import { PAGES } from './pages.jsx';
import { Loader } from './shell.jsx';
export const App = ({ view }) => { const Page = PAGES[view.name]; return <><Loader />{view.name === 'home' ? <Home data={view.data} /> : Page ? <Page data={view.data} at={view.path} /> : <Plain view={view} />}</>; };
