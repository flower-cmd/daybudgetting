/**
 * 日日手帳 — 本機日記照片儲存模組（原生 IndexedDB + 前端 Canvas 自動壓縮）
 *
 * 設計考量：
 * - localStorage 容量僅約 5MB，不適合存放大量照片；因此將壓縮後的圖片 Blob 存於 IndexedDB，
 *   localStorage 僅保存輕量索引（id、caption、寬高、大小、建立時間），完全維持向下相容。
 * - 內建 ObjectURL 記憶體快取，確保重新渲染介面時不閃爍且可於刪除時正確釋放記憶體。
 */

import { uid } from './utils.js';

const DB_NAME = 'daily_journal_photos_v1';
const STORE_NAME = 'photos';
const DB_VERSION = 1;

const MAX_PHOTO_DIMENSION = 1280;
const JPEG_QUALITY = 0.82;
export const MAX_PHOTOS_PER_DAY = 9;

let dbPromise = null;
const urlCache = new Map();

function isIndexedDbAvailable() {
  return typeof indexedDB !== 'undefined';
}

function openDb() {
  if (!isIndexedDbAvailable()) {
    return Promise.reject(new Error('此瀏覽器不支援本機圖片資料庫（IndexedDB）'));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error || new Error('開啟圖片資料庫失敗'));
    };
  });

  return dbPromise;
}

function runTx(mode, executor) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, mode);
        const store = tx.objectStore(STORE_NAME);
        let resultValue;
        try {
          const reqOrPromise = executor(store);
          if (reqOrPromise && typeof reqOrPromise.onsuccess !== 'undefined') {
            reqOrPromise.onsuccess = () => {
              resultValue = reqOrPromise.result;
            };
            reqOrPromise.onerror = () => reject(reqOrPromise.error);
          } else {
            resultValue = reqOrPromise;
          }
        } catch (err) {
          reject(err);
          return;
        }
        tx.oncomplete = () => resolve(resultValue);
        tx.onerror = () => reject(tx.error || new Error('IndexedDB 交易失敗'));
        tx.onabort = () => reject(tx.error || new Error('IndexedDB 交易已中止'));
      })
  );
}

/** 將圖片檔案於瀏覽器端等比例縮小並壓縮為 JPEG Blob */
async function compressImageFile(file) {
  if (!file) throw new Error('找不到圖片檔案');
  const isImage =
    (file.type && file.type.startsWith('image/')) ||
    /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(file.name || '');
  if (!isImage) {
    throw new Error('僅支援圖片檔案格式（JPG / PNG / WebP 等）');
  }

  let source;
  let srcWidth = 0;
  let srcHeight = 0;
  let cleanup = () => {};

  // 優先使用 createImageBitmap（自動依 EXIF 轉正手機直拍照）
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      source = bitmap;
      srcWidth = bitmap.width;
      srcHeight = bitmap.height;
      cleanup = () => bitmap.close();
    } catch {
      source = null;
    }
  }

  if (!source) {
    const tempUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('無法解析此圖片檔案'));
        el.src = tempUrl;
      });
      source = img;
      srcWidth = img.naturalWidth || img.width;
      srcHeight = img.naturalHeight || img.height;
      cleanup = () => URL.revokeObjectURL(tempUrl);
    } catch (err) {
      URL.revokeObjectURL(tempUrl);
      throw err;
    }
  }

  try {
    if (!srcWidth || !srcHeight) {
      throw new Error('圖片尺寸異常，無法處理');
    }

    const scale = Math.min(1, MAX_PHOTO_DIMENSION / Math.max(srcWidth, srcHeight));
    const targetWidth = Math.max(1, Math.round(srcWidth * scale));
    const targetHeight = Math.max(1, Math.round(srcHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('無法初始化畫布壓縮圖片');

    // 以溫和紙色墊底，避免透明 PNG 轉 JPEG 出現黑底
    ctx.fillStyle = '#F2EAE0';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, targetWidth, targetHeight);

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (b) => {
          if (b) resolve(b);
          else reject(new Error('圖片壓縮失敗'));
        },
        'image/jpeg',
        JPEG_QUALITY
      );
    });

    return {
      blob,
      width: targetWidth,
      height: targetHeight,
      size: blob.size,
      mimeType: blob.type || 'image/jpeg',
    };
  } finally {
    cleanup();
  }
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('讀取圖片資料失敗'));
    reader.readAsDataURL(blob);
  });
}

function dataUrlToBlob(dataUrl) {
  const str = String(dataUrl || '');
  const commaIdx = str.indexOf(',');
  if (commaIdx === -1) throw new Error('圖片備份格式錯誤');
  const header = str.slice(0, commaIdx);
  const base64 = str.slice(commaIdx + 1);
  const mimeMatch = header.match(/data:([^;]+);base64/i);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export function formatBytes(bytes) {
  const num = Number(bytes) || 0;
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

export const photoStore = {
  /** 壓縮並儲存上傳的圖片，回傳可安全寫入 localStorage 的輕量詮釋資料 */
  async saveImageFile(file, { caption = '' } = {}) {
    const compressed = await compressImageFile(file);
    const id = uid('photo');
    const createdAt = new Date().toISOString();

    const record = {
      id,
      blob: compressed.blob,
      width: compressed.width,
      height: compressed.height,
      size: compressed.size,
      mimeType: compressed.mimeType,
      createdAt,
    };

    await runTx('readwrite', (store) => store.put(record));

    const objUrl = URL.createObjectURL(compressed.blob);
    urlCache.set(id, objUrl);

    return {
      id,
      caption: String(caption || '').trim().slice(0, 80),
      width: compressed.width,
      height: compressed.height,
      size: compressed.size,
      createdAt,
    };
  },

  /** 同步讀取已快取的 ObjectURL（避免重新渲染閃爍） */
  getCachedUrl(id) {
    return urlCache.get(id) || null;
  },

  /** 非同步取得圖片 ObjectURL */
  async getPhotoUrl(id) {
    if (!id) return null;
    if (urlCache.has(id)) return urlCache.get(id);
    try {
      const record = await runTx('readonly', (store) => store.get(id));
      if (!record || !record.blob) return null;
      const objUrl = URL.createObjectURL(record.blob);
      urlCache.set(id, objUrl);
      return objUrl;
    } catch (err) {
      console.warn('讀取本機照片失敗：', id, err);
      return null;
    }
  },

  /** 取得原始圖片 Blob（供燈箱下載圖片使用） */
  async getPhotoBlob(id) {
    if (!id) return null;
    try {
      const record = await runTx('readonly', (store) => store.get(id));
      return record?.blob || null;
    } catch {
      return null;
    }
  },

  /** 批次載入指定 DOM 容器內所有尚未填入 src 的照片縮圖 */
  hydratePhotoImages(rootEl) {
    if (!rootEl) return;
    const imgs = rootEl.querySelectorAll('img[data-photo-id]');
    imgs.forEach((img) => {
      const id = img.dataset.photoId;
      if (!id) return;
      const cached = urlCache.get(id);
      if (cached) {
        if (img.getAttribute('src') !== cached) {
          img.src = cached;
        }
        return;
      }
      this.getPhotoUrl(id).then((url) => {
        if (url && img.isConnected && img.dataset.photoId === id) {
          img.src = url;
        }
      });
    });
  },

  /** 刪除單張照片並釋放記憶體 */
  async deletePhoto(id) {
    if (!id) return;
    const cached = urlCache.get(id);
    if (cached) {
      URL.revokeObjectURL(cached);
      urlCache.delete(id);
    }
    try {
      await runTx('readwrite', (store) => store.delete(id));
    } catch (err) {
      console.warn('刪除本機照片失敗：', id, err);
    }
  },

  /** 批次刪除多張照片 */
  async deletePhotos(ids) {
    if (!Array.isArray(ids) || ids.length === 0) return;
    for (const id of ids) {
      const cached = urlCache.get(id);
      if (cached) {
        URL.revokeObjectURL(cached);
        urlCache.delete(id);
      }
    }
    try {
      await openDb().then(
        (db) =>
          new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, 'readwrite');
            const store = tx.objectStore(STORE_NAME);
            ids.forEach((id) => store.delete(id));
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
          })
      );
    } catch (err) {
      console.warn('批次刪除照片失敗：', err);
    }
  },

  /** 清空所有本機照片 */
  async clearAllPhotos() {
    for (const url of urlCache.values()) {
      URL.revokeObjectURL(url);
    }
    urlCache.clear();
    if (!isIndexedDbAvailable()) return;
    try {
      await runTx('readwrite', (store) => store.clear());
    } catch (err) {
      console.warn('清空照片資料庫失敗：', err);
    }
  },

  /** 取得已儲存照片張數與總大小 */
  async getStorageStats() {
    if (!isIndexedDbAvailable()) return { count: 0, totalBytes: 0 };
    try {
      const records = await runTx('readonly', (store) => store.getAll());
      const list = Array.isArray(records) ? records : [];
      const totalBytes = list.reduce((sum, rec) => sum + (rec.size || rec.blob?.size || 0), 0);
      return { count: list.length, totalBytes };
    } catch {
      return { count: 0, totalBytes: 0 };
    }
  },

  /** 將指定（或全部）照片匯出為 Data URL 對照表（供 JSON 完整備份） */
  async exportPhotosAsDataUrlMap(allowedIds = null) {
    if (!isIndexedDbAvailable()) return {};
    try {
      const records = await runTx('readonly', (store) => store.getAll());
      const allowedSet = allowedIds ? new Set(allowedIds) : null;
      const result = {};
      for (const rec of records || []) {
        if (!rec?.id || !rec.blob) continue;
        if (allowedSet && !allowedSet.has(rec.id)) continue;
        result[rec.id] = await blobToDataUrl(rec.blob);
      }
      return result;
    } catch (err) {
      console.warn('匯出照片資料失敗：', err);
      return {};
    }
  },

  /** 從備份的 Data URL 對照表還原圖片到 IndexedDB */
  async restorePhotosFromDataUrlMap(photoBlobsMap, { replaceAll = true } = {}) {
    if (!isIndexedDbAvailable()) return 0;
    if (replaceAll) {
      await this.clearAllPhotos();
    }
    if (!photoBlobsMap || typeof photoBlobsMap !== 'object') return 0;

    const entries = Object.entries(photoBlobsMap).filter(
      ([id, dataUrl]) => id && typeof dataUrl === 'string' && dataUrl.startsWith('data:image/')
    );
    if (entries.length === 0) return 0;

    let restored = 0;
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (const [id, dataUrl] of entries) {
        try {
          const blob = dataUrlToBlob(dataUrl);
          store.put({
            id,
            blob,
            size: blob.size,
            mimeType: blob.type || 'image/jpeg',
            createdAt: new Date().toISOString(),
          });
          restored += 1;
        } catch (err) {
          console.warn('略過異常的備份圖片：', id, err);
        }
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    return restored;
  },
};
