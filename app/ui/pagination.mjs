// Copyright 2014 Michael Bromley
// SPDX-License-Identifier: MIT
// see licenses/angular-utils-pagination.txt

const page = (number) => ({ type: 'page', number });
const gap = (position) => ({ type: 'gap', position });

export function paginationPages(current, itemCount, perPage) {
  const total = Math.ceil(itemCount / perPage);
  const range = 9;
  const half = 5;
  const start =
    total > range && current > half
      ? current > total - half
        ? total - range + 1
        : current - half + 1
      : 1;
  return Array.from({ length: Math.min(range, total) }, (_, index) => {
    if (index === 0) return page(1);
    if (index === range - 1) return page(total);
    if (
      total > range &&
      ((index === 1 && current > half) ||
        (index === range - 2 && current <= total - half))
    )
      return gap(index === 1 ? 'leading' : 'trailing');
    return page(start + index);
  });
}

const PAGE_SIZES = [10, 25, 50];

/** The page sizes that make a difference: none for a list that fits anyway. */
export function pageSizes(total) {
  const sizes = PAGE_SIZES.filter(
    (_, index) => index === 0 || total > PAGE_SIZES[index - 1],
  );
  return sizes.length > 1 ? sizes : [];
}
