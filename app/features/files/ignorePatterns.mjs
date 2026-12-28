// Copyright (C) 2026 The Syncshell Authors.
// SPDX-License-Identifier: MPL-2.0

const escaped = (letter) => letter.replace(/[\\^$.*+?()[\]{}|/-]/g, '\\$&');

function globSource(glob) {
  const letters = [...glob];
  let source = '';
  let braces = 0;
  for (let at = 0; at < letters.length; at++) {
    const letter = letters[at];
    if (letter === '*') {
      if (letters[at + 1] === '*') {
        at++;
        source += '.*';
      } else source += '[^/]*';
    } else if (letter === '?') source += '[^/]';
    else if (letter === '\\') source += escaped(letters[++at] ?? '\\');
    else if (letter === '{') {
      braces++;
      source += '(?:';
    } else if (letter === '}' && braces) {
      braces--;
      source += ')';
    } else if (letter === ',' && braces) source += '|';
    else if (letter === '[' && letters.indexOf(']', at) > at) {
      const end = letters.indexOf(']', at);
      const negated = letters[at + 1] === '!';
      const inside = letters.slice(at + (negated ? 2 : 1), end).join('');
      source +=
        '[' + (negated ? '^' : '') + inside.replace(/[\\^[]/g, '\\$&') + ']';
      at = end;
    } else source += escaped(letter);
  }
  return source;
}

/**
 * Tells which paths a folder ignores. Takes the patterns as Syncthing expands
 * them: includes are resolved, and each one stands for a whole path. The first
 * one that matches decides.
 *
 * @param {string[] | null | undefined} expanded
 * @returns {(path: string) => boolean}
 */
export function ignoreMatcher(expanded) {
  const rules = (expanded || []).map((line) => {
    const [, flags, glob] = /^((?:\(\?[id]\)|!)*)(.*)$/su.exec(line);
    try {
      return {
        ignores: !flags.includes('!'),
        path: new RegExp(
          '^' + globSource(glob.replace(/^\//, '')) + '$',
          flags.includes('(?i)') ? 'isu' : 'su',
        ),
      };
    } catch {
      return null;
    }
  });
  return (path) =>
    rules.find((rule) => rule?.path.test(path))?.ignores ?? false;
}
