/**
 * 日日手帳 — 簡單記帳風格底部彈出式計算機記帳鍵盤元件
 */

import { renderCategoryBubble } from '../categories.js';
import { store } from '../store.js';
import {
  escapeHtml,
  evaluateExpression,
  formatMoney,
  getTodayStr,
  hasOperator,
} from '../utils.js';

const OPERATORS = new Set(['+', '-', '×', '÷']);

export class CalculatorModal {
  constructor(backdropEl, { onSaved, onToast } = {}) {
    this.backdropEl = backdropEl;
    this.onSaved = onSaved || (() => {});
    this.onToast = onToast || (() => {});

    this.isOpen = false;
    this.editTxId = null;
    this.type = 'expense';
    this.categoryId = 'food';
    this.date = getTodayStr();
    this.note = '';
    this.expr = '0';

    this._onKeyDown = this._handleKeyDown.bind(this);
    this._bindBackdrop();
  }

  _bindBackdrop() {
    this.backdropEl.addEventListener('click', (e) => {
      if (e.target === this.backdropEl) {
        this.close();
      }
    });
  }

  open({ date = null, editTxId = null, defaultType = 'expense' } = {}) {
    if (editTxId) {
      const tx = store.getTransactionById(editTxId);
      if (!tx) return;
      this.editTxId = tx.id;
      this.type = tx.type;
      this.categoryId = tx.categoryId;
      this.date = tx.date;
      this.note = tx.note || '';
      this.expr = String(tx.amount);
    } else {
      this.editTxId = null;
      this.type = defaultType === 'income' ? 'income' : 'expense';
      const cats = store.getAllCategories(this.type);
      this.categoryId = cats[0]?.id || (this.type === 'income' ? 'salary' : 'food');
      this.date = date || getTodayStr();
      this.note = '';
      this.expr = '0';
    }

    this.isOpen = true;
    this.render();
    this.backdropEl.classList.add('is-open');
    this.backdropEl.setAttribute('aria-hidden', 'false');
    document.addEventListener('keydown', this._onKeyDown);
  }

  close() {
    this.isOpen = false;
    this.backdropEl.classList.remove('is-open');
    this.backdropEl.setAttribute('aria-hidden', 'true');
    document.removeEventListener('keydown', this._onKeyDown);
  }

  _switchType(nextType) {
    if (this.type === nextType) return;
    this.type = nextType;
    const cats = store.getAllCategories(this.type);
    if (!cats.some((c) => c.id === this.categoryId)) {
      this.categoryId = cats[0]?.id || (this.type === 'income' ? 'salary' : 'food');
    }
    this.render();
  }

  _selectCategory(catId) {
    this.categoryId = catId;
    this._updateCategorySelectionUi();
    this._updateDisplayUi();
  }

  _appendDigit(digit) {
    if (this.expr.length >= 28) return;
    if (this.expr === '0') {
      this.expr = digit;
    } else {
      // 防止單一數字段出現前導多零 (e.g. 85+00)
      const parts = this.expr.split(/[+\-×÷]/);
      const lastSegment = parts[parts.length - 1];
      if (lastSegment === '0') {
        this.expr = this.expr.slice(0, -1) + digit;
      } else {
        this.expr += digit;
      }
    }
    this._updateDisplayUi();
  }

  _appendDot() {
    if (this.expr.length >= 28) return;
    const lastChar = this.expr.slice(-1);
    if (OPERATORS.has(lastChar)) {
      this.expr += '0.';
    } else {
      const parts = this.expr.split(/[+\-×÷]/);
      const lastSegment = parts[parts.length - 1];
      if (!lastSegment.includes('.')) {
        this.expr += '.';
      }
    }
    this._updateDisplayUi();
  }

  _appendOperator(op) {
    if (this.expr.length >= 28) return;
    const lastChar = this.expr.slice(-1);
    if (OPERATORS.has(lastChar)) {
      this.expr = this.expr.slice(0, -1) + op;
    } else if (lastChar === '.') {
      this.expr = this.expr.slice(0, -1) + op;
    } else {
      this.expr += op;
    }
    this._updateDisplayUi();
  }

  _backspace() {
    if (this.expr.length <= 1) {
      this.expr = '0';
    } else {
      this.expr = this.expr.slice(0, -1);
    }
    this._updateDisplayUi();
  }

  _clear() {
    this.expr = '0';
    this._updateDisplayUi();
  }

  _resolveCurrentValue() {
    const trimmed = this.expr.replace(/[+\-×÷.]+$/, '');
    if (!trimmed) return null;
    return evaluateExpression(trimmed);
  }

  _evaluateInPlace() {
    const val = this._resolveCurrentValue();
    if (val === null) {
      this.onToast('算式格式有誤，請檢查輸入');
      return;
    }
    if (val < 0) {
      this.onToast('金額不可為負數');
      return;
    }
    this.expr = String(val);
    this._updateDisplayUi();
  }

  _submit() {
    const val = this._resolveCurrentValue();
    if (val === null || val <= 0) {
      this.onToast('請輸入大於 0 的金額');
      return;
    }

    const cat = store.getCategoryById(this.categoryId);
    const payload = {
      date: this.date || getTodayStr(),
      type: this.type,
      categoryId: this.categoryId,
      amount: val,
      note: this.note,
    };

    let saved;
    if (this.editTxId) {
      saved = store.updateTransaction(this.editTxId, payload);
      this.onToast(`已更新：${cat.name} ${formatMoney(val, { type: this.type })}`);
    } else {
      saved = store.addTransaction(payload);
      this.onToast(`已入帳：${cat.name} ${formatMoney(val, { type: this.type })}`);
    }

    this.close();
    if (saved) {
      this.onSaved(saved);
    }
  }

  _deleteEditing() {
    if (!this.editTxId) return;
    if (window.confirm('確定要刪除這筆帳目嗎？')) {
      store.deleteTransaction(this.editTxId);
      this.onToast('已刪除該筆帳目');
      this.close();
    }
  }

  _handleKeyDown(e) {
    if (!this.isOpen) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      this.close();
      return;
    }

    const tag = document.activeElement?.tagName;
    const isTypingInput = tag === 'INPUT' || tag === 'TEXTAREA';

    if (isTypingInput) {
      if (e.key === 'Enter') {
        e.preventDefault();
        this._submit();
      }
      return;
    }

    if (/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      this._appendDigit(e.key);
    } else if (e.key === '.') {
      e.preventDefault();
      this._appendDot();
    } else if (e.key === '+') {
      e.preventDefault();
      this._appendOperator('+');
    } else if (e.key === '-') {
      e.preventDefault();
      this._appendOperator('-');
    } else if (e.key === '*') {
      e.preventDefault();
      this._appendOperator('×');
    } else if (e.key === '/') {
      e.preventDefault();
      this._appendOperator('÷');
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      this._backspace();
    } else if (e.key === 'Delete' || e.key.toLowerCase() === 'c') {
      e.preventDefault();
      this._clear();
    } else if (e.key === '=') {
      e.preventDefault();
      this._evaluateInPlace();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      this._submit();
    }
  }

  _updateCategorySelectionUi() {
    const btns = this.backdropEl.querySelectorAll('.calc-cat-btn');
    btns.forEach((btn) => {
      btn.classList.toggle('is-selected', btn.dataset.catId === this.categoryId);
    });
  }

  _updateDisplayUi() {
    const exprEl = this.backdropEl.querySelector('#calc-expr-line');
    const previewEl = this.backdropEl.querySelector('#calc-preview-line');
    const catWrapEl = this.backdropEl.querySelector('#calc-selected-cat');
    if (!exprEl || !previewEl || !catWrapEl) return;

    const cat = store.getCategoryById(this.categoryId);
    catWrapEl.innerHTML = `${renderCategoryBubble(cat, 'cat-bubble-sm')}<span>${escapeHtml(cat.name)}</span>`;
    exprEl.textContent = this.expr;

    if (hasOperator(this.expr)) {
      const val = this._resolveCurrentValue();
      previewEl.textContent = val !== null && val >= 0 ? `= ${formatMoney(val)}` : '算式輸入中...';
    } else {
      const num = parseFloat(this.expr);
      previewEl.textContent =
        Number.isFinite(num) && num > 0
          ? `${this.type === 'income' ? '收入' : '支出'} ${formatMoney(num)}`
          : '支援輸入算式（如 85+40）';
    }
  }

  render() {
    const cats = store.getAllCategories(this.type);
    const activeCat = store.getCategoryById(this.categoryId);

    this.backdropEl.innerHTML = `
      <div class="calc-sheet" role="dialog" aria-modal="true" aria-label="${this.editTxId ? '編輯帳目' : '快速記帳計算機'}">
        <div class="calc-head">
          <div class="segmented" role="tablist">
            <button type="button" class="segmented-btn ${this.type === 'expense' ? 'is-active' : ''}" data-calc-type="expense">支出</button>
            <button type="button" class="segmented-btn ${this.type === 'income' ? 'is-active' : ''}" data-calc-type="income">收入</button>
          </div>
          <div class="calc-head-actions">
            ${
              this.editTxId
                ? '<button type="button" class="btn btn-sm btn-danger" data-calc-action="delete">刪除</button>'
                : ''
            }
            <button type="button" class="icon-btn" data-calc-action="close" aria-label="關閉記帳視窗">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
            </button>
          </div>
        </div>

        <div class="calc-cat-grid" role="listbox" aria-label="選擇記帳分類">
          ${cats
            .map(
              (cat) => `
              <button
                type="button"
                class="calc-cat-btn ${cat.id === this.categoryId ? 'is-selected' : ''}"
                data-cat-id="${escapeHtml(cat.id)}"
                role="option"
                aria-selected="${cat.id === this.categoryId}"
              >
                ${renderCategoryBubble(cat)}
                <span class="calc-cat-label">${escapeHtml(cat.name)}</span>
              </button>
            `
            )
            .join('')}
        </div>

        <div class="calc-meta-bar">
          <input type="date" class="input" id="calc-date-input" value="${escapeHtml(this.date)}" aria-label="記帳日期" />
          <input type="text" class="input" id="calc-note-input" value="${escapeHtml(this.note)}" placeholder="備註（例如：熱拿鐵、午餐）" maxlength="60" aria-label="帳目備註" />
        </div>

        <div class="calc-display">
          <div class="calc-display-cat" id="calc-selected-cat">
            ${renderCategoryBubble(activeCat, 'cat-bubble-sm')}
            <span>${escapeHtml(activeCat.name)}</span>
          </div>
          <div class="calc-display-numbers">
            <div class="calc-expr-line" id="calc-expr-line">${escapeHtml(this.expr)}</div>
            <div class="calc-preview-line" id="calc-preview-line"></div>
          </div>
        </div>

        <div class="calc-keypad" role="group" aria-label="計算機數字鍵盤">
          <button type="button" class="calc-key" data-key="7">7</button>
          <button type="button" class="calc-key" data-key="8">8</button>
          <button type="button" class="calc-key" data-key="9">9</button>
          <button type="button" class="calc-key is-util" data-key="BACKSPACE" aria-label="退格">⌫</button>

          <button type="button" class="calc-key" data-key="4">4</button>
          <button type="button" class="calc-key" data-key="5">5</button>
          <button type="button" class="calc-key" data-key="6">6</button>
          <button type="button" class="calc-key is-op" data-key="+">＋</button>

          <button type="button" class="calc-key" data-key="1">1</button>
          <button type="button" class="calc-key" data-key="2">2</button>
          <button type="button" class="calc-key" data-key="3">3</button>
          <button type="button" class="calc-key is-op" data-key="-">－</button>

          <button type="button" class="calc-key is-util" data-key="CLEAR">C</button>
          <button type="button" class="calc-key" data-key="0">0</button>
          <button type="button" class="calc-key" data-key=".">.</button>
          <button type="button" class="calc-key is-op" data-key="×">×</button>

          <button type="button" class="calc-key is-op" data-key="÷">÷</button>
          <button type="button" class="calc-key is-util" data-key="=">＝</button>
          <button type="button" class="calc-key is-submit" data-key="SUBMIT">
            ${this.editTxId ? '儲存修改' : '完成入帳'}
          </button>
        </div>
      </div>
    `;

    this._updateDisplayUi();
    this._bindInnerEvents();
  }

  _bindInnerEvents() {
    this.backdropEl.querySelectorAll('[data-calc-type]').forEach((btn) => {
      btn.addEventListener('click', () => this._switchType(btn.dataset.calcType));
    });

    this.backdropEl.querySelectorAll('.calc-cat-btn').forEach((btn) => {
      btn.addEventListener('click', () => this._selectCategory(btn.dataset.catId));
    });

    const closeBtn = this.backdropEl.querySelector('[data-calc-action="close"]');
    if (closeBtn) closeBtn.addEventListener('click', () => this.close());

    const deleteBtn = this.backdropEl.querySelector('[data-calc-action="delete"]');
    if (deleteBtn) deleteBtn.addEventListener('click', () => this._deleteEditing());

    const dateInput = this.backdropEl.querySelector('#calc-date-input');
    if (dateInput) {
      dateInput.addEventListener('change', (e) => {
        if (e.target.value) this.date = e.target.value;
      });
    }

    const noteInput = this.backdropEl.querySelector('#calc-note-input');
    if (noteInput) {
      noteInput.addEventListener('input', (e) => {
        this.note = e.target.value;
      });
    }

    this.backdropEl.querySelectorAll('.calc-key').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.key;
        if (/^[0-9]$/.test(key)) this._appendDigit(key);
        else if (key === '.') this._appendDot();
        else if (OPERATORS.has(key)) this._appendOperator(key);
        else if (key === 'BACKSPACE') this._backspace();
        else if (key === 'CLEAR') this._clear();
        else if (key === '=') this._evaluateInPlace();
        else if (key === 'SUBMIT') this._submit();
      });
    });
  }
}
