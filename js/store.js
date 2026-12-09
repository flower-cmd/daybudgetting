/**
 * 日日手帳 — localStorage 狀態管理、示範資料與 JSON / CSV / Markdown 匯出匯入
 */

import { DEFAULT_CATEGORIES, getMoodMeta } from './categories.js';
import {
  csvEscape,
  formatDisplayDate,
  formatMoney,
  getMonthKey,
  getTodayStr,
  parseDateKey,
  shiftDate,
  uid,
} from './utils.js';

export const STORAGE_KEY = 'daily_journal_ledger_v1';

const DEFAULT_SETTINGS = {
  monthlyBudget: 18000,
  privacyMode: false,
  timelineMode: 'list', // 'list' | 'cards'
  lastBackupAt: null,
  backupDismissedDate: null,
  demoCleared: false,
};

/** 產生初次開啟用的繁體中文示範資料（含近幾日與 1 年前「歷史上的今天」） */
function createSeedData() {
  const today = getTodayStr();
  const yesterday = shiftDate(today, -1);
  const threeDaysAgo = shiftDate(today, -3);
  const sixDaysAgo = shiftDate(today, -6);
  const twoWeeksAgo = shiftDate(today, -14);
  const lastMonthDay = shiftDate(today, -34);

  // 計算恰好 1 年前同月同日（處理閏年 2/29 -> 2/28）
  const todayDt = parseDateKey(today);
  const oneYearAgoDt = new Date(todayDt.getFullYear() - 1, todayDt.getMonth(), todayDt.getDate());
  if (oneYearAgoDt.getMonth() !== todayDt.getMonth()) {
    oneYearAgoDt.setDate(0);
  }
  const oneYearAgo = `${oneYearAgoDt.getFullYear()}-${String(oneYearAgoDt.getMonth() + 1).padStart(2, '0')}-${String(oneYearAgoDt.getDate()).padStart(2, '0')}`;

  const nowIso = new Date().toISOString();

  const diaries = {
    [today]: {
      date: today,
      mood: 'fulfilled',
      title: '微涼早晨與熱拿鐵的慢節奏',
      content:
        '早上比平常早了二十分鐘出門，順路在巷口買了溫熱的拿鐵和起司蛋餅。把這週待辦清單整理好之後，心情踏實很多。\n\n提醒自己：下午記得多喝水，晚上早點休息。',
      tags: ['日常', '咖啡'],
      starred: false,
      updatedAt: nowIso,
      isDemo: true,
    },
    [yesterday]: {
      date: yesterday,
      mood: 'happy',
      title: '和老朋友晚餐敘舊',
      content:
        '下班後和好久不見的大學朋友約在東區吃拉麵，聊了彼此近一年的工作轉變與旅行計畫。雖然回家時已經快十點，但整個人像重新充飽電一樣開心！',
      tags: ['聚餐', '朋友'],
      starred: true,
      updatedAt: nowIso,
      isDemo: true,
    },
    [threeDaysAgo]: {
      date: threeDaysAgo,
      mood: 'calm',
      title: '週末整理房間與採買日用品',
      content:
        '趁著好天氣把書桌徹底清空擦拭了一遍，順手補齊了洗髮精與洗衣球。看著乾淨整齊的房間，整個人也跟著安靜下來。',
      tags: ['生活', '整理'],
      starred: false,
      updatedAt: nowIso,
      isDemo: true,
    },
    [sixDaysAgo]: {
      date: sixDaysAgo,
      mood: 'tired',
      title: '加班後買本好書犒賞自己',
      content:
        '這幾天專案進度有點緊繃，下班覺得肩頸好痠。路過誠品挑了一本關注很久的散文集，搭捷運回家時讀了兩章，壓力舒緩不少。',
      tags: ['工作', '閱讀'],
      starred: false,
      updatedAt: nowIso,
      isDemo: true,
    },
    [twoWeeksAgo]: {
      date: twoWeeksAgo,
      mood: 'happy',
      title: '河濱慢跑 5 公里達成',
      content:
        '傍晚夕陽是橘粉色的，微風吹起來很舒服。跑完去買了一杯無糖四季春，覺得身體輕盈很多。',
      tags: ['運動', '日常'],
      starred: false,
      updatedAt: nowIso,
      isDemo: true,
    },
    [lastMonthDay]: {
      date: lastMonthDay,
      mood: 'fulfilled',
      title: '上個月的小旅行回顧',
      content:
        '搭區間車到海邊走走，拍了好多底片感照片，在漁港吃了超新鮮的海鮮湯麵。記下來以後心情不好時可以翻出來看。',
      tags: ['旅行', '美食'],
      starred: true,
      updatedAt: nowIso,
      isDemo: true,
    },
    [oneYearAgo]: {
      date: oneYearAgo,
      mood: 'happy',
      title: '一年前的今天：開始寫下生活與帳本',
      content:
        '決定給自己一個溫柔的小習慣——每天花三分鐘記下今天的開銷，順便寫兩句心情。希望一年後回頭翻閱時，能看見自己認真生活的軌跡。',
      tags: ['里程碑', '手帳'],
      starred: true,
      updatedAt: nowIso,
      isDemo: true,
    },
  };

  const transactions = [
    {
      id: 'demo_tx_1',
      date: today,
      type: 'expense',
      categoryId: 'food',
      amount: 75,
      note: '起司蛋餅早餐',
      createdAt: nowIso,
      isDemo: true,
    },
    {
      id: 'demo_tx_2',
      date: today,
      type: 'expense',
      categoryId: 'drink',
      amount: 85,
      note: '熱燕麥拿鐵',
      createdAt: nowIso,
      isDemo: true,
    },
    {
      id: 'demo_tx_3',
      date: yesterday,
      type: 'expense',
      categoryId: 'social',
      amount: 340,
      note: '雞白湯拉麵與好友聚餐',
      createdAt: nowIso,
      isDemo: true,
    },
    {
      id: 'demo_tx_4',
      date: yesterday,
      type: 'expense',
      categoryId: 'transport',
      amount: 60,
      note: '捷運來回',
      createdAt: nowIso,
      isDemo: true,
    },
    {
      id: 'demo_tx_5',
      date: threeDaysAgo,
      type: 'expense',
      categoryId: 'daily',
      amount: 420,
      note: '洗髮精與洗衣球補貨',
      createdAt: nowIso,
      isDemo: true,
    },
    {
      id: 'demo_tx_6',
      date: threeDaysAgo,
      type: 'income',
      categoryId: 'salary',
      amount: 45000,
      note: '本月薪資入帳',
      createdAt: nowIso,
      isDemo: true,
    },
    {
      id: 'demo_tx_7',
      date: sixDaysAgo,
      type: 'expense',
      categoryId: 'education',
      amount: 380,
      note: '誠品散文新書',
      createdAt: nowIso,
      isDemo: true,
    },
    {
      id: 'demo_tx_8',
      date: sixDaysAgo,
      type: 'expense',
      categoryId: 'food',
      amount: 165,
      note: '加班晚餐健康餐盒',
      createdAt: nowIso,
      isDemo: true,
    },
    {
      id: 'demo_tx_9',
      date: twoWeeksAgo,
      type: 'expense',
      categoryId: 'drink',
      amount: 40,
      note: '無糖四季春',
      createdAt: nowIso,
      isDemo: true,
    },
    {
      id: 'demo_tx_10',
      date: twoWeeksAgo,
      type: 'expense',
      categoryId: 'subscription',
      amount: 199,
      note: '雲端與音樂月費',
      createdAt: nowIso,
      isDemo: true,
    },
    {
      id: 'demo_tx_11',
      date: lastMonthDay,
      type: 'expense',
      categoryId: 'travel',
      amount: 960,
      note: '海邊一日遊車票與海鮮湯麵',
      createdAt: nowIso,
      isDemo: true,
    },
    {
      id: 'demo_tx_12',
      date: lastMonthDay,
      type: 'income',
      categoryId: 'parttime',
      amount: 3200,
      note: '設計接案尾款',
      createdAt: nowIso,
      isDemo: true,
    },
    {
      id: 'demo_tx_13',
      date: oneYearAgo,
      type: 'expense',
      categoryId: 'shopping',
      amount: 290,
      note: '買了一支好寫的鋼珠筆慶祝開始記帳',
      createdAt: nowIso,
      isDemo: true,
    },
  ];

  return {
    version: 2,
    diaries,
    transactions,
    customCategories: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

/** 將舊版或匯入資料安全正規化（向下相容） */
function normalizeState(raw) {
  const base = {
    version: 2,
    diaries: {},
    transactions: [],
    customCategories: [],
    settings: { ...DEFAULT_SETTINGS },
  };
  if (!raw || typeof raw !== 'object') return base;

  if (raw.diaries && typeof raw.diaries === 'object') {
    for (const [dateKey, entry] of Object.entries(raw.diaries)) {
      if (!entry || typeof entry !== 'object') continue;
      base.diaries[dateKey] = {
        date: entry.date || dateKey,
        mood: entry.mood || '',
        title: String(entry.title || ''),
        content: String(entry.content || ''),
        tags: Array.isArray(entry.tags)
          ? entry.tags.map((t) => String(t).trim()).filter(Boolean)
          : [],
        starred: Boolean(entry.starred),
        updatedAt: entry.updatedAt || new Date().toISOString(),
        isDemo: Boolean(entry.isDemo),
      };
    }
  }

  if (Array.isArray(raw.transactions)) {
    base.transactions = raw.transactions
      .filter((tx) => tx && typeof tx === 'object' && tx.date && Number(tx.amount) > 0)
      .map((tx) => ({
        id: String(tx.id || uid('tx')),
        date: String(tx.date).slice(0, 10),
        type: tx.type === 'income' ? 'income' : 'expense',
        categoryId: String(tx.categoryId || (tx.type === 'income' ? 'other_income' : 'other_expense')),
        amount: Math.round(Math.abs(Number(tx.amount)) * 100) / 100,
        note: String(tx.note || ''),
        createdAt: tx.createdAt || new Date().toISOString(),
        isDemo: Boolean(tx.isDemo),
      }));
  }

  if (Array.isArray(raw.customCategories)) {
    base.customCategories = raw.customCategories
      .filter((c) => c && c.id && c.name)
      .map((c) => ({
        id: String(c.id),
        name: String(c.name).slice(0, 12),
        type: c.type === 'income' ? 'income' : 'expense',
        icon: String(c.icon || 'tag'),
        bg: String(c.bg || '#ECE6DF'),
        fg: String(c.fg || '#776D64'),
        isCustom: true,
      }));
  }

  if (raw.settings && typeof raw.settings === 'object') {
    base.settings = {
      ...DEFAULT_SETTINGS,
      ...raw.settings,
      monthlyBudget: Math.max(0, Number(raw.settings.monthlyBudget) || 0),
      privacyMode: Boolean(raw.settings.privacyMode),
      timelineMode: raw.settings.timelineMode === 'cards' ? 'cards' : 'list',
    };
  }

  return base;
}

class JournalStore {
  constructor() {
    this.listeners = new Set();
    this.state = this._load();
  }

  _load() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) {
        const seed = createSeedData();
        this._persist(seed);
        return seed;
      }
      return normalizeState(JSON.parse(saved));
    } catch (err) {
      console.error('讀取本地資料失敗，將使用預設資料：', err);
      return createSeedData();
    }
  }

  _persist(nextState = this.state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch (err) {
      console.error('儲存本地資料失敗：', err);
    }
  }

  _emit(changeType = 'update') {
    this._persist();
    for (const fn of this.listeners) {
      try {
        fn(changeType, this.state);
      } catch (err) {
        console.error('Store 訂閱更新錯誤：', err);
      }
    }
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /* ==================== 分類查詢與管理 ==================== */

  getAllCategories(type = null) {
    const combined = [...DEFAULT_CATEGORIES, ...this.state.customCategories];
    return type ? combined.filter((c) => c.type === type) : combined;
  }

  getCategoryById(id) {
    return (
      this.getAllCategories().find((c) => c.id === id) || {
        id: id || 'other_expense',
        name: '已刪除分類',
        type: 'expense',
        icon: 'tag',
        bg: '#ECE6DF',
        fg: '#776D64',
      }
    );
  }

  addCustomCategory({ name, type, icon, bg, fg }) {
    const cleanName = String(name || '').trim().slice(0, 12);
    if (!cleanName) return null;
    const cat = {
      id: uid('cat'),
      name: cleanName,
      type: type === 'income' ? 'income' : 'expense',
      icon: icon || 'tag',
      bg: bg || '#FDE4CF',
      fg: fg || '#B86B35',
      isCustom: true,
    };
    this.state.customCategories.push(cat);
    this._emit('categories');
    return cat;
  }

  deleteCustomCategory(id) {
    const before = this.state.customCategories.length;
    this.state.customCategories = this.state.customCategories.filter((c) => c.id !== id);
    if (this.state.customCategories.length !== before) {
      this._emit('categories');
      return true;
    }
    return false;
  }

  /* ==================== 日記讀寫 ==================== */

  getDiary(dateStr) {
    return this.state.diaries[dateStr] || null;
  }

  hasDiaryContent(entry) {
    if (!entry) return false;
    return Boolean(
      (entry.title && entry.title.trim()) ||
        (entry.content && entry.content.trim()) ||
        entry.mood ||
        entry.starred ||
        (entry.tags && entry.tags.length > 0)
    );
  }

  saveDiary(dateStr, patch, { silent = false } = {}) {
    const prev = this.state.diaries[dateStr] || {
      date: dateStr,
      mood: '',
      title: '',
      content: '',
      tags: [],
      starred: false,
      updatedAt: new Date().toISOString(),
    };

    const next = {
      ...prev,
      ...patch,
      date: dateStr,
      updatedAt: new Date().toISOString(),
      isDemo: false, // 一旦使用者編輯即視為正式資料
    };

    if (this.hasDiaryContent(next)) {
      this.state.diaries[dateStr] = next;
    } else {
      delete this.state.diaries[dateStr];
    }

    if (silent) {
      this._persist();
    } else {
      this._emit('diary');
    }
    return next;
  }

  /* ==================== 帳目讀寫 ==================== */

  getTransactionsByDate(dateStr) {
    return this.state.transactions
      .filter((tx) => tx.date === dateStr)
      .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
  }

  getTransactionById(id) {
    return this.state.transactions.find((tx) => tx.id === id) || null;
  }

  addTransaction({ date, type, categoryId, amount, note }) {
    const numAmount = Math.round(Math.abs(Number(amount)) * 100) / 100;
    if (!numAmount || !Number.isFinite(numAmount)) return null;
    const tx = {
      id: uid('tx'),
      date: date || getTodayStr(),
      type: type === 'income' ? 'income' : 'expense',
      categoryId,
      amount: numAmount,
      note: String(note || '').trim(),
      createdAt: new Date().toISOString(),
      isDemo: false,
    };
    this.state.transactions.push(tx);
    this._emit('transactions');
    return tx;
  }

  updateTransaction(id, patch) {
    const idx = this.state.transactions.findIndex((tx) => tx.id === id);
    if (idx === -1) return null;
    const prev = this.state.transactions[idx];
    const numAmount =
      patch.amount !== undefined
        ? Math.round(Math.abs(Number(patch.amount)) * 100) / 100
        : prev.amount;
    if (!numAmount || !Number.isFinite(numAmount)) return null;

    const updated = {
      ...prev,
      ...patch,
      amount: numAmount,
      note: patch.note !== undefined ? String(patch.note).trim() : prev.note,
      isDemo: false,
    };
    this.state.transactions[idx] = updated;
    this._emit('transactions');
    return updated;
  }

  deleteTransaction(id) {
    const before = this.state.transactions.length;
    this.state.transactions = this.state.transactions.filter((tx) => tx.id !== id);
    if (this.state.transactions.length !== before) {
      this._emit('transactions');
      return true;
    }
    return false;
  }

  /* ==================== 綜合查詢與指標 ==================== */

  /** 取得所有有日記或帳目的日期（由新到舊） */
  getAllActiveDates() {
    const set = new Set();
    for (const [date, entry] of Object.entries(this.state.diaries)) {
      if (this.hasDiaryContent(entry)) set.add(date);
    }
    for (const tx of this.state.transactions) {
      set.add(tx.date);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }

  /** 取得某日帳目統計 */
  getDayTotals(dateStr) {
    const list = this.getTransactionsByDate(dateStr);
    let expense = 0;
    let income = 0;
    for (const tx of list) {
      if (tx.type === 'income') income += tx.amount;
      else expense += tx.amount;
    }
    return {
      expense: Math.round(expense * 100) / 100,
      income: Math.round(income * 100) / 100,
      net: Math.round((income - expense) * 100) / 100,
      count: list.length,
    };
  }

  /** 取得當月有日記與記帳的日期集合（供月曆藍點／橘點） */
  getMonthIndicators(monthKey) {
    const diaryDates = new Set();
    const ledgerDates = new Set();
    for (const [date, entry] of Object.entries(this.state.diaries)) {
      if (date.startsWith(monthKey) && this.hasDiaryContent(entry)) {
        diaryDates.add(date);
      }
    }
    for (const tx of this.state.transactions) {
      if (tx.date.startsWith(monthKey)) {
        ledgerDates.add(tx.date);
      }
    }
    return { diaryDates, ledgerDates };
  }

  /** 計算連續書寫天數 (Streak) */
  getWritingStreak() {
    const today = getTodayStr();
    const yesterday = shiftDate(today, -1);
    const hasWritten = (d) => this.hasDiaryContent(this.state.diaries[d]);

    let cursor = hasWritten(today) ? today : hasWritten(yesterday) ? yesterday : null;
    if (!cursor) return 0;

    let streak = 0;
    while (hasWritten(cursor)) {
      streak += 1;
      cursor = shiftDate(cursor, -1);
    }
    return streak;
  }

  /** 計算是否仍有示範資料 */
  hasDemoData() {
    const hasDemoDiary = Object.values(this.state.diaries).some((d) => d.isDemo);
    const hasDemoTx = this.state.transactions.some((t) => t.isDemo);
    return hasDemoDiary || hasDemoTx;
  }

  /** 是否顯示未備份提醒（有使用者正式紀錄且超過 14 天未備份或從未備份） */
  shouldShowBackupReminder() {
    const today = getTodayStr();
    if (this.state.settings.backupDismissedDate === today) return false;

    const realDiaries = Object.values(this.state.diaries).filter(
      (d) => !d.isDemo && this.hasDiaryContent(d)
    ).length;
    const realTxs = this.state.transactions.filter((t) => !t.isDemo).length;
    if (realDiaries + realTxs < 3) return false;

    if (!this.state.settings.lastBackupAt) return true;
    const diffMs = Date.now() - new Date(this.state.settings.lastBackupAt).getTime();
    return diffMs > 14 * 24 * 60 * 60 * 1000;
  }

  /* ==================== 設定更新 ==================== */

  updateSettings(patch) {
    this.state.settings = {
      ...this.state.settings,
      ...patch,
    };
    this._emit('settings');
  }

  dismissBackupReminderToday() {
    this.updateSettings({ backupDismissedDate: getTodayStr() });
  }

  /* ==================== 備份、還原與匯出 ==================== */

  exportJsonBackup() {
    this.state.settings.lastBackupAt = new Date().toISOString();
    this._emit('settings');
    return JSON.stringify(this.state, null, 2);
  }

  importJsonBackup(rawText) {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('備份格式不正確');
    }
    if (!parsed.diaries && !parsed.transactions) {
      throw new Error('找不到日記或記帳資料欄位');
    }
    this.state = normalizeState(parsed);
    this._emit('import');
    return {
      diaryCount: Object.keys(this.state.diaries).length,
      txCount: this.state.transactions.length,
    };
  }

  /** 匯出 Excel 帳務報表（含 UTF-8 BOM 防止中文亂碼） */
  exportCsvLedger() {
    const header = ['日期', '類型', '分類', '金額', '備註'];
    const sorted = [...this.state.transactions].sort((a, b) => a.date.localeCompare(b.date));
    const rows = sorted.map((tx) => {
      const cat = this.getCategoryById(tx.categoryId);
      return [
        tx.date,
        tx.type === 'income' ? '收入' : '支出',
        cat.name,
        tx.type === 'income' ? tx.amount : -tx.amount,
        tx.note || '',
      ]
        .map(csvEscape)
        .join(',');
    });
    return '\uFEFF' + [header.join(','), ...rows].join('\r\n');
  }

  /** 匯出完整 Markdown 日記（含每日帳目摘要） */
  exportMarkdownDiary() {
    const dates = this.getAllActiveDates().reverse(); // 由舊到新方便閱讀
    const lines = [
      '# 日日手帳 — 完整日記與帳目備份',
      '',
      `> 匯出日期：${getTodayStr()}｜共 ${dates.length} 天紀錄`,
      '',
    ];

    let currentMonth = '';
    for (const date of dates) {
      const mKey = getMonthKey(date);
      if (mKey !== currentMonth) {
        currentMonth = mKey;
        const [y, m] = mKey.split('-');
        lines.push(`## ${y} 年 ${Number(m)} 月`, '');
      }

      const info = formatDisplayDate(date);
      const diary = this.getDiary(date);
      const mood = diary?.mood ? getMoodMeta(diary.mood) : null;
      const star = diary?.starred ? ' ★' : '';
      const heading = `### ${info.full}（${info.weekday}）${mood ? ` ${mood.emoji} ${mood.label}` : ''}${star}`;
      lines.push(heading, '');

      if (diary?.title?.trim()) {
        lines.push(`**${diary.title.trim()}**`, '');
      }
      if (diary?.tags?.length) {
        lines.push(diary.tags.map((t) => `#${t}`).join(' '), '');
      }
      if (diary?.content?.trim()) {
        lines.push(diary.content.trim(), '');
      }

      const txs = this.getTransactionsByDate(date);
      if (txs.length > 0) {
        const totals = this.getDayTotals(date);
        lines.push(
          `**當日帳目**（支出 ${formatMoney(totals.expense)}／收入 ${formatMoney(totals.income)}）`,
          ''
        );
        for (const tx of txs) {
          const cat = this.getCategoryById(tx.categoryId);
          const signAmt = formatMoney(tx.amount, { type: tx.type });
          const notePart = tx.note ? ` — ${tx.note}` : '';
          lines.push(`- ${cat.name}：${signAmt}${notePart}`);
        }
        lines.push('');
      }
      lines.push('---', '');
    }

    return lines.join('\n');
  }

  /** 清除示範資料（保留使用者自己建立的紀錄） */
  clearDemoData() {
    for (const [date, entry] of Object.entries(this.state.diaries)) {
      if (entry.isDemo) delete this.state.diaries[date];
    }
    this.state.transactions = this.state.transactions.filter((tx) => !tx.isDemo);
    this.state.settings.demoCleared = true;
    this._emit('clear-demo');
  }

  /** 清除全部資料 */
  resetAllData() {
    this.state = {
      version: 2,
      diaries: {},
      transactions: [],
      customCategories: [],
      settings: { ...DEFAULT_SETTINGS, demoCleared: true },
    };
    this._emit('reset');
  }
}

export const store = new JournalStore();
