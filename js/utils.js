/**
 * 日日手帳 — 工具函式模組（日期、金額、HTML 跳脫、安全算式求值）
 */

const WEEKDAYS_ZH = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];

/** 取得本地時區的今日字串 YYYY-MM-DD（避免 UTC 時差偏移） */
export function getTodayStr() {
  return formatDateKey(new Date());
}

/** 將 Date 物件轉為本地 YYYY-MM-DD */
export function formatDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** 將 YYYY-MM-DD 轉為本地 00:00 Date 物件 */
export function parseDateKey(dateStr) {
  const [y, m, d] = String(dateStr).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/** 日期增減天數 */
export function shiftDate(dateStr, deltaDays) {
  const dt = parseDateKey(dateStr);
  dt.setDate(dt.getDate() + deltaDays);
  return formatDateKey(dt);
}

/** 取得某月份增減後的 YYYY-MM */
export function shiftMonth(monthKey, deltaMonths) {
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(y, m - 1 + deltaMonths, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

/** 取得日期對應的月份鍵 YYYY-MM */
export function getMonthKey(dateStr) {
  return String(dateStr).slice(0, 7);
}

/** 取得日期對應的年份鍵 YYYY */
export function getYearKey(dateStr) {
  return String(dateStr).slice(0, 4);
}

/** 取得該月總天數 */
export function getDaysInMonth(year, monthIndex1Based) {
  return new Date(year, monthIndex1Based, 0).getDate();
}

/** 格式化顯示用日期資訊 */
export function formatDisplayDate(dateStr) {
  const dt = parseDateKey(dateStr);
  const y = dt.getFullYear();
  const m = dt.getMonth() + 1;
  const d = dt.getDate();
  const weekday = WEEKDAYS_ZH[dt.getDay()];
  const today = getTodayStr();
  const yesterday = shiftDate(today, -1);

  let relative = '';
  if (dateStr === today) relative = '今天';
  else if (dateStr === yesterday) relative = '昨天';

  return {
    year: y,
    month: m,
    day: d,
    weekday,
    full: `${y}年${m}月${d}日`,
    monthDay: `${m}月${d}日`,
    short: `${m}/${d}`,
    relative,
    isToday: dateStr === today,
  };
}

/** 格式化月份標題 YYYY年M月 */
export function formatMonthLabel(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  return `${y}年${m}月`;
}

/** 格式化金額（千分位，小數僅在非整數時顯示） */
export function formatMoney(amount, options = {}) {
  const { showSign = false, type = null, currency = '$' } = options;
  const num = Number(amount) || 0;
  const abs = Math.abs(num);
  const isInt = Math.abs(abs - Math.round(abs)) < 0.005;
  const formatted = abs.toLocaleString('zh-TW', {
    minimumFractionDigits: isInt ? 0 : 1,
    maximumFractionDigits: 2,
  });

  if (type === 'expense') return `-${currency}${formatted}`;
  if (type === 'income') return `+${currency}${formatted}`;
  if (showSign) {
    if (num > 0) return `+${currency}${formatted}`;
    if (num < 0) return `-${currency}${formatted}`;
  }
  return num < 0 ? `-${currency}${formatted}` : `${currency}${formatted}`;
}

/** HTML 跳脫，防止 XSS */
export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** 產生唯一 ID */
export function uid(prefix = 'id') {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

/** 防抖函式 */
export function debounce(fn, wait = 350) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

/**
 * 安全計算機算式求值器（遞迴下降解析，絕不使用 eval / Function）
 * 支援四則運算 + - * / × ÷、小數、括號與單元負號，例如 "85+40" -> 125
 */
export function evaluateExpression(rawExpr) {
  if (rawExpr == null) return null;
  const normalized = String(rawExpr)
    .replace(/\s+/g, '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-');

  if (!normalized) return null;
  if (!/^[0-9+\-*/.()]+$/.test(normalized)) return null;

  // 若尾端多出運算子（如使用者剛按到 "85+"），在即時預覽或運算時可由呼叫端決定，這裡嚴格解析
  const tokens = [];
  let i = 0;
  while (i < normalized.length) {
    const ch = normalized[i];
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let dotCount = 0;
      while (i < normalized.length && /[0-9.]/.test(normalized[i])) {
        if (normalized[i] === '.') dotCount += 1;
        if (dotCount > 1) return null;
        numStr += normalized[i];
        i += 1;
      }
      if (numStr === '.') return null;
      tokens.push({ type: 'num', value: parseFloat(numStr) });
    } else if ('+-*/()'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i += 1;
    } else {
      return null;
    }
  }

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseExpression() {
    let left = parseTerm();
    if (left === null) return null;
    while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = consume().value;
      const right = parseTerm();
      if (right === null) return null;
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm() {
    let left = parseFactor();
    if (left === null) return null;
    while (peek() && peek().type === 'op' && (peek().value === '*' || peek().value === '/')) {
      const op = consume().value;
      const right = parseFactor();
      if (right === null) return null;
      if (op === '/') {
        if (Math.abs(right) < 1e-12) return null;
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }

  function parseFactor() {
    const tok = peek();
    if (!tok) return null;
    if (tok.type === 'op' && (tok.value === '+' || tok.value === '-')) {
      consume();
      const val = parseFactor();
      if (val === null) return null;
      return tok.value === '-' ? -val : val;
    }
    if (tok.type === 'op' && tok.value === '(') {
      consume();
      const val = parseExpression();
      if (val === null || !peek() || peek().value !== ')') return null;
      consume();
      return val;
    }
    if (tok.type === 'num') {
      consume();
      return tok.value;
    }
    return null;
  }

  const result = parseExpression();
  if (result === null || pos !== tokens.length || !Number.isFinite(result)) {
    return null;
  }
  return Math.round(result * 100) / 100;
}

/** 判斷算式是否包含運算符號（不含開頭負號） */
export function hasOperator(expr) {
  const s = String(expr || '').replace(/^[+-]/, '');
  return /[+\-*/×÷]/.test(s);
}

/** 觸發檔案下載 */
export function downloadTextFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** CSV 欄位跳脫 */
export function csvEscape(value) {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/** 格式化日期時間（供備份時間顯示） */
export function formatTimestamp(isoString) {
  if (!isoString) return '尚未備份';
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return '尚未備份';
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  return `${y}/${m}/${d} ${hh}:${mm}`;
}
