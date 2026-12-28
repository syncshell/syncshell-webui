// The logo in the colors of the theme. A light runs through it while data moves,
// as in the desktop app. Both drawings have the same outline, so nothing jumps.
import scanner from '../../assets/logo/scanner.svg?raw';
import still from '../../assets/logo/still.svg?raw';
import word from '../../assets/logo/word.svg?raw';
import './Logo.css';

const pictures = {
  moving: { __html: scanner },
  still: { __html: still },
  word: { __html: word },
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
      <span class="syncshell-name">
        <span
          class="syncshell-word"
          aria-hidden="true"
          dangerouslySetInnerHTML={pictures.word}
        />
        {/* As wide as the name above it, whatever font there is. */}
        <svg class="syncshell-backend" viewBox="0 0 104 9" aria-hidden="true">
          <text x="1.5" y="9" textLength="99.5" lengthAdjust="spacingAndGlyphs">
            (BACKEND: SYNCTHING)
          </text>
        </svg>
      </span>
    </span>
  );
}
