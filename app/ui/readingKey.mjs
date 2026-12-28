const MIRRORED = { ArrowLeft: 'ArrowRight', ArrowRight: 'ArrowLeft' };

/** The key, with left and right swapped where text runs from right to left. */
export const readingKey = ({ key }) =>
  (document.documentElement.dir === 'rtl' && MIRRORED[key]) || key;
