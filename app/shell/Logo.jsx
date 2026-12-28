// The logo in the colors of the theme. A light runs through it while data moves,
// as in the desktop app. Both drawings have the same outline, so nothing jumps.
import scanner from '../../assets/logo/scanner.svg?raw';
import still from '../../assets/logo/still.svg?raw';
import name from '../../assets/logo/name.svg?raw';
import './Logo.css';

const pictures = {
  moving: { __html: scanner },
  still: { __html: still },
  name: { __html: name },
};
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

export function Logo({ moving }) {
  const state = moving && !calm.matches ? 'moving' : 'still';
  return (
    <span
      class="syncshell-logo"
      role="img"
      aria-label="Syncshell, backend: Syncthing"
    >
      <span
        class="syncshell-mark"
        data-state={state}
        aria-hidden="true"
        dangerouslySetInnerHTML={pictures[state]}
      />
      <span
        class="syncshell-name"
        aria-hidden="true"
        dangerouslySetInnerHTML={pictures.name}
      />
    </span>
  );
}
