/**
 * 日日手帳 — 日記照片全螢幕燈箱元件（支援左右切換、編輯註解、下載與刪除）
 */

import { formatBytes, photoStore } from '../photoStore.js';
import { store } from '../store.js';
import { escapeHtml, formatDisplayDate } from '../utils.js';

export class PhotoLightbox {
  constructor(backdropEl, { onToast } = {}) {
    this.backdropEl = backdropEl;
    this.onToast = onToast || (() => {});

    this.isOpen = false;
    this.date = null;
    this.activeIndex = 0;

    this._onKeyDown = this._handleKeyDown.bind(this);
    this._bindBackdrop();
  }

  _bindBackdrop() {
    if (!this.backdropEl) return;
    this.backdropEl.addEventListener('click', (e) => {
      if (e.target === this.backdropEl) {
        this.close();
      }
    });
  }

  _getPhotos() {
    if (!this.date) return [];
    const diary = store.getDiary(this.date);
    return Array.isArray(diary?.photos) ? diary.photos : [];
  }

  open({ date, photoId = null, index = 0 } = {}) {
    if (!this.backdropEl || !date) return;
    this.date = date;
    const photos = this._getPhotos();
    if (photos.length === 0) return;

    if (photoId) {
      const found = photos.findIndex((p) => p.id === photoId);
      this.activeIndex = found >= 0 ? found : 0;
    } else {
      this.activeIndex = Math.max(0, Math.min(index, photos.length - 1));
    }

    this.isOpen = true;
    this.render();
    this.backdropEl.classList.add('is-open');
    this.backdropEl.setAttribute('aria-hidden', 'false');
    document.addEventListener('keydown', this._onKeyDown);
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.backdropEl.classList.remove('is-open');
    this.backdropEl.setAttribute('aria-hidden', 'true');
    document.removeEventListener('keydown', this._onKeyDown);
  }

  _step(delta) {
    const photos = this._getPhotos();
    if (photos.length <= 1) return;
    this.activeIndex = (this.activeIndex + delta + photos.length) % photos.length;
    this.render();
  }

  _handleKeyDown(e) {
    if (!this.isOpen) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      this.close();
      return;
    }
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      this._step(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      this._step(1);
    }
  }

  async _downloadCurrent() {
    const photos = this._getPhotos();
    const photo = photos[this.activeIndex];
    if (!photo) return;
    const blob = await photoStore.getPhotoBlob(photo.id);
    if (!blob) {
      this.onToast('找不到此圖片的本機檔案');
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `日日手帳_${this.date}_${this.activeIndex + 1}.jpg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.onToast('已下載照片');
  }

  async _deleteCurrent() {
    const photos = this._getPhotos();
    const photo = photos[this.activeIndex];
    if (!photo) return;
    if (!window.confirm('確定要從這天的日記中移除這張照片嗎？')) return;

    await store.removeDiaryPhoto(this.date, photo.id);
    this.onToast('已移除照片');

    const remaining = this._getPhotos();
    if (remaining.length === 0) {
      this.close();
    } else {
      this.activeIndex = Math.min(this.activeIndex, remaining.length - 1);
      this.render();
    }
  }

  render() {
    const photos = this._getPhotos();
    if (photos.length === 0) {
      this.close();
      return;
    }

    if (this.activeIndex >= photos.length) {
      this.activeIndex = photos.length - 1;
    }

    const photo = photos[this.activeIndex];
    const info = formatDisplayDate(this.date);
    const cachedUrl = photoStore.getCachedUrl(photo.id);
    const dimText = photo.width && photo.height ? `${photo.width} × ${photo.height}` : '';
    const sizeText = photo.size ? formatBytes(photo.size) : '';
    const detailMeta = [dimText, sizeText].filter(Boolean).join(' · ');

    this.backdropEl.innerHTML = `
      <div class="lightbox-shell" role="dialog" aria-modal="true" aria-label="檢視日記照片">
        <div class="lightbox-head">
          <div class="lightbox-meta">
            <span>${info.full}</span>
            <span class="lightbox-counter">${this.activeIndex + 1} / ${photos.length}</span>
          </div>
          <div class="lightbox-head-actions">
            <button type="button" class="btn btn-sm btn-soft" data-lb-action="download" aria-label="下載照片">
              下載
            </button>
            <button type="button" class="btn btn-sm btn-danger" data-lb-action="delete" aria-label="刪除照片">
              移除
            </button>
            <button type="button" class="icon-btn" data-lb-action="close" aria-label="關閉預覽">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
            </button>
          </div>
        </div>

        <div class="lightbox-stage">
          ${
            photos.length > 1
              ? `
              <button type="button" class="lightbox-nav-btn is-prev" data-lb-step="-1" aria-label="上一張照片">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M15 18l-6-6 6-6"/></svg>
              </button>
            `
              : ''
          }
          <img
            class="lightbox-image sensitive-media"
            data-photo-id="${escapeHtml(photo.id)}"
            ${cachedUrl ? `src="${cachedUrl}"` : ''}
            alt="${escapeHtml(photo.caption || `${info.full} 的日記照片`)}"
          />
          ${
            photos.length > 1
              ? `
              <button type="button" class="lightbox-nav-btn is-next" data-lb-step="1" aria-label="下一張照片">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 18l6-6-6-6"/></svg>
              </button>
            `
              : ''
          }
        </div>

        <div class="lightbox-foot">
          <div class="lightbox-caption-row">
            <input
              type="text"
              class="input sensitive-text"
              id="lightbox-caption-input"
              value="${escapeHtml(photo.caption || '')}"
              placeholder="為這張照片寫一句小註解（例如：傍晚散步拍到的夕陽）..."
              maxlength="80"
              aria-label="照片小註解"
            />
            <button type="button" class="btn btn-sm btn-primary" data-lb-action="save-caption">儲存註解</button>
          </div>
          <div class="lightbox-sub-meta">
            <span>${detailMeta ? `已最佳化保存：${detailMeta}` : '本機離線安全保存'}</span>
            <span>${photos.length > 1 ? '可用鍵盤 ← → 切換照片' : '按 Esc 可關閉'}</span>
          </div>
        </div>
      </div>
    `;

    photoStore.hydratePhotoImages(this.backdropEl);
    this._bindInnerEvents(photo.id);
  }

  _bindInnerEvents(photoId) {
    this.backdropEl.querySelector('[data-lb-action="close"]')?.addEventListener('click', () => {
      this.close();
    });

    this.backdropEl.querySelector('[data-lb-action="download"]')?.addEventListener('click', () => {
      this._downloadCurrent();
    });

    this.backdropEl.querySelector('[data-lb-action="delete"]')?.addEventListener('click', () => {
      this._deleteCurrent();
    });

    this.backdropEl.querySelectorAll('[data-lb-step]').forEach((btn) => {
      btn.addEventListener('click', () => this._step(Number(btn.dataset.lbStep)));
    });

    const captionInput = this.backdropEl.querySelector('#lightbox-caption-input');
    const saveCaption = () => {
      if (!captionInput) return;
      store.updateDiaryPhotoCaption(this.date, photoId, captionInput.value);
      this.onToast('已更新照片註解');
    };

    this.backdropEl.querySelector('[data-lb-action="save-caption"]')?.addEventListener('click', saveCaption);
    captionInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        saveCaption();
      }
    });
  }
}
