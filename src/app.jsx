import { Home, Plain } from './home.jsx';
import { Loader } from './shell.jsx';
export const App = ({ view }) => <><Loader />{view.name === 'home' ? <Home data={view.data} /> : <Plain view={view} />}</>;
