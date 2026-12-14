const Pager = (() => {
	const CONFIGS = {
		blog: {
			api: '/wp-json/custom-store/v1/blog',
			perPage: 9,
			urlMode: 'path',
			listSel: '.blog__list',
			pagSel: '.blog__pagination',
		},
		catalog: {
			api: '/wp-json/custom-store/v1/catalog',
			perPage: 9,
			urlMode: 'query',
			listSel: '.catalog__list',
			pagSel: '.catalog__pagination',
			filterSel: '.catalog-filter',
			sortSel: '.catalog__sort select[name="sort"]',
		},
		testimonials: {
			api: '/wp-json/custom-store/v1/testimonials',
			perPage: 9,
			urlMode: 'query',
			listSel: '.testimonials-page__list',
			pagSel: '.testimonials-page__pagination',
		},
	};

	function init(section) {
		const key = section.dataset.pager;
		const cfg = CONFIGS[key];
		if (!cfg) return;

		const api = wpData.fetchBase + cfg.api;
		const list = section.querySelector(cfg.listSel);
		const anchor = section.querySelector('[data-pagination-anchor]') || section;
		const pagBlocks = [...section.querySelectorAll(cfg.pagSel)];
		const filterEl = cfg.filterSel ? section.querySelector(cfg.filterSel) : null;
		const sortEl = cfg.sortSel ? section.querySelector(cfg.sortSel) : null;

		// The catalog sorter has a fixed option list. SlimSelect's options
		// observer can otherwise feed its own updateOptions() DOM rewrite back
		// into setData() every ~100 ms, continuously repainting the control.
		// PageSpeed can execute this non-module bundle before main.js creates
		// SlimSelect, while DOMContentLoaded still runs after deferred modules.
		// The same applies to the filter selects. Their dropdowns (the category
		// list is long and searchable) also always open downwards: in "auto"
		// mode SlimSelect re-measures every 500 ms and on scroll, so the list
		// jumped above/below the field while typing or scrolling.
		const filterSelects = filterEl ? [...filterEl.querySelectorAll('select')] : [];
		const stabilizeSortWidget = () => {
			if (sortEl?.slim?.select) sortEl.slim.select.onOptionsChange = null;
			filterSelects.forEach(el => {
				if (!el.slim?.select) return;
				el.slim.select.onOptionsChange = null;
				el.slim.settings.openPosition = 'down';
			});
		};
		stabilizeSortWidget();
		if ((sortEl || filterSelects.length) && document.readyState === 'loading') {
			document.addEventListener('DOMContentLoaded', stabilizeSortWidget, { once: true });
		}

		const spritesUrl = section.querySelector('use')?.getAttribute('href')?.split('#')[0] ?? '';

		const filterParamNames = new Set(['page']);
		filterEl?.querySelectorAll('[name]').forEach(el => filterParamNames.add(el.name));
		if (sortEl) filterParamNames.add(sortEl.name);

		let lastQueryKey = null;
		let activeController = null;
		let activeQueryKey = null;
		let latestRequestId = 0;
		let restoringControls = false;
		const REQUEST_TIMEOUT_MS = 8000;

		function collectFilters() {
			const f = {};
			filterEl?.querySelectorAll('select, input[type="checkbox"], input[type="hidden"]').forEach(el => {
				if (el.type === 'checkbox') {
					if (el.checked) f[el.name] = el.value;
				} else if (el.value) {
					f[el.name] = el.value;
				}
			});
			if (sortEl?.value) f[sortEl.name] = sortEl.value;
			return f;
		}

		// Seed the guard with the state the page was actually rendered with
		// server-side, so a spurious "change" fired during widget init (before
		// the visitor touches anything) is recognized as a no-op too, instead
		// of causing one redundant re-fetch/re-render on every page load.
		lastQueryKey = new URLSearchParams({ page: pageFromUrl(), per_page: cfg.perPage, ...collectFilters() }).toString();

		// SlimSelect dispatches synthetic "change" events when it re-syncs its
		// widget (on some devices, e.g. iOS Safari, while a page request is in
		// flight). Only a real change of filter/sort values may reset to page 1;
		// otherwise such an event aborts the requested page or reloads page 1.
		const filtersKey = f => new URLSearchParams(f).toString();
		let lastFiltersKey = filtersKey(collectFilters());
		let activeFiltersKey = null;

		function applyFiltersFromUrl() {
			const params = new URLSearchParams(window.location.search);
			filterEl?.querySelectorAll('select, input[type="checkbox"], input[type="hidden"]').forEach(el => {
				const val = params.get(el.name);
				if (el.type === 'checkbox') el.checked = val === el.value;
				else if (val !== null) setSelectValue(el, val);
			});
			if (sortEl) {
				const val = params.get(sortEl.name);
				if (val !== null) setSelectValue(sortEl, val);
			}
		}

		function setSelectValue(select, value) {
			if (select.slim) select.slim.setSelected(value, false);
			else select.value = value;
		}

		function urlFor(page, filters) {
			if (cfg.urlMode === 'path') {
				const url = new URL(window.location.href);
				const base = url.pathname.replace(/\/page\/\d+\/?$/, '').replace(/\/$/, '');
				url.pathname = page > 1 ? `${base}/page/${page}/` : `${base}/`;
				return url;
			}

			const url = new URL(window.location.href);
			filterParamNames.forEach(k => url.searchParams.delete(k));
			Object.entries(filters).forEach(([k, v]) => url.searchParams.set(k, v));
			if (page > 1) url.searchParams.set('page', page);
			return url;
		}

		async function goToPage(page, filters) {
			const f = filters ?? collectFilters();
			const params = new URLSearchParams({ page, per_page: cfg.perPage, ...f });
			const queryKey = params.toString();

			if (queryKey === activeQueryKey) return;
			if (queryKey === lastQueryKey) {
				if (activeController) {
					latestRequestId += 1;
					activeController.abort();
					activeController = null;
					activeQueryKey = null;
					activeFiltersKey = null;
					if (key !== 'catalog') section.classList.remove('is-page-changing');
					section.removeAttribute('aria-busy');
				}
				return;
			}

			activeController?.abort();
			const controller = new AbortController();
			const requestId = ++latestRequestId;
			let timedOut = false;
			activeController = controller;
			activeQueryKey = queryKey;
			activeFiltersKey = filtersKey(f);
			if (key !== 'catalog') section.classList.add('is-page-changing');
			section.setAttribute('aria-busy', 'true');
			const timeout = window.setTimeout(() => {
				timedOut = true;
				controller.abort();
			}, REQUEST_TIMEOUT_MS);

			try {
				const res = await fetch(`${api}?${params}`, {
					signal: controller.signal,
					headers: { Accept: 'application/json' },
				});
				if (!res.ok) throw new Error(res.statusText);

				const data = await res.json();
				if (requestId !== latestRequestId) return;
				const items = data.items ?? data.posts;
				if (!Array.isArray(items) || !data.pagination) {
					throw new Error('Invalid catalog response');
				}

				list.innerHTML = items.map(i => i.html).join('');
				pagBlocks.forEach(block => renderPagination(block, data.pagination));
				pushUrl(page, f);
				anchor?.scrollIntoView({ behavior: "auto", block: 'start' });
				document.dispatchEvent(new Event("pager:updated"));
				lastQueryKey = queryKey;
				lastFiltersKey = filtersKey(f);
			} catch (err) {
				if (requestId !== latestRequestId || (err.name === 'AbortError' && !timedOut)) return;
				console.error('[Pager]', err);
				// The server-rendered catalog accepts the same query parameters. If
				// AJAX is unavailable, normal navigation guarantees a correct list
				// instead of leaving the selected label and products out of sync.
				window.location.assign(urlFor(page, f));
			} finally {
				window.clearTimeout(timeout);
				if (requestId === latestRequestId) {
					activeController = null;
					activeQueryKey = null;
					activeFiltersKey = null;
					if (key !== 'catalog') section.classList.remove('is-page-changing');
					section.removeAttribute('aria-busy');
				}
			}
		}

		function renderPagination(block, pag) {
			const isMobile = block.classList.contains('visible-on-mobile');
			const pages = isMobile ? pag.mobile : pag.desktop;

			block.innerHTML =
				renderArrow(pag.prev_url, pag.current - 1, 'prev') +
				pages.map(renderPageBtn).join('') +
				renderArrow(pag.next_url, pag.current + 1, 'next');
		}

		function renderArrow(url, page, dir) {
			const id = dir === 'prev' ? 'slider-arrow-left' : 'slider-arrow-right';
			const label = dir === 'prev' ? 'Минула сторінка' : 'Наступна сторінка';
			const svg = `<svg width="15" height="15"><use href="${spritesUrl}#${id}"/></svg>`;

			return url
				? `<a href="${url}" data-page="${page}" class="pagination__arrow" aria-label="${label}">${svg}</a>`
				: `<span class="pagination__arrow" aria-disabled="true" aria-label="${label}">${svg}</span>`;
		}

		function renderPageBtn({ page, url, current }) {
			return current
				? `<span class="pagination__current">${page}</span>`
				: `<a href="${url}" data-page="${page}" class="pagination__link">${page}</a>`;
		}

		function pushUrl(page, filters) {
			const url = urlFor(page, filters);
			const method = url.href === window.location.href ? 'replaceState' : 'pushState';
			history[method]({ pager: key, page }, '', url);
		}

		function pageFromUrl() {
			if (cfg.urlMode === 'path') {
				const m = window.location.pathname.match(/\/page\/(\d+)/);
				return m ? parseInt(m[1], 10) : 1;
			}
			return parseInt(new URLSearchParams(window.location.search).get('page') || '1', 10);
		}

		pagBlocks.forEach(block => {
			block.addEventListener('click', e => {
				const link = e.target.closest('a.pagination__arrow, a.pagination__link');
				if (!link) return;
				e.preventDefault();
				goToPage(parseInt(link.dataset.page, 10));
			});
		});

		function onControlsChange() {
			if (restoringControls) return;
			if (filtersKey(collectFilters()) === (activeFiltersKey ?? lastFiltersKey)) return;
			goToPage(1);
		}

		if (filterEl) filterEl.addEventListener('change', onControlsChange);
		if (sortEl) sortEl.addEventListener('change', onControlsChange);

		window.addEventListener('popstate', e => {
			if (e.state?.pager !== key) return;
			restoringControls = true;
			applyFiltersFromUrl();
			goToPage(e.state?.page ?? pageFromUrl(), collectFilters());
			window.setTimeout(() => { restoringControls = false; }, 0);
		});
	}

	document.querySelectorAll('[data-pager]').forEach(init);
})();
