/**
 * 日日手帳 — 設定頁（每月預算、自訂粉彩分類管理、JSON/CSV/Markdown 備份匯出與還原、示範資料管理）
 */

import {
  CUSTOM_COLOR_PRESETS,
  CUSTOM_ICON_KEYS,
  renderCategoryBubble,
  renderIconSvg,
} from '../categories.js';
import { formatBytes, photoStore } from '../photoStore.js';
import { THEME_PRESETS, store } from '../store.js';
import {
  downloadTextFile,
  escapeHtml,
  formatTimestamp,
  getTodayStr,
} from '../utils.js';

export function createSettingsView({ onToast, getInstallPrompt, getSwStatus, triggerInstall }) {
  let newCatType = 'expense';
  let newCatName = '';
  let newCatColorIdx = 0;
  let newCatIcon = CUSTOM_ICON_KEYS[0];

  function render(container) {
    const settings = store.state.settings;
    const activeTheme = settings.theme || 'oatmeal';
    const customCats = store.state.customCategories;
    const hasDemo = store.hasDemoData();
    const canInstall = Boolean(getInstallPrompt && getInstallPrompt());
    const swStatusText = getSwStatus ? getSwStatus() : '離線快取檢查中';
    const activeColor = CUSTOM_COLOR_PRESETS[newCatColorIdx] || CUSTOM_COLOR_PRESETS[0];

    const previewCat = {
      name: newCatName || '分類預覽',
      type: newCatType,
      icon: newCatIcon,
      bg: activeColor.bg,
      fg: activeColor.fg,
    };

    container.innerHTML = `
      <section class="view-section" aria-label="設定與資料備份">
        <div class="settings-grid">
          <!-- 左欄：柔和漸層主題 + 預算 + 自訂分類 -->
          <div style="display:flex;flex-direction:column;gap:16px;">
            <!-- 柔和漸層背景色系 -->
            <article class="card">
              <div class="card-header">
                <div>
                  <h2 class="card-title">溫和漸層背景色系</h2>
                  <p class="card-subtitle">低眩光護眼漸層底色，柔和呈現紙張層次與粉彩圖示</p>
                </div>
              </div>
              <div class="theme-picker-grid" role="radiogroup" aria-label="選擇背景漸層色系">
                ${THEME_PRESETS.map(
                  (theme) => `
                  <button
                    type="button"
                    class="theme-card ${activeTheme === theme.id ? 'is-selected' : ''}"
                    data-select-theme="${escapeHtml(theme.id)}"
                    aria-pressed="${activeTheme === theme.id}"
                  >
                    <div class="theme-swatch-preview" style="background:${theme.previewGradient};">
                      <span class="theme-swatch-dot" style="background:${theme.accent};"></span>
                    </div>
                    <div>
                      <div class="theme-card-name">${escapeHtml(theme.name)}</div>
                      <div class="theme-card-desc">${escapeHtml(theme.desc)}</div>
                    </div>
                  </button>
                `
                ).join('')}
              </div>
            </article>

            <!-- 每月預算上限 -->
            <article class="card">
              <div class="card-header">
                <div>
                  <h2 class="card-title">每月預算上限</h2>
                  <p class="card-subtitle">於月統計頁面顯示花費進度與超支提醒（設為 0 則關閉）</p>
                </div>
              </div>
              <div class="settings-row">
                <input
                  type="number"
                  class="input"
                  id="settings-budget-input"
                  value="${settings.monthlyBudget || 0}"
                  min="0"
                  step="500"
                  style="max-width:200px;"
                  aria-label="每月預算金額"
                />
                <button type="button" class="btn btn-primary" id="settings-save-budget-btn">儲存預算</button>
              </div>
            </article>

            <!-- 自訂分類管理 -->
            <article class="card">
              <div class="card-header">
                <div>
                  <h2 class="card-title">自訂記帳分類</h2>
                  <p class="card-subtitle">自由挑選粉彩馬卡龍配色與線條圖示，同步顯示於計算機鍵盤</p>
                </div>
              </div>

              <div class="custom-cat-form">
                <div class="settings-row" style="justify-content:space-between;">
                  <div class="segmented">
                    <button type="button" class="segmented-btn ${newCatType === 'expense' ? 'is-active' : ''}" data-new-cat-type="expense">支出分類</button>
                    <button type="button" class="segmented-btn ${newCatType === 'income' ? 'is-active' : ''}" data-new-cat-type="income">收入分類</button>
                  </div>
                  <div style="display:flex;align-items:center;gap:8px;font-size:0.84rem;color:var(--text-sub);" id="custom-cat-preview">
                    ${renderCategoryBubble(previewCat, 'cat-bubble-sm')}
                    <span>${escapeHtml(previewCat.name)}</span>
                  </div>
                </div>

                <input
                  type="text"
                  class="input"
                  id="new-cat-name-input"
                  value="${escapeHtml(newCatName)}"
                  placeholder="輸入分類名稱（例如：手搖飲、健身房、貓砂）"
                  maxlength="12"
                />

                <div>
                  <div style="font-size:0.78rem;color:var(--text-muted);margin-bottom:6px;">選擇粉彩底色</div>
                  <div class="swatch-grid">
                    ${CUSTOM_COLOR_PRESETS.map(
                      (c, idx) => `
                      <button
                        type="button"
                        class="color-swatch ${idx === newCatColorIdx ? 'is-selected' : ''}"
                        data-color-idx="${idx}"
                        style="background:${c.bg};box-shadow:inset 0 0 0 2px ${c.fg}44;"
                        title="${c.name}"
                        aria-label="選擇顏色 ${c.name}"
                      ></button>
                    `
                    ).join('')}
                  </div>
                </div>

                <div>
                  <div style="font-size:0.78rem;color:var(--text-muted);margin-bottom:6px;">選擇統一線條圖示</div>
                  <div class="icon-pick-grid">
                    ${CUSTOM_ICON_KEYS.map(
                      (key) => `
                      <button
                        type="button"
                        class="icon-pick-btn ${key === newCatIcon ? 'is-selected' : ''}"
                        data-icon-key="${key}"
                        aria-label="選擇圖示 ${key}"
                      >
                        ${renderIconSvg(key, 19)}
                      </button>
                    `
                    ).join('')}
                  </div>
                </div>

                <div>
                  <button type="button" class="btn btn-primary" id="add-custom-cat-btn">＋ 新增自訂分類</button>
                </div>
              </div>

              ${
                customCats.length > 0
                  ? `
                  <div style="margin-top:16px;padding-top:12px;border-top:1px dashed var(--border-soft);">
                    <div style="font-size:0.8rem;color:var(--text-muted);">已建立的自訂分類</div>
                    <div class="custom-cat-list">
                      ${customCats
                        .map(
                          (cat) => `
                        <span class="custom-cat-pill">
                          ${renderCategoryBubble(cat, 'cat-bubble-sm')}
                          <span>${escapeHtml(cat.name)}</span>
                          <span style="font-size:0.72rem;color:var(--text-muted);">(${cat.type === 'income' ? '收' : '支'})</span>
                          <button type="button" class="tag-chip-remove" data-delete-custom-cat="${escapeHtml(cat.id)}" aria-label="刪除分類 ${escapeHtml(cat.name)}">×</button>
                        </span>
                      `
                        )
                        .join('')}
                    </div>
                  </div>
                `
                  : ''
              }
            </article>
          </div>

          <!-- 右欄：資料備份匯出 + 還原 + PWA 與示範資料 -->
          <div style="display:flex;flex-direction:column;gap:16px;">
            <article class="card">
              <div class="card-header">
                <div>
                  <h2 class="card-title">長期保存與匯出備份</h2>
                  <p class="card-subtitle">上次備份時間：${formatTimestamp(settings.lastBackupAt)}</p>
                </div>
              </div>

              <div class="export-btn-grid">
                <button type="button" class="btn btn-primary" id="export-json-btn">下載 JSON 備份（含照片）</button>
                <button type="button" class="btn btn-soft" id="copy-json-btn">複製 JSON 文字</button>
                <button type="button" class="btn btn-accent-soft" id="export-csv-btn">匯出 Excel (.csv)</button>
                <button type="button" class="btn btn-accent-soft" id="export-md-btn">匯出日記 (.md)</button>
              </div>

              <div style="margin-top:18px;padding-top:14px;border-top:1px dashed var(--border-soft);display:flex;flex-direction:column;gap:10px;">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                  <strong style="font-size:0.9rem;">從 JSON 備份還原</strong>
                  <label class="btn btn-sm btn-soft" style="cursor:pointer;">
                    選擇 .json 檔案
                    <input type="file" id="import-json-file" accept=".json,application/json" hidden />
                  </label>
                </div>
                <textarea
                  class="textarea restore-textarea"
                  id="import-json-text"
                  placeholder="或在此直接貼上之前複製的 JSON 備份文字..."
                ></textarea>
                <div>
                  <button type="button" class="btn btn-soft" id="import-json-text-btn">還原貼上的備份</button>
                </div>
              </div>
            </article>

            <!-- PWA 與資料管理 -->
            <article class="card">
              <div class="card-header">
                <div>
                  <h2 class="card-title">手機安裝 (PWA) 與資料管理</h2>
                  <p class="card-subtitle">支援離線開啟與本地儲存，無須網路即可寫日記與記帳</p>
                </div>
              </div>

              <div style="display:flex;flex-direction:column;gap:12px;">
                <div style="padding:10px 13px;border-radius:var(--radius-sm);background:var(--income-soft);color:#396B50;font-size:0.83rem;font-weight:600;" id="pwa-sw-status">
                  🛡️ Service Worker 狀態：${escapeHtml(swStatusText)}
                </div>
                <div style="padding:11px 13px;border-radius:var(--radius-sm);background:var(--bg-input);border:1px solid var(--border-soft);font-size:0.83rem;color:var(--text-sub);">
                  <strong>安裝到手機主畫面：</strong><br/>
                  • <strong>iOS Safari</strong>：點底部「分享」→「加入主畫面」<br/>
                  • <strong>Android Chrome</strong>：點右上角 ⋮ →「安裝應用程式」
                </div>

                <div class="storage-stat-pill" id="settings-photo-storage-stat">
                  📷 本機照片空間：計算中...
                </div>

                ${
                  canInstall
                    ? '<button type="button" class="btn btn-primary" id="pwa-install-btn">📲 立即安裝日日手帳到桌面</button>'
                    : ''
                }

                ${
                  hasDemo
                    ? `
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px;border-radius:var(--radius-sm);background:var(--star-soft);flex-wrap:wrap;">
                      <span style="font-size:0.84rem;color:#8D6119;">目前包含初次體驗用的示範紀錄（含 1 年前同日示範）</span>
                      <button type="button" class="btn btn-sm btn-primary" id="clear-demo-btn">一鍵清除示範資料</button>
                    </div>
                  `
                    : ''
                }

                <div style="padding-top:8px;border-top:1px dashed var(--border-soft);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                  <span style="font-size:0.82rem;color:var(--text-muted);">所有資料皆儲存在此瀏覽器本機空間</span>
                  <button type="button" class="btn btn-sm btn-danger" id="reset-all-btn">清空所有資料</button>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>
    `;

    bindEvents(container);

    const storageStatEl = container.querySelector('#settings-photo-storage-stat');
    if (storageStatEl) {
      photoStore.getStorageStats().then(({ count, totalBytes }) => {
        if (!storageStatEl.isConnected) return;
        storageStatEl.textContent =
          count > 0
            ? `📷 本機照片空間：已保存 ${count} 張照片（約 ${formatBytes(totalBytes)}）`
            : '📷 本機照片空間：尚未上傳日記照片（照片皆壓縮存於本機 IndexedDB）';
      });
    }
  }

  function bindEvents(container) {
    // 切換柔和漸層背景主題
    container.querySelectorAll('[data-select-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const themeId = btn.dataset.selectTheme;
        if (store.state.settings.theme === themeId) return;
        const meta = THEME_PRESETS.find((t) => t.id === themeId);
        store.updateSettings({ theme: themeId });
        if (meta) onToast(`已切換背景色系：${meta.name}`);
      });
    });

    // 儲存預算
    const saveBudgetBtn = container.querySelector('#settings-save-budget-btn');
    const budgetInput = container.querySelector('#settings-budget-input');
    if (saveBudgetBtn && budgetInput) {
      saveBudgetBtn.addEventListener('click', () => {
        const val = Math.max(0, Math.round(Number(budgetInput.value) || 0));
        store.updateSettings({ monthlyBudget: val });
        onToast(val > 0 ? `已更新每月預算為 $${val.toLocaleString('zh-TW')}` : '已關閉每月預算上限');
      });
    }

    // 自訂分類表單互動
    container.querySelectorAll('[data-new-cat-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        newCatType = btn.dataset.newCatType;
        render(container);
      });
    });

    const catNameInput = container.querySelector('#new-cat-name-input');
    if (catNameInput) {
      catNameInput.addEventListener('input', (e) => {
        newCatName = e.target.value;
        const previewSpan = container.querySelector('#custom-cat-preview span:last-child');
        if (previewSpan) previewSpan.textContent = newCatName.trim() || '分類預覽';
      });
    }

    container.querySelectorAll('[data-color-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        newCatColorIdx = Number(btn.dataset.colorIdx);
        render(container);
      });
    });

    container.querySelectorAll('[data-icon-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        newCatIcon = btn.dataset.iconKey;
        render(container);
      });
    });

    const addCatBtn = container.querySelector('#add-custom-cat-btn');
    if (addCatBtn) {
      addCatBtn.addEventListener('click', () => {
        const clean = newCatName.trim();
        if (!clean) {
          onToast('請先輸入自訂分類名稱');
          return;
        }
        const color = CUSTOM_COLOR_PRESETS[newCatColorIdx] || CUSTOM_COLOR_PRESETS[0];
        store.addCustomCategory({
          name: clean,
          type: newCatType,
          icon: newCatIcon,
          bg: color.bg,
          fg: color.fg,
        });
        newCatName = '';
        onToast(`已新增分類「${clean}」`);
      });
    }

    container.querySelectorAll('[data-delete-custom-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (window.confirm('確定刪除此自訂分類？（既有帳目仍會保留）')) {
          store.deleteCustomCategory(btn.dataset.deleteCustomCat);
          onToast('已刪除自訂分類');
        }
      });
    });

    // 匯出 JSON（含照片）/ 複製 / CSV / Markdown
    const dateStamp = getTodayStr();
    const exportJsonBtn = container.querySelector('#export-json-btn');
    if (exportJsonBtn) {
      exportJsonBtn.addEventListener('click', async () => {
        const origText = exportJsonBtn.textContent;
        exportJsonBtn.disabled = true;
        exportJsonBtn.textContent = '打包備份中...';
        try {
          const json = await store.exportFullJsonBackup();
          downloadTextFile(`日日手帳備份_${dateStamp}.json`, json, 'application/json;charset=utf-8');
          const photoCount = store.getAllReferencedPhotoIds().length;
          onToast(
            photoCount > 0
              ? `已下載完整備份檔（含 ${photoCount} 張照片）`
              : '已下載 JSON 完整備份檔'
          );
        } catch (err) {
          onToast(`備份失敗：${err.message || '無法讀取本機照片'}`);
        } finally {
          if (exportJsonBtn.isConnected) {
            exportJsonBtn.disabled = false;
            exportJsonBtn.textContent = origText;
          }
        }
      });
    }

    const copyJsonBtn = container.querySelector('#copy-json-btn');
    if (copyJsonBtn) {
      copyJsonBtn.addEventListener('click', async () => {
        const json = store.exportJsonBackup();
        const hasPhotos = store.getAllReferencedPhotoIds().length > 0;
        try {
          await navigator.clipboard.writeText(json);
          onToast(
            hasPhotos
              ? '已複製文字版 JSON（不含照片，建議改用「下載 JSON 備份」保存圖片）'
              : '已複製 JSON 備份文字到剪貼簿'
          );
        } catch {
          const area = container.querySelector('#import-json-text');
          if (area) {
            area.value = json;
            area.select();
          }
          onToast('請從下方文字框全選複製備份內容');
        }
      });
    }

    const exportCsvBtn = container.querySelector('#export-csv-btn');
    if (exportCsvBtn) {
      exportCsvBtn.addEventListener('click', () => {
        const csv = store.exportCsvLedger();
        downloadTextFile(`日日手帳帳務報表_${dateStamp}.csv`, csv, 'text/csv;charset=utf-8');
        onToast('已匯出 Excel 帳務報表 (.csv)');
      });
    }

    const exportMdBtn = container.querySelector('#export-md-btn');
    if (exportMdBtn) {
      exportMdBtn.addEventListener('click', () => {
        const md = store.exportMarkdownDiary();
        downloadTextFile(`日日手帳日記全文_${dateStamp}.md`, md, 'text/markdown;charset=utf-8');
        onToast('已匯出完整日記 (.md)');
      });
    }

    // JSON 還原（檔案或文字，自動相容含照片與舊版純文字備份）
    const performRestore = async (rawText) => {
      if (!rawText || !rawText.trim()) {
        onToast('請先提供 JSON 備份內容');
        return;
      }
      if (!window.confirm('還原備份將覆蓋目前資料，確定要繼續嗎？')) return;
      try {
        const res = await store.importFullJsonBackup(rawText);
        const photoPart = res.photoCount > 0 ? `與 ${res.photoCount} 張照片` : '';
        onToast(`還原成功！共載入 ${res.diaryCount} 篇日記、${res.txCount} 筆帳目${photoPart}`);
      } catch (err) {
        onToast(`還原失敗：${err.message || 'JSON 格式錯誤'}`);
      }
    };

    const fileInput = container.querySelector('#import-json-file');
    if (fileInput) {
      fileInput.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => performRestore(String(reader.result || ''));
        reader.readAsText(file, 'utf-8');
        fileInput.value = '';
      });
    }

    const textRestoreBtn = container.querySelector('#import-json-text-btn');
    const textRestoreArea = container.querySelector('#import-json-text');
    if (textRestoreBtn && textRestoreArea) {
      textRestoreBtn.addEventListener('click', () => performRestore(textRestoreArea.value));
    }

    // PWA 安裝按鈕
    const installBtn = container.querySelector('#pwa-install-btn');
    if (installBtn && triggerInstall) {
      installBtn.addEventListener('click', () => triggerInstall());
    }

    // 清除示範資料
    const clearDemoBtn = container.querySelector('#clear-demo-btn');
    if (clearDemoBtn) {
      clearDemoBtn.addEventListener('click', () => {
        if (window.confirm('確定清除所有示範資料？您自己寫的日記與記帳都會完整保留。')) {
          store.clearDemoData();
          onToast('已清除示範資料，開始記錄您的專屬手帳！');
        }
      });
    }

    // 清空全部資料
    const resetAllBtn = container.querySelector('#reset-all-btn');
    if (resetAllBtn) {
      resetAllBtn.addEventListener('click', async () => {
        if (window.confirm('這將永久刪除本機所有日記、照片、帳目與自訂分類，建議先下載 JSON 備份。確定要清空嗎？')) {
          await store.resetAllData();
          onToast('已清空所有資料與本機照片');
        }
      });
    }
  }

  return { render };
}
