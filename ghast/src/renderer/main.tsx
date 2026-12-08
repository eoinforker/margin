import { createRoot } from 'react-dom/client';
import './styles.css';
import './ghast.css';
import './onboarding.css';
import './palette.css';
import './grid.css';
import './places.css';
import './studio.css';
import './settings.css';
import './chrome.css';
import { App } from './app';
import { IslandView } from './island';
import { OverlayView } from './overlay';

const hash = location.hash.replace(/^#/, '');
const root = createRoot(document.getElementById('root')!);
if (hash === 'island') { document.body.classList.add('island-body'); root.render(<IslandView />); }
else if (hash.startsWith('overlay/')) {
  const [, token, mode] = hash.split('/');
  document.body.classList.add('overlay-body');
  root.render(<OverlayView token={token} mode={mode === 'record' ? 'record' : 'shot'} />);
} else root.render(<App initialRoute={hash} />);
