/**
 * 日日手帳 — 今日整合視圖（日期切換＋可展開簡易月曆、日記自動儲存、當日記帳）
 */

import { MOODS, renderCategoryBubble } from '../categories.js';
import { MAX_PHOTOS_PER_DAY, photoStore } from '../photoStore.js';
import { store } from '../store.js';
import {
  debounce,
  escapeHtml,
  formatDisplayDate,
  formatMoney,
  formatMonthLabel,
  getDaysInMonth,
  getMonthKey,
  getTodayStr,
  shiftDate,
  shiftMonth,
} from '../utils.js';

const PRESET_TAGS = ['日常', '美食', '工作', '運動', '閱讀', '旅行'];

export function createTodayView({ onOpenCalc, onOpenLightbox, onToast, onChromeRefresh }) {
  let selectedDate = getTodayStr();
  let calendarOpen = false;
  let calendarMonth = getMonthKey(selectedDate);
  let isUploadingPhotos = false;

  function setDate(dateStr) {
    selectedDate = dateStr || getTodayStr();
    calendarMonth = getMonthKey(selectedDate);
  }

  function getDate() {
    return selectedDate;
  }

  function renderCalendarHtml() {
    const [year, month] = calendarMonth.split('-').map(Number);
    const firstWeekday = new Date(year, month - 1, 1).getDay();
    const totalDays = getDaysInMonth(year, month);
    const today = getTodayStr();
    const { diaryDates, ledgerDates } = store.getMonthIndicators(calendarMonth);

    const cells = [];
    for (let i = 0; i < firstWeekday; i += 1) {
      cells.push('<span class="cal-cell is-empty" aria-hidden="true"></span>');
    }

    for (let day = 1; day <= totalDays; day += 1) {
      const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const isSelected = dateStr === selectedDate;
      const isToday = dateStr === today;
      const hasDiary = diaryDates.has(dateStr);
      const hasLedger = ledgerDates.has(dateStr);

      cells.push(`
        <button
          type="button"
          class="cal-cell ${isToday ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''}"
          data-cal-date="${dateStr}"
          aria-label="${dateStr}${hasDiary ? ' 有日記' : ''}${hasLedger ? ' 有記帳' : ''}"
        >
          <span>${day}</span>
          <span class="cal-dots">
            ${hasDiary ? '<span class="cal-dot cal-dot-diary"></span>' : ''}
            ${hasLedger ? '<span class="cal-dot cal-dot-ledger"></span>' : ''}
          </span>
        </button>
      `);
    }

    return `
      <div class="mini-calendar-wrap" id="today-mini-cal" ${calendarOpen ? '' : 'hidden'}>
        <div class="cal-month-bar">
          <button type="button" class="icon-btn" data-cal-nav="-1" aria-label="上個月">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 18l-6-6 6-6"/></svg>
          </button>
          <span class="cal-month-title">${formatMonthLabel(calendarMonth)}</span>
          <button type="button" class="icon-btn" data-cal-nav="1" aria-label="下個月">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 18l6-6-6-6"/></svg>
          </button>
        </div>
        <div class="cal-weekdays">
          <span>日</span><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span>
        </div>
        <div class="cal-grid">${cells.join('')}</div>
        <div class="cal-legend">
          <span class="cal-legend-item"><span class="cal-dot cal-dot-diary"></span>日記</span>
          <span class="cal-legend-item"><span class="cal-dot cal-dot-ledger"></span>記帳</span>
        </div>
      </div>
    `;
  }

  function render(container) {
    const info = formatDisplayDate(selectedDate);
    const diary = store.getDiary(selectedDate) || {
      date: selectedDate,
      mood: '',
      title: '',
      content: '',
      tags: [],
      photos: [],
      starred: false,
    };
    const photos = Array.isArray(diary.photos) ? diary.photos : [];
    const remainingPhotoSlots = Math.max(0, MAX_PHOTOS_PER_DAY - photos.length);
    const txs = store.getTransactionsByDate(selectedDate);
    const totals = store.getDayTotals(selectedDate);
    const charCount = (diary.content || '').replace(/\s/g, '').length;

    container.innerHTML = `
      <section class="view-section" aria-label="今日日記與記帳">
        <!-- 頂部日期切換與可展開月曆 -->
        <div class="card date-bar-card">
          <div class="date-bar-row">
            <div class="date-nav-group">
              <button type="button" class="icon-btn" data-day-shift="-1" aria-label="前一天">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 18l-6-6 6-6"/></svg>
              </button>
              <button type="button" class="date-trigger-btn" id="toggle-cal-btn" aria-expanded="${calendarOpen}">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="17" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
                <span class="date-trigger-main">${info.full}</span>
                <span class="date-trigger-sub">${info.weekday}</span>
                ${info.relative ? `<span class="date-today-badge">${info.relative}</span>` : ''}
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="transform:rotate(${calendarOpen ? 180 : 0}deg);transition:transform 0.2s"><path d="M6 9l6 6 6-6"/></svg>
              </button>
              <button type="button" class="icon-btn" data-day-shift="1" aria-label="後一天">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 18l6-6-6-6"/></svg>
              </button>
            </div>
            <div class="date-bar-right">
              ${
                info.isToday
                  ? ''
                  : '<button type="button" class="btn btn-sm btn-accent-soft" id="jump-today-btn">回到今天</button>'
              }
            </div>
          </div>
          ${renderCalendarHtml()}
        </div>

        <!-- 日記與當日記帳整合主區 -->
        <div class="today-grid">
          <!-- 左側：每日日記 -->
          <article class="card diary-card">
            <div class="diary-top-row">
              <div>
                <h2 class="card-title">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                  今日日記
                </h2>
              </div>
              <div style="display:flex;align-items:center;gap:8px;">
                <span class="diary-save-status" id="diary-save-status">
                  <span class="diary-save-dot"></span>自動儲存
                </span>
                <button
                  type="button"
                  class="star-toggle-btn ${diary.starred ? 'is-starred' : ''}"
                  id="diary-star-btn"
                  aria-pressed="${diary.starred}"
                >
                  <span>${diary.starred ? '★' : '☆'}</span>
                  <span>${diary.starred ? '已收藏' : '收藏回憶'}</span>
                </button>
              </div>
            </div>

            <!-- 心情選擇 -->
            <div class="mood-picker" role="radiogroup" aria-label="選擇今日心情">
              ${MOODS.map((m) => {
                const active = diary.mood === m.id;
                return `
                  <button
                    type="button"
                    class="mood-chip ${active ? 'is-active' : ''}"
                    data-mood-id="${m.id}"
                    style="${active ? `background:${m.bg};color:${m.fg};` : ''}"
                    aria-pressed="${active}"
                  >
                    <span>${m.emoji}</span>
                    <span>${m.label}</span>
                  </button>
                `;
              }).join('')}
            </div>

            <!-- 標題與內文 -->
            <input
              type="text"
              class="input diary-title-input sensitive-text"
              id="diary-title-input"
              value="${escapeHtml(diary.title)}"
              placeholder="給今天下個小標題（選填）..."
              maxlength="80"
            />

            <textarea
              class="textarea diary-textarea sensitive-text"
              id="diary-content-input"
              placeholder="寫下今天發生的事、感謝的小瞬間，或是想對未來的自己說的話..."
            >${escapeHtml(diary.content)}</textarea>

            <!-- 今日照片上傳與相片牆 -->
            <div class="diary-photos-section" id="diary-photos-section">
              <div class="diary-photos-head">
                <span class="diary-photos-title">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8.5A2 2 0 0 1 6 6.5h2.2l1.3-2h5l1.3 2H18a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8.5Z"/><circle cx="12" cy="12.8" r="3.2"/></svg>
                  今日照片
                  <span class="diary-photos-count">${photos.length} / ${MAX_PHOTOS_PER_DAY}</span>
                </span>
                <div style="display:flex;align-items:center;gap:8px;">
                  ${isUploadingPhotos ? '<span class="photo-uploading-hint">處理照片中...</span>' : ''}
                  ${
                    remainingPhotoSlots > 0
                      ? `
                      <label class="btn btn-sm btn-accent-soft photo-upload-trigger" for="diary-photo-input">
                        ＋ 上傳照片
                      </label>
                    `
                      : '<span style="font-size:0.75rem;color:var(--text-muted);">已達單日上限</span>'
                  }
                  <input
                    type="file"
                    id="diary-photo-input"
                    accept="image/*"
                    multiple
                    hidden
                    ${remainingPhotoSlots === 0 ? 'disabled' : ''}
                  />
                </div>
              </div>

              ${
                photos.length === 0
                  ? `
                  <label class="photo-empty-dropzone" for="diary-photo-input">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="8.5" cy="10" r="1.5"/><path d="M21 15l-4.5-4.5L9 18"/></svg>
                    <span>點擊選擇當天拍的照片，或直接拖曳／貼上圖片到這裡</span>
                  </label>
                `
                  : `
                  <div class="photo-grid">
                    ${photos
                      .map((photo, idx) => {
                        const cachedUrl = photoStore.getCachedUrl(photo.id);
                        return `
                          <div
                            class="photo-thumb-card"
                            data-open-photo="${escapeHtml(photo.id)}"
                            role="button"
                            tabindex="0"
                            aria-label="檢視第 ${idx + 1} 張照片${photo.caption ? `：${escapeHtml(photo.caption)}` : ''}"
                          >
                            <img
                              class="photo-thumb-img sensitive-media"
                              data-photo-id="${escapeHtml(photo.id)}"
                              ${cachedUrl ? `src="${cachedUrl}"` : ''}
                              alt="${escapeHtml(photo.caption || `今日照片 ${idx + 1}`)}"
                              loading="lazy"
                            />
                            ${photo.caption ? `<span class="photo-thumb-caption sensitive-text">${escapeHtml(photo.caption)}</span>` : ''}
                            <button
                              type="button"
                              class="photo-thumb-remove"
                              data-remove-photo="${escapeHtml(photo.id)}"
                              aria-label="移除這張照片"
                              title="移除照片"
                            >×</button>
                          </div>
                        `;
                      })
                      .join('')}
                    ${
                      remainingPhotoSlots > 0
                        ? `
                        <label class="photo-add-tile" for="diary-photo-input" aria-label="新增更多照片">
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
                          <span>新增照片</span>
                        </label>
                      `
                        : ''
                    }
                  </div>
                `
              }
            </div>

            <!-- 標籤 -->
            <div class="diary-tags-section">
              <div class="tag-list" id="diary-tag-list">
                ${(diary.tags || [])
                  .map(
                    (tag) => `
                    <span class="tag-chip">
                      #${escapeHtml(tag)}
                      <button type="button" class="tag-chip-remove" data-remove-tag="${escapeHtml(tag)}" aria-label="移除標籤 ${escapeHtml(tag)}">×</button>
                    </span>
                  `
                  )
                  .join('')}
              </div>
              <div class="tag-input-row">
                <input
                  type="text"
                  class="input tag-input-inline"
                  id="diary-tag-input"
                  placeholder="+ 新增標籤按 Enter"
                  maxlength="16"
                />
                ${PRESET_TAGS.filter((t) => !(diary.tags || []).includes(t))
                  .slice(0, 4)
                  .map(
                    (t) =>
                      `<button type="button" class="tag-preset-btn" data-add-preset-tag="${t}">#${t}</button>`
                  )
                  .join('')}
              </div>
            </div>

            <div class="diary-footer-bar">
              <button type="button" class="btn btn-sm btn-accent-soft" id="insert-ledger-btn">
                ✨ 一鍵插入當日帳目重點
              </button>
              <span class="diary-word-count" id="diary-word-count">共 ${charCount} 字</span>
            </div>
          </article>

          <!-- 右側：當日記帳 -->
          <article class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--dot-ledger)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v10"/><path d="M15 9.5c0-1.2-1.3-2-3-2s-3 .8-3 2 1.2 1.8 3 2.2 3 1.1 3 2.3-1.3 2-3 2-3-.8-3-2"/></svg>
                  當日記帳
                </h2>
                <p class="card-subtitle">點擊單筆項目可編輯金額與備註</p>
              </div>
              <button type="button" class="btn btn-sm btn-primary" id="today-add-tx-btn">
                ＋ 記一筆
              </button>
            </div>

            <div class="day-ledger-summary">
              <div class="mini-stat-box">
                <span class="mini-stat-label">當日支出</span>
                <span class="mini-stat-val amt-expense sensitive-amount">${formatMoney(totals.expense)}</span>
              </div>
              <div class="mini-stat-box">
                <span class="mini-stat-label">當日收入</span>
                <span class="mini-stat-val amt-income sensitive-amount">${formatMoney(totals.income)}</span>
              </div>
              <div class="mini-stat-box">
                <span class="mini-stat-label">當日淨額</span>
                <span class="mini-stat-val amt-net sensitive-amount">${formatMoney(totals.net, { showSign: true })}</span>
              </div>
            </div>

            ${
              txs.length === 0
                ? `
                <div class="empty-state">
                  <div class="empty-state-icon">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
                  </div>
                  <strong>這一天還沒有帳目紀錄</strong>
                  <p>點擊「記一筆」或右下角 ＋，可用計算機算式快速記帳</p>
                </div>
              `
                : `
                <div class="tx-list">
                  ${txs
                    .map((tx) => {
                      const cat = store.getCategoryById(tx.categoryId);
                      return `
                        <div class="tx-item">
                          ${renderCategoryBubble(cat)}
                          <div class="tx-main" data-edit-tx="${escapeHtml(tx.id)}" role="button" tabindex="0">
                            <div class="tx-cat-name">${escapeHtml(cat.name)}</div>
                            <div class="tx-note sensitive-text">${tx.note ? escapeHtml(tx.note) : '點擊補充備註'}</div>
                          </div>
                          <div class="tx-right">
                            <span class="tx-amount ${tx.type === 'income' ? 'amt-income' : 'amt-expense'} sensitive-amount">
                              ${formatMoney(tx.amount, { type: tx.type })}
                            </span>
                            <div class="tx-actions">
                              <button type="button" class="tx-icon-action" data-edit-tx="${escapeHtml(tx.id)}" aria-label="編輯帳目">
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                              </button>
                              <button type="button" class="tx-icon-action is-delete" data-delete-tx="${escapeHtml(tx.id)}" aria-label="刪除帳目">
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>
                              </button>
                            </div>
                          </div>
                        </div>
                      `;
                    })
                    .join('')}
                </div>
              `
            }
          </article>
        </div>
      </section>
    `;

    photoStore.hydratePhotoImages(container);
    bindEvents(container);
  }

  function bindEvents(container) {
    // 日期前後切換
    container.querySelectorAll('[data-day-shift]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedDate = shiftDate(selectedDate, Number(btn.dataset.dayShift));
        calendarMonth = getMonthKey(selectedDate);
        render(container);
      });
    });

    const toggleCalBtn = container.querySelector('#toggle-cal-btn');
    if (toggleCalBtn) {
      toggleCalBtn.addEventListener('click', () => {
        calendarOpen = !calendarOpen;
        calendarMonth = getMonthKey(selectedDate);
        render(container);
      });
    }

    const jumpTodayBtn = container.querySelector('#jump-today-btn');
    if (jumpTodayBtn) {
      jumpTodayBtn.addEventListener('click', () => {
        selectedDate = getTodayStr();
        calendarMonth = getMonthKey(selectedDate);
        render(container);
      });
    }

    container.querySelectorAll('[data-cal-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        calendarMonth = shiftMonth(calendarMonth, Number(btn.dataset.calNav));
        render(container);
      });
    });

    container.querySelectorAll('[data-cal-date]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedDate = btn.dataset.calDate;
        calendarMonth = getMonthKey(selectedDate);
        render(container);
      });
    });

    // 心情切換
    container.querySelectorAll('[data-mood-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const current = store.getDiary(selectedDate);
        const nextMood = current?.mood === btn.dataset.moodId ? '' : btn.dataset.moodId;
        store.saveDiary(selectedDate, { mood: nextMood });
        render(container);
      });
    });

    // 星號收藏切換
    const starBtn = container.querySelector('#diary-star-btn');
    if (starBtn) {
      starBtn.addEventListener('click', () => {
        const current = store.getDiary(selectedDate);
        const nextStar = !current?.starred;
        store.saveDiary(selectedDate, { starred: nextStar });
        onToast(nextStar ? '已加入★星號回憶收藏' : '已取消收藏');
        render(container);
      });
    }

    // 標題與內文防抖自動儲存（不重建 DOM，維持游標順暢）
    const titleInput = container.querySelector('#diary-title-input');
    const contentInput = container.querySelector('#diary-content-input');
    const statusEl = container.querySelector('#diary-save-status');
    const countEl = container.querySelector('#diary-word-count');

    const commitDiaryText = debounce(() => {
      store.saveDiary(
        selectedDate,
        {
          title: titleInput ? titleInput.value : '',
          content: contentInput ? contentInput.value : '',
        },
        { silent: true }
      );
      if (statusEl) {
        statusEl.innerHTML = '<span class="diary-save-dot"></span>已自動儲存';
      }
      onChromeRefresh();
    }, 320);

    const onTextInput = () => {
      if (statusEl) statusEl.textContent = '儲存中...';
      if (countEl && contentInput) {
        const count = contentInput.value.replace(/\s/g, '').length;
        countEl.textContent = `共 ${count} 字`;
      }
      commitDiaryText();
    };

    if (titleInput) titleInput.addEventListener('input', onTextInput);
    if (contentInput) contentInput.addEventListener('input', onTextInput);

    // 同步目前輸入框文字（避免照片或標籤操作重繪前遺失防抖尚未寫入的字）
    const flushPendingText = () => {
      if (!titleInput && !contentInput) return;
      store.saveDiary(
        selectedDate,
        {
          title: titleInput ? titleInput.value : '',
          content: contentInput ? contentInput.value : '',
        },
        { silent: true }
      );
    };

    // 照片上傳、拖曳、貼上、點擊燈箱與刪除
    const handlePhotoFiles = async (fileList) => {
      const files = Array.from(fileList || []).filter(
        (f) =>
          f &&
          ((f.type && f.type.startsWith('image/')) ||
            /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(f.name || ''))
      );
      if (files.length === 0) {
        onToast('請選擇圖片檔案（JPG / PNG / WebP 等）');
        return;
      }

      const currentPhotos = store.getDiary(selectedDate)?.photos || [];
      const slots = MAX_PHOTOS_PER_DAY - currentPhotos.length;
      if (slots <= 0) {
        onToast(`單日最多可保存 ${MAX_PHOTOS_PER_DAY} 張照片`);
        return;
      }

      const toProcess = files.slice(0, slots);
      if (files.length > slots) {
        onToast(`單日上限 ${MAX_PHOTOS_PER_DAY} 張，將優先加入前 ${slots} 張照片`);
      }

      flushPendingText();
      isUploadingPhotos = true;
      const targetDate = selectedDate;
      render(container);

      const addedMetas = [];
      let failedCount = 0;

      for (const file of toProcess) {
        try {
          const meta = await photoStore.saveImageFile(file);
          addedMetas.push(meta);
        } catch (err) {
          console.warn('壓縮或儲存照片失敗：', err);
          failedCount += 1;
        }
      }

      isUploadingPhotos = false;
      if (addedMetas.length > 0) {
        store.addDiaryPhotos(targetDate, addedMetas);
        onToast(
          failedCount > 0
            ? `已加入 ${addedMetas.length} 張照片（另有 ${failedCount} 張無法解析）`
            : `已加入 ${addedMetas.length} 張今日照片`
        );
      } else {
        onToast('無法讀取所選圖片，請確認格式後重試');
        render(container);
      }
    };

    const photoInput = container.querySelector('#diary-photo-input');
    if (photoInput) {
      photoInput.addEventListener('change', (e) => {
        if (e.target.files?.length) {
          handlePhotoFiles(e.target.files);
          photoInput.value = '';
        }
      });
    }

    const photoSection = container.querySelector('#diary-photos-section');
    if (photoSection) {
      ['dragenter', 'dragover'].forEach((evtName) => {
        photoSection.addEventListener(evtName, (e) => {
          e.preventDefault();
          e.stopPropagation();
          photoSection.classList.add('is-dragover');
        });
      });
      ['dragleave', 'dragend'].forEach((evtName) => {
        photoSection.addEventListener(evtName, (e) => {
          if (!photoSection.contains(e.relatedTarget)) {
            photoSection.classList.remove('is-dragover');
          }
        });
      });
      photoSection.addEventListener('drop', (e) => {
        e.preventDefault();
        e.stopPropagation();
        photoSection.classList.remove('is-dragover');
        if (e.dataTransfer?.files?.length) {
          handlePhotoFiles(e.dataTransfer.files);
        }
      });
    }

    const diaryCard = container.querySelector('.diary-card');
    if (diaryCard) {
      diaryCard.addEventListener('paste', (e) => {
        const items = Array.from(e.clipboardData?.items || []);
        const imageFiles = items
          .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
          .map((item) => item.getAsFile())
          .filter(Boolean);
        if (imageFiles.length > 0) {
          e.preventDefault();
          handlePhotoFiles(imageFiles);
        }
      });
    }

    container.querySelectorAll('[data-open-photo]').forEach((card) => {
      const openPhoto = () => {
        if (onOpenLightbox) {
          onOpenLightbox({ date: selectedDate, photoId: card.dataset.openPhoto });
        }
      };
      card.addEventListener('click', (e) => {
        if (e.target.closest('[data-remove-photo]')) return;
        openPhoto();
      });
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openPhoto();
        }
      });
    });

    container.querySelectorAll('[data-remove-photo]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (window.confirm('確定要移除這張日記照片嗎？')) {
          flushPendingText();
          await store.removeDiaryPhoto(selectedDate, btn.dataset.removePhoto);
          onToast('已移除照片');
        }
      });
    });

    // 標籤管理
    const addTag = (rawTag) => {
      const clean = String(rawTag || '')
        .replace(/^#+/, '')
        .trim()
        .slice(0, 16);
      if (!clean) return;
      const current = store.getDiary(selectedDate);
      const tags = new Set(current?.tags || []);
      tags.add(clean);
      store.saveDiary(selectedDate, { tags: Array.from(tags) });
      render(container);
    };

    const tagInput = container.querySelector('#diary-tag-input');
    if (tagInput) {
      tagInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          addTag(tagInput.value);
        }
      });
    }

    container.querySelectorAll('[data-add-preset-tag]').forEach((btn) => {
      btn.addEventListener('click', () => addTag(btn.dataset.addPresetTag));
    });

    container.querySelectorAll('[data-remove-tag]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const current = store.getDiary(selectedDate);
        const nextTags = (current?.tags || []).filter((t) => t !== btn.dataset.removeTag);
        store.saveDiary(selectedDate, { tags: nextTags });
        render(container);
      });
    });

    // 一鍵插入當日帳目重點
    const insertBtn = container.querySelector('#insert-ledger-btn');
    if (insertBtn && contentInput) {
      insertBtn.addEventListener('click', () => {
        const txs = store.getTransactionsByDate(selectedDate);
        if (txs.length === 0) {
          onToast('這一天目前還沒有記帳紀錄可插入');
          return;
        }
        const info = formatDisplayDate(selectedDate);
        const totals = store.getDayTotals(selectedDate);
        const parts = [];
        if (totals.expense > 0) parts.push(`支出 ${formatMoney(totals.expense)}`);
        if (totals.income > 0) parts.push(`收入 ${formatMoney(totals.income)}`);

        const topItems = txs
          .slice(0, 4)
          .map((tx) => {
            const cat = store.getCategoryById(tx.categoryId);
            const detail = tx.note ? `${cat.name}(${tx.note})` : cat.name;
            return `${detail} ${formatMoney(tx.amount)}`;
          })
          .join('、');

        const suffix = txs.length > 4 ? ` 等共 ${txs.length} 筆` : '';
        const summaryLine = `【${info.short} 帳目重點】${parts.join('／')}（${topItems}${suffix}）`;

        const existing = contentInput.value.trimEnd();
        const nextContent = existing ? `${existing}\n\n${summaryLine}` : summaryLine;
        contentInput.value = nextContent;
        store.saveDiary(selectedDate, {
          title: titleInput ? titleInput.value : '',
          content: nextContent,
        });
        onToast('已將當日帳目重點插入日記');
        render(container);
      });
    }

    // 記帳操作
    const addTxBtn = container.querySelector('#today-add-tx-btn');
    if (addTxBtn) {
      addTxBtn.addEventListener('click', () => onOpenCalc({ date: selectedDate }));
    }

    container.querySelectorAll('[data-edit-tx]').forEach((el) => {
      const triggerEdit = () => onOpenCalc({ editTxId: el.dataset.editTx });
      el.addEventListener('click', triggerEdit);
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          triggerEdit();
        }
      });
    });

    container.querySelectorAll('[data-delete-tx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (window.confirm('確定要刪除這筆帳目嗎？')) {
          store.deleteTransaction(btn.dataset.deleteTx);
          onToast('已刪除該筆帳目');
        }
      });
    });
  }

  return {
    render,
    setDate,
    getDate,
  };
}
