import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';
const start = (d) => createRoot(document.getElementById('root')).render(<App boot={d || {}} />);
const hot = window.claude?.hot;
if (hot?.ready) hot.ready(start); else start(hot?.data);
