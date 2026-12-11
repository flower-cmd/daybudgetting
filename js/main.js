/**
 * 日日手帳 — 應用程式入口、路由切換、全域事件、隱私模式與 Service Worker 註冊
 */

import { CalculatorModal } from './components/calculator.js';
import { PhotoLightbox } from './components/lightbox.js';
import { THEME_PRESETS, store } from './store.js';
import { createSettingsView } from './views/settings.js';
import { createStatsView } from './views/stats.js';
import { createTimelineView } from './views/timeline.js';
import { createTodayView } from './views/today.js';

const EYE_OPEN_SVG =
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYE_OFF_SVG =
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.1 10.1 0 0 1 12 19c-6.2 0-10-7-10-7a18.4 18.4 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.8 9.8 0 0 1 12 5c6.2 0 10 7 10 7a18.6 18.6 0 0 1-2.16 3.19"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><path d="M2 2l20 20"/></svg>';

const viewRoot = document.getElementById('view-root');
const toastContainer = document.getElementById('toast-container');
const calcBackdrop = document.getElementById('calc-modal-backdrop');
const photoLightboxBackdrop = document.getElementById('photo-lightbox-backdrop');
const metaThemeColor = document.getElementById('meta-theme-color');
const mobilePrivacyBtn = document.getElementById('mobile-privacy-btn');
const desktopPrivacyBtn = document.getElementById('desktop-privacy-btn');
const desktopPrivacyIcon = document.getElementById('desktop-privacy-icon');
const desktopPrivacyLabel = document.getElementById('desktop-privacy-label');
const mobileStreakPill = document.getElementById('mobile-streak-pill');
const desktopStreakPill = document.getElementById('desktop-streak-pill');
const backupBanner = document.getElementById('backup-reminder-banner');

let activeTab = 'today';
let deferredInstallPrompt = null;
let swStatus = '檢查離線快取中...';

function showToast(message) {
  if (!toastContainer) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  toastContainer.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, 2400);
}

function applyTheme() {
  const themeId = store.state.settings.theme || 'oatmeal';
  document.documentElement.dataset.theme = themeId;
  const preset = THEME_PRESETS.find((t) => t.id === themeId) || THEME_PRESETS[0];
  if (metaThemeColor && preset) {
    metaThemeColor.setAttribute('content', preset.themeColor);
  }
}

function updateChrome() {
  applyTheme();

  // 連續書寫天數
  const streak = store.getWritingStreak();
  const streakText = `🔥 連續 ${streak} 天`;
  if (mobileStreakPill) mobileStreakPill.textContent = streakText;
  if (desktopStreakPill) desktopStreakPill.textContent = streakText;

  // 隱私模糊模式
  const privacyOn = Boolean(store.state.settings.privacyMode);
  document.body.classList.toggle('privacy-mode', privacyOn);

  if (mobilePrivacyBtn) {
    mobilePrivacyBtn.innerHTML = privacyOn ? EYE_OFF_SVG : EYE_OPEN_SVG;
    mobilePrivacyBtn.classList.toggle('is-active', privacyOn);
    mobilePrivacyBtn.setAttribute('aria-pressed', String(privacyOn));
    mobilePrivacyBtn.title = privacyOn ? '關閉隱私模糊' : '開啟隱私模糊';
  }

  if (desktopPrivacyBtn) {
    desktopPrivacyBtn.classList.toggle('is-active', privacyOn);
    desktopPrivacyBtn.setAttribute('aria-pressed', String(privacyOn));
  }
  if (desktopPrivacyIcon) {
    desktopPrivacyIcon.innerHTML = privacyOn ? EYE_OFF_SVG : EYE_OPEN_SVG;
  }
  if (desktopPrivacyLabel) {
    desktopPrivacyLabel.textContent = privacyOn ? '開啟中' : '關閉';
  }

  // 未備份提醒橫幅
  if (backupBanner) {
    backupBanner.hidden = !store.shouldShowBackupReminder() || activeTab === 'settings';
  }
}

const calcModal = new CalculatorModal(calcBackdrop, {
  onToast: showToast,
  onSaved: (savedTx) => {
    if (activeTab === 'today' && savedTx?.date && savedTx.date !== todayView.getDate()) {
      todayView.setDate(savedTx.date);
    }
    renderActiveView();
  },
});

const photoLightbox = new PhotoLightbox(photoLightboxBackdrop, {
  onToast: showToast,
});

const todayView = createTodayView({
  onOpenCalc: (opts) => calcModal.open(opts),
  onOpenLightbox: (opts) => photoLightbox.open(opts),
  onToast: showToast,
  onChromeRefresh: updateChrome,
});

const timelineView = createTimelineView({
  onJumpToDate: (dateStr) => {
    todayView.setDate(dateStr);
    navigateTo('today');
  },
  onOpenLightbox: (opts) => photoLightbox.open(opts),
});

const statsView = createStatsView({
  onJumpToDate: (dateStr) => {
    todayView.setDate(dateStr);
    navigateTo('today');
  },
  onOpenCalc: (opts) => calcModal.open(opts),
  onNavigate: (tab) => navigateTo(tab),
});

const settingsView = createSettingsView({
  onToast: showToast,
  getInstallPrompt: () => deferredInstallPrompt,
  getSwStatus: () => swStatus,
  triggerInstall: async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    const choice = await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    if (choice?.outcome === 'accepted') {
      showToast('已開始安裝日日手帳！');
    }
    renderActiveView();
  },
});

const views = {
  today: todayView,
  timeline: timelineView,
  stats: statsView,
  settings: settingsView,
};

function renderActiveView() {
  const view = views[activeTab] || todayView;
  view.render(viewRoot);
  updateChrome();
}

function navigateTo(tabName) {
  if (!views[tabName]) return;
  activeTab = tabName;

  document.querySelectorAll('[data-nav-tab]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.navTab === activeTab);
  });

  renderActiveView();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function togglePrivacyMode() {
  const next = !store.state.settings.privacyMode;
  store.updateSettings({ privacyMode: next });
  showToast(next ? '已開啟隱私模糊模式' : '已關閉隱私模糊模式');
}

/* ==================== 綁定全域控制元件 ==================== */
document.querySelectorAll('[data-nav-tab]').forEach((btn) => {
  btn.addEventListener('click', () => navigateTo(btn.dataset.navTab));
});

const openQuickCalc = () => {
  calcModal.open({ date: activeTab === 'today' ? todayView.getDate() : undefined });
};

document.getElementById('mobile-fab-add')?.addEventListener('click', openQuickCalc);
document.getElementById('desktop-quick-add-btn')?.addEventListener('click', openQuickCalc);

mobilePrivacyBtn?.addEventListener('click', togglePrivacyMode);
desktopPrivacyBtn?.addEventListener('click', togglePrivacyMode);

document.getElementById('banner-goto-backup-btn')?.addEventListener('click', () => {
  navigateTo('settings');
});

document.getElementById('banner-dismiss-btn')?.addEventListener('click', () => {
  store.dismissBackupReminderToday();
});

store.subscribe(() => {
  renderActiveView();
});

/* ==================== PWA 安裝事件與 Service Worker 註冊 ==================== */
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  if (activeTab === 'settings') renderActiveView();
});

window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  showToast('日日手帳已安裝到您的裝置！');
});

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) {
    swStatus = '此瀏覽器不支援 Service Worker';
    return;
  }
  const isSecureContext =
    window.location.protocol === 'https:' ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';
  if (!isSecureContext) {
    swStatus = '需於 HTTPS 或 localhost 環境啟用離線快取';
    return;
  }

  const updateSwLabel = (reg) => {
    if (reg.active && reg.active.state === 'activated') {
      swStatus = '已啟用（離線快取就緒 · activated）';
    } else if (reg.installing) {
      swStatus = '正在安裝離線快取...';
    } else if (reg.waiting) {
      swStatus = '已有新版本待重新整理啟用';
    } else {
      swStatus = '離線快取註冊完成';
    }
    if (activeTab === 'settings') renderActiveView();
  };

  const doRegister = async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js', { scope: './' });
      updateSwLabel(reg);

      const watchWorker = (worker) => {
        if (!worker) return;
        worker.addEventListener('statechange', () => {
          updateSwLabel(reg);
          if (worker.state === 'installed' && navigator.serviceWorker.controller) {
            showToast('日日手帳已更新至最新版本，重新整理即可套用');
          }
        });
      };

      watchWorker(reg.installing);
      reg.addEventListener('updatefound', () => watchWorker(reg.installing));
      await navigator.serviceWorker.ready;
      updateSwLabel(reg);
    } catch (err) {
      swStatus = '離線快取註冊失敗';
      console.warn('Service Worker 註冊失敗：', err);
      if (activeTab === 'settings') renderActiveView();
    }
  };

  if (document.readyState === 'complete') {
    doRegister();
  } else {
    window.addEventListener('load', doRegister, { once: true });
  }
}

// 啟動應用
renderActiveView();
registerServiceWorker();
