import { useLocale } from '../core/locale/LocaleContext.jsx';
import { pageSizes, paginationPages } from './pagination.mjs';

export function Pagination({ page, perpage, total, onPage, onSize }) {
  const { t } = useLocale();
  const pages = paginationPages(page, total, perpage);
  const last = Math.ceil(total / perpage);
  const sizes = pageSizes(total);
  function change(event, next) {
    event.preventDefault();
    if (typeof next === 'number' && next >= 1 && next <= last && next !== page)
      onPage(next);
  }
  return (
    <>
      {pages.length > 1 && (
        <ul class="pagination">
          <li class={page === 1 ? 'disabled' : ''}>
            <a
              href="#previous"
              aria-label={t('Previous')}
              aria-disabled={page === 1}
              onClick={(event) => change(event, page - 1)}
            >
              &lsaquo;
            </a>
          </li>
          {pages.map((item) => {
            const number = item.type === 'page' ? item.number : null;
            return (
              <li
                key={number ?? item.position}
                class={number === page ? 'active' : number ? '' : 'disabled'}
              >
                <a
                  href={number ? `#page-${number}` : '#page-gap'}
                  aria-current={number === page ? 'page' : undefined}
                  aria-disabled={!number}
                  onClick={(event) => change(event, number)}
                >
                  {number ?? '...'}
                </a>
              </li>
            );
          })}
          <li class={page === last ? 'disabled' : ''}>
            <a
              href="#next"
              aria-label={t('Next')}
              aria-disabled={page === last}
              onClick={(event) => change(event, page + 1)}
            >
              &rsaquo;
            </a>
          </li>
        </ul>
      )}
      {sizes.length > 0 && (
        <ul class="pagination pull-right">
          {sizes.map((size) => (
            <li
              key={size}
              class={size === Math.min(perpage, sizes.at(-1)) ? 'active' : ''}
            >
              <a
                href="#page-size"
                onClick={(event) => {
                  event.preventDefault();
                  onPage(Math.min(page, Math.max(1, Math.ceil(total / size))));
                  onSize(size);
                }}
              >
                {size}
              </a>
            </li>
          ))}
        </ul>
      )}
      <div class="clearfix" />
    </>
  );
}
