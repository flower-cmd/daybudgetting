/**
 * 日日手帳 — 混合式時光回顧頁（回憶時光機輪播 + 年月折疊列表 / 按月小卡滑動切換 + 搜尋篩選）
 */

import { MOODS, getMoodMeta } from '../categories.js';
import { photoStore } from '../photoStore.js';
import { store } from '../store.js';
import {
  escapeHtml,
  formatDisplayDate,
  formatMoney,
  formatMonthLabel,
  getMonthKey,
  getTodayStr,
} from '../utils.js';

export function createTimelineView({ onJumpToDate, onOpenLightbox }) {
  let searchQuery = '';
  let monthFilter = 'all';
  let moodFilter = 'all';
  let randomOffset = 0;
  const collapsedMonths = new Set();
  let initializedCollapse = false;

  /** 組合頂部「回憶時光機」輪播卡片（歷史上的今天、星號收藏、隨機回憶） */
  function buildMemoryCards() {
    const today = getTodayStr();
    const todayYear = Number(today.slice(0, 4));
    const todayMmDd = today.slice(5, 10);
    const allDates = store.getAllActiveDates();
    const cards = [];
    const usedDates = new Set();

    // 1. 歷史上的今天（前幾年同月同日）
    for (const date of allDates) {
      const yr = Number(date.slice(0, 4));
      if (yr < todayYear && date.slice(5, 10) === todayMmDd) {
        const diffYears = todayYear - yr;
        cards.push({
          kind: 'onthisday',
          badge: `🕰️ ${diffYears} 年前的今天`,
          date,
        });
        usedDates.add(date);
      }
    }

    // 2. ★ 星號收藏回憶
    const starredDates = allDates.filter((d) => store.getDiary(d)?.starred && !usedDates.has(d));
    for (const date of starredDates.slice(0, 4)) {
      cards.push({
        kind: 'starred',
        badge: '★ 星號收藏回憶',
        date,
      });
      usedDates.add(date);
    }

    // 3. 🎲 隨機回憶（優先挑選非今日的過往日記）
    const pool = allDates.filter(
      (d) => d !== today && !usedDates.has(d) && store.hasDiaryContent(store.getDiary(d))
    );
    const fallbackPool = pool.length > 0 ? pool : allDates.filter((d) => !usedDates.has(d));
    if (fallbackPool.length > 0) {
      const idx = randomOffset % fallbackPool.length;
      cards.push({
        kind: 'random',
        badge: '🎲 隨機回憶',
        date: fallbackPool[idx],
        canShuffle: fallbackPool.length > 1,
      });
    }

    return cards;
  }

  function filterDates() {
    const allDates = store.getAllActiveDates();
    const q = searchQuery.trim().toLowerCase();

    return allDates.filter((date) => {
      if (monthFilter !== 'all' && getMonthKey(date) !== monthFilter) {
        return false;
      }

      const diary = store.getDiary(date);
      if (moodFilter !== 'all') {
        if (!diary || diary.mood !== moodFilter) return false;
      }

      if (!q) return true;

      const txs = store.getTransactionsByDate(date);
      const diaryHaystack = [
        date,
        diary?.title || '',
        diary?.content || '',
        ...(diary?.tags || []),
        ...(diary?.photos || []).map((p) => p.caption || ''),
      ]
        .join(' ')
        .toLowerCase();

      if (diaryHaystack.includes(q)) return true;

      const txHaystack = txs
        .map((tx) => `${store.getCategoryById(tx.categoryId).name} ${tx.note || ''}`)
        .join(' ')
        .toLowerCase();

      return txHaystack.includes(q);
    });
  }

  function renderMemoryCarouselHtml() {
    const memories = buildMemoryCards();
    if (memories.length === 0) return '';

    return `
      <div class="memory-carousel-section">
        <div class="section-heading-row">
          <h2 class="section-heading">✨ 回憶時光機</h2>
          <span style="font-size:0.78rem;color:var(--text-muted);">左右滑動重溫過去</span>
        </div>
        <div class="memory-track" role="region" aria-label="回憶精選輪播">
          ${memories
            .map((mem) => {
              const info = formatDisplayDate(mem.date);
              const diary = store.getDiary(mem.date);
              const mood = diary?.mood ? getMoodMeta(diary.mood) : null;
              const photos = Array.isArray(diary?.photos) ? diary.photos : [];
              const firstPhoto = photos[0] || null;
              const firstPhotoUrl = firstPhoto ? photoStore.getCachedUrl(firstPhoto.id) : null;
              const totals = store.getDayTotals(mem.date);
              const title = diary?.title?.trim() || `${info.full} 的生活紀錄`;
              const excerpt =
                diary?.content?.trim() ||
                (photos.length > 0
                  ? `當日記錄了 ${photos.length} 張生活照片。`
                  : totals.count > 0
                  ? `當日記錄了 ${totals.count} 筆帳目。`
                  : '點擊前往查看詳情');

              return `
                <article class="memory-card is-${mem.kind}" data-jump-date="${mem.date}" role="button" tabindex="0">
                  <div class="memory-card-top">
                    <span class="memory-badge is-${mem.kind}">${mem.badge}</span>
                    ${
                      mem.canShuffle
                        ? '<button type="button" class="btn btn-sm btn-ghost" data-shuffle-memory style="padding:2px 7px;font-size:0.74rem;">換一篇</button>'
                        : `<span class="memory-date">${info.full}</span>`
                    }
                  </div>
                  ${
                    firstPhoto
                      ? `
                      <div class="memory-photo-banner" data-lightbox-date="${mem.date}" data-lightbox-photo="${escapeHtml(firstPhoto.id)}">
                        <img class="sensitive-media" data-photo-id="${escapeHtml(firstPhoto.id)}" ${firstPhotoUrl ? `src="${firstPhotoUrl}"` : ''} alt="${escapeHtml(firstPhoto.caption || title)}" loading="lazy" />
                        ${photos.length > 1 ? `<span class="memory-photo-badge">📷 ${photos.length} 張</span>` : ''}
                      </div>
                    `
                      : ''
                  }
                  <h3 class="memory-title sensitive-text">${escapeHtml(title)}</h3>
                  <p class="memory-excerpt sensitive-text">${escapeHtml(excerpt)}</p>
                  <div class="memory-footer">
                    <span>${mood ? `${mood.emoji} ${mood.label}` : info.full}</span>
                    <span class="sensitive-amount">
                      ${totals.expense > 0 ? `支出 ${formatMoney(totals.expense)}` : totals.income > 0 ? `收入 ${formatMoney(totals.income)}` : photos.length > 0 ? `📷 ${photos.length} 張照片` : '純日記'}
                    </span>
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
  }

  function renderResultsHtml() {
    const viewMode = store.state.settings.timelineMode || 'list';
    const filtered = filterDates();

    if (filtered.length === 0) {
      return `
        <div class="card">
          <div class="empty-state">
            <div class="empty-state-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
            </div>
            <strong>找不到符合條件的紀錄</strong>
            <p>試著調整關鍵字、月份或心情篩選條件</p>
          </div>
        </div>
      `;
    }

    // 依年月分組
    const groupsMap = new Map();
    for (const date of filtered) {
      const mKey = getMonthKey(date);
      if (!groupsMap.has(mKey)) groupsMap.set(mKey, []);
      groupsMap.get(mKey).push(date);
    }

    const monthKeys = Array.from(groupsMap.keys());
    // 長期使用預設只展開最近 2 個月，其餘折疊避免滑到手痠
    if (!initializedCollapse && monthKeys.length > 2) {
      monthKeys.slice(2).forEach((mk) => collapsedMonths.add(mk));
      initializedCollapse = true;
    }

    return monthKeys
      .map((mKey) => {
        const dates = groupsMap.get(mKey);
        const isCollapsed = !searchQuery.trim() && collapsedMonths.has(mKey);
        let monthExpense = 0;
        let monthIncome = 0;
        for (const d of dates) {
          const t = store.getDayTotals(d);
          monthExpense += t.expense;
          monthIncome += t.income;
        }

        const bodyHtml =
          viewMode === 'cards'
            ? `
              <div class="month-group-body month-cards-body">
                <div class="month-cards-toolbar">
                  <span>本月共 ${dates.length} 張手帳小卡（橫向滑動翻閱）</span>
                  <div class="carousel-nav-btns">
                    <button type="button" class="btn btn-sm btn-soft" data-scroll-track="${mKey}" data-scroll-dir="-1" aria-label="向左滑動小卡">←</button>
                    <button type="button" class="btn btn-sm btn-soft" data-scroll-track="${mKey}" data-scroll-dir="1" aria-label="向右滑動小卡">→</button>
                  </div>
                </div>
                <div class="month-cards-track" id="cards-track-${mKey}">
                  ${dates
                    .map((date) => {
                      const info = formatDisplayDate(date);
                      const diary = store.getDiary(date);
                      const mood = diary?.mood ? getMoodMeta(diary.mood) : null;
                      const photos = Array.isArray(diary?.photos) ? diary.photos : [];
                      const firstPhoto = photos[0] || null;
                      const firstPhotoUrl = firstPhoto ? photoStore.getCachedUrl(firstPhoto.id) : null;
                      const totals = store.getDayTotals(date);
                      const title =
                        diary?.title?.trim() ||
                        (diary?.content?.trim()
                          ? '無標題日記'
                          : photos.length > 0
                          ? '當日照片紀錄'
                          : '當日記帳紀錄');
                      const body =
                        diary?.content?.trim() ||
                        (photos.length > 0
                          ? firstPhoto?.caption || `記錄了 ${photos.length} 張照片，點擊檢視或補寫心情。`
                          : `記錄了 ${totals.count} 筆帳目，點擊可補寫今日心情。`);

                      return `
                        <article class="journal-swipe-card" data-jump-date="${date}" role="button" tabindex="0">
                          <div class="swipe-card-head">
                            <div>
                              <span class="swipe-card-date">${info.monthDay}</span>
                              <span class="swipe-card-weekday">${info.year} · ${info.weekday}</span>
                            </div>
                            <div style="display:flex;align-items:center;gap:5px;">
                              ${diary?.starred ? '<span style="color:var(--star);font-size:1rem;" title="星號收藏">★</span>' : ''}
                              ${
                                mood
                                  ? `<span class="mood-insight-pill" style="background:${mood.bg};color:${mood.fg};">${mood.emoji} ${mood.label}</span>`
                                  : ''
                              }
                            </div>
                          </div>

                          ${
                            firstPhoto
                              ? `
                              <div class="swipe-card-photo-banner" data-lightbox-date="${date}" data-lightbox-photo="${escapeHtml(firstPhoto.id)}">
                                <img class="sensitive-media" data-photo-id="${escapeHtml(firstPhoto.id)}" ${firstPhotoUrl ? `src="${firstPhotoUrl}"` : ''} alt="${escapeHtml(firstPhoto.caption || title)}" loading="lazy" />
                                ${photos.length > 1 ? `<span class="memory-photo-badge">📷 ${photos.length} 張</span>` : ''}
                              </div>
                            `
                              : ''
                          }

                          <div class="swipe-card-body">
                            <h4 class="swipe-card-title sensitive-text">${escapeHtml(title)}</h4>
                            <p class="swipe-card-text sensitive-text">${escapeHtml(body)}</p>
                            ${
                              diary?.tags?.length
                                ? `<div class="tag-list">${diary.tags
                                    .slice(0, 3)
                                    .map((t) => `<span class="tag-chip">#${escapeHtml(t)}</span>`)
                                    .join('')}</div>`
                                : ''
                            }
                          </div>

                          <div class="swipe-card-footer">
                            <span style="color:var(--text-muted);font-weight:500;">${totals.count > 0 ? `${totals.count} 筆帳目` : photos.length > 0 ? `📷 ${photos.length} 張照片` : '純日記'}</span>
                            <span class="${totals.expense > 0 ? 'amt-expense' : 'amt-income'} sensitive-amount">
                              ${
                                totals.expense > 0
                                  ? `支出 ${formatMoney(totals.expense)}`
                                  : totals.income > 0
                                  ? `收入 ${formatMoney(totals.income)}`
                                  : '前往編輯 →'
                              }
                            </span>
                          </div>
                        </article>
                      `;
                    })
                    .join('')}
                </div>
              </div>
            `
            : `
              <div class="month-group-body timeline-list-body">
                ${dates
                  .map((date) => {
                    const info = formatDisplayDate(date);
                    const diary = store.getDiary(date);
                    const mood = diary?.mood ? getMoodMeta(diary.mood) : null;
                    const photos = Array.isArray(diary?.photos) ? diary.photos : [];
                    const totals = store.getDayTotals(date);
                    const txs = store.getTransactionsByDate(date);
                    const title =
                      diary?.title?.trim() ||
                      (diary?.content?.trim()
                        ? '無標題日記'
                        : photos.length > 0
                        ? '當日照片紀錄'
                        : '當日記帳');
                    const excerpt =
                      diary?.content?.trim() ||
                      txs
                        .slice(0, 3)
                        .map((tx) => `${store.getCategoryById(tx.categoryId).name}${tx.note ? `(${tx.note})` : ''}`)
                        .join('、');

                    return `
                      <article class="timeline-row" data-jump-date="${date}" role="button" tabindex="0">
                        <div class="timeline-date-stamp">
                          <span class="stamp-day">${String(info.day).padStart(2, '0')}</span>
                          <span class="stamp-weekday">${info.weekday}</span>
                        </div>
                        <div class="timeline-row-content">
                          <div class="timeline-row-top">
                            <div class="timeline-row-title-group">
                              ${diary?.starred ? '<span style="color:var(--star);" title="星號收藏">★</span>' : ''}
                              <span class="timeline-row-title sensitive-text">${escapeHtml(title)}</span>
                              ${
                                mood
                                  ? `<span class="mood-insight-pill" style="background:${mood.bg};color:${mood.fg};padding:2px 7px;font-size:0.72rem;">${mood.emoji} ${mood.label}</span>`
                                  : ''
                              }
                              ${
                                photos.length > 0
                                  ? `<span class="photo-count-pill">📷 ${photos.length}</span>`
                                  : ''
                              }
                            </div>
                            <div class="timeline-tx-pills">
                              ${
                                totals.expense > 0
                                  ? `<span class="tx-mini-pill amt-expense sensitive-amount">支 ${formatMoney(totals.expense)}</span>`
                                  : ''
                              }
                              ${
                                totals.income > 0
                                  ? `<span class="tx-mini-pill amt-income sensitive-amount">收 ${formatMoney(totals.income)}</span>`
                                  : ''
                              }
                            </div>
                          </div>
                          ${excerpt ? `<p class="timeline-row-excerpt sensitive-text">${escapeHtml(excerpt)}</p>` : ''}
                          ${
                            photos.length > 0
                              ? `
                              <div class="timeline-photo-strip">
                                ${photos
                                  .slice(0, 4)
                                  .map((p, idx) => {
                                    const cachedUrl = photoStore.getCachedUrl(p.id);
                                    const extraCount = idx === 3 && photos.length > 4 ? photos.length - 4 : 0;
                                    return `
                                      <div class="timeline-photo-mini" data-lightbox-date="${date}" data-lightbox-photo="${escapeHtml(p.id)}">
                                        <img class="sensitive-media" data-photo-id="${escapeHtml(p.id)}" ${cachedUrl ? `src="${cachedUrl}"` : ''} alt="${escapeHtml(p.caption || title)}" loading="lazy" />
                                        ${extraCount > 0 ? `<span class="photo-more-overlay">+${extraCount}</span>` : ''}
                                      </div>
                                    `;
                                  })
                                  .join('')}
                              </div>
                            `
                              : ''
                          }
                          ${
                            diary?.tags?.length
                              ? `<div class="tag-list">${diary.tags
                                  .map((t) => `<span class="tag-chip">#${escapeHtml(t)}</span>`)
                                  .join('')}</div>`
                              : ''
                          }
                        </div>
                      </article>
                    `;
                  })
                  .join('')}
              </div>
            `;

        return `
          <section class="month-group ${isCollapsed ? 'is-collapsed' : ''}" data-month-group="${mKey}">
            <button type="button" class="month-group-header" data-toggle-month="${mKey}" aria-expanded="${!isCollapsed}">
              <div class="month-group-left">
                <span class="month-group-title">${formatMonthLabel(mKey)}</span>
                <span class="month-group-count">${dates.length} 天</span>
              </div>
              <div class="month-group-right">
                ${monthExpense > 0 ? `<span class="amt-expense sensitive-amount">支 ${formatMoney(monthExpense)}</span>` : ''}
                ${monthIncome > 0 ? `<span class="amt-income sensitive-amount">收 ${formatMoney(monthIncome)}</span>` : ''}
                <svg class="month-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>
              </div>
            </button>
            ${bodyHtml}
          </section>
        `;
      })
      .join('');
  }

  function bindResultEvents(resultsEl) {
    resultsEl.querySelectorAll('[data-toggle-month]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mKey = btn.dataset.toggleMonth;
        if (collapsedMonths.has(mKey)) collapsedMonths.delete(mKey);
        else collapsedMonths.add(mKey);
        resultsEl.innerHTML = renderResultsHtml();
        bindResultEvents(resultsEl);
      });
    });

    resultsEl.querySelectorAll('[data-scroll-track]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const track = resultsEl.querySelector(`#cards-track-${btn.dataset.scrollTrack}`);
        if (track) {
          const dir = Number(btn.dataset.scrollDir);
          track.scrollBy({ left: dir * 304, behavior: 'smooth' });
        }
      });
    });

    resultsEl.querySelectorAll('[data-lightbox-photo]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        if (onOpenLightbox) {
          onOpenLightbox({ date: el.dataset.lightboxDate, photoId: el.dataset.lightboxPhoto });
        }
      });
    });

    resultsEl.querySelectorAll('[data-jump-date]').forEach((el) => {
      const go = () => onJumpToDate(el.dataset.jumpDate);
      el.addEventListener('click', (e) => {
        if (e.target.closest('[data-lightbox-photo]')) return;
        go();
      });
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          go();
        }
      });
    });

    photoStore.hydratePhotoImages(resultsEl);
  }

  function render(container) {
    const viewMode = store.state.settings.timelineMode || 'list';
    const allDates = store.getAllActiveDates();
    const availableMonths = Array.from(new Set(allDates.map(getMonthKey)));

    container.innerHTML = `
      <section class="view-section" aria-label="時光回顧與搜尋">
        ${renderMemoryCarouselHtml()}

        <!-- 搜尋、篩選與檢視模式切換 -->
        <div class="card timeline-controls">
          <div class="timeline-search-row">
            <div class="search-input-wrap">
              <svg class="search-input-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
              <input
                type="search"
                class="input"
                id="timeline-search-input"
                value="${escapeHtml(searchQuery)}"
                placeholder="搜尋日記內容、標題、標籤或帳目備註..."
                aria-label="搜尋日記與帳目"
              />
            </div>
          </div>
          <div class="timeline-filter-row">
            <div class="timeline-selects">
              <select class="select" id="timeline-month-select" aria-label="篩選月份">
                <option value="all" ${monthFilter === 'all' ? 'selected' : ''}>全部月份</option>
                ${availableMonths
                  .map(
                    (m) =>
                      `<option value="${m}" ${monthFilter === m ? 'selected' : ''}>${formatMonthLabel(m)}</option>`
                  )
                  .join('')}
              </select>
              <select class="select" id="timeline-mood-select" aria-label="篩選心情">
                <option value="all" ${moodFilter === 'all' ? 'selected' : ''}>全部心情</option>
                ${MOODS.map(
                  (m) =>
                    `<option value="${m.id}" ${moodFilter === m.id ? 'selected' : ''}>${m.emoji} ${m.label}</option>`
                ).join('')}
              </select>
            </div>

            <div class="segmented" role="tablist" aria-label="時間軸顯示模式">
              <button
                type="button"
                class="segmented-btn ${viewMode === 'list' ? 'is-active' : ''}"
                data-timeline-mode="list"
              >
                年月列表
              </button>
              <button
                type="button"
                class="segmented-btn ${viewMode === 'cards' ? 'is-active' : ''}"
                data-timeline-mode="cards"
              >
                按月小卡
              </button>
            </div>
          </div>
        </div>

        <div id="timeline-results" style="display:flex;flex-direction:column;gap:14px;">
          ${renderResultsHtml()}
        </div>
      </section>
    `;

    // 綁定回憶卡片事件
    container.querySelectorAll('.memory-card [data-lightbox-photo]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        if (onOpenLightbox) {
          onOpenLightbox({ date: el.dataset.lightboxDate, photoId: el.dataset.lightboxPhoto });
        }
      });
    });

    container.querySelectorAll('.memory-card').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('[data-shuffle-memory]') || e.target.closest('[data-lightbox-photo]')) return;
        onJumpToDate(card.dataset.jumpDate);
      });
    });

    photoStore.hydratePhotoImages(container);

    const shuffleBtn = container.querySelector('[data-shuffle-memory]');
    if (shuffleBtn) {
      shuffleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        randomOffset += 1;
        render(container);
      });
    }

    const resultsEl = container.querySelector('#timeline-results');
    bindResultEvents(resultsEl);

    // 搜尋輸入僅更新結果區，避免失去焦點
    const searchInput = container.querySelector('#timeline-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        resultsEl.innerHTML = renderResultsHtml();
        bindResultEvents(resultsEl);
      });
    }

    const monthSelect = container.querySelector('#timeline-month-select');
    if (monthSelect) {
      monthSelect.addEventListener('change', (e) => {
        monthFilter = e.target.value;
        resultsEl.innerHTML = renderResultsHtml();
        bindResultEvents(resultsEl);
      });
    }

    const moodSelect = container.querySelector('#timeline-mood-select');
    if (moodSelect) {
      moodSelect.addEventListener('change', (e) => {
        moodFilter = e.target.value;
        resultsEl.innerHTML = renderResultsHtml();
        bindResultEvents(resultsEl);
      });
    }

    container.querySelectorAll('[data-timeline-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.dataset.timelineMode;
        if (store.state.settings.timelineMode !== nextMode) {
          store.updateSettings({ timelineMode: nextMode });
        }
      });
    });
  }

  return { render };
}
