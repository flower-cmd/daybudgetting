/**
 * 日日手帳 — 簡單記帳風格統計頁（月/年切換、預算進度、甜甜圈圖與分類展開明細、日/月趨勢圖、心情×消費洞察、12個月年度熱力圖）
 */

import { MOODS, getMoodMeta, renderCategoryBubble } from '../categories.js';
import { store } from '../store.js';
import {
  escapeHtml,
  formatDisplayDate,
  formatMoney,
  formatMonthLabel,
  getDaysInMonth,
  getMonthKey,
  getTodayStr,
  getYearKey,
  shiftMonth,
} from '../utils.js';

export function createStatsView({ onJumpToDate, onOpenCalc, onNavigate }) {
  const today = getTodayStr();
  let periodMode = 'month'; // 'month' | 'year'
  let selectedMonth = getMonthKey(today);
  let selectedYear = Number(getYearKey(today));
  let donutType = 'expense'; // 'expense' | 'income'
  let expandedCatId = null;

  function getActivePrefix() {
    return periodMode === 'month' ? selectedMonth : String(selectedYear);
  }

  function getPeriodTransactions() {
    const prefix = getActivePrefix();
    return store.state.transactions.filter((tx) => tx.date.startsWith(prefix));
  }

  function getPeriodDiaryDates() {
    const prefix = getActivePrefix();
    return Object.entries(store.state.diaries)
      .filter(([date, entry]) => date.startsWith(prefix) && store.hasDiaryContent(entry))
      .map(([date]) => date);
  }

  /** 建立 SVG 甜甜圈圓餅圖 HTML */
  function buildDonutSvg(groups, total) {
    const r = 74;
    const circumference = 2 * Math.PI * r;
    if (total <= 0 || groups.length === 0) {
      return `
        <div class="donut-chart-box">
          <svg class="donut-svg" viewBox="0 0 200 200" aria-hidden="true">
            <circle cx="100" cy="100" r="${r}" fill="none" stroke="var(--bg-subtle)" stroke-width="24"/>
          </svg>
          <div class="donut-center">
            <span class="donut-center-label">${donutType === 'income' ? '本期收入' : '本期支出'}</span>
            <span class="donut-center-val sensitive-amount">$0</span>
          </div>
        </div>
      `;
    }

    let offset = 0;
    const segments = groups
      .map((g) => {
        const fraction = g.total / total;
        const dash = Math.max(fraction * circumference, 1.5);
        const gap = Math.max(circumference - dash, 0);
        const seg = `
          <circle
            class="donut-segment ${expandedCatId === g.category.id ? 'is-active' : ''}"
            cx="100"
            cy="100"
            r="${r}"
            fill="none"
            stroke="${g.category.fg}"
            stroke-width="24"
            stroke-dasharray="${dash.toFixed(2)} ${gap.toFixed(2)}"
            stroke-dashoffset="${(-offset).toFixed(2)}"
            data-toggle-cat="${escapeHtml(g.category.id)}"
          >
            <title>${escapeHtml(g.category.name)} ${formatMoney(g.total)} (${Math.round(fraction * 100)}%)</title>
          </circle>
        `;
        offset += dash;
        return seg;
      })
      .join('');

    return `
      <div class="donut-chart-box">
        <svg class="donut-svg" viewBox="0 0 200 200" role="img" aria-label="${donutType === 'income' ? '收入' : '支出'}分類甜甜圈圖">
          <circle cx="100" cy="100" r="${r}" fill="none" stroke="var(--bg-subtle)" stroke-width="24"/>
          ${segments}
        </svg>
        <div class="donut-center">
          <span class="donut-center-label">${donutType === 'income' ? '總收入' : '總支出'}</span>
          <span class="donut-center-val sensitive-amount">${formatMoney(total)}</span>
        </div>
      </div>
    `;
  }

  /** 建立日／月趨勢長條圖 HTML */
  function buildTrendChartHtml(periodTxs) {
    if (periodMode === 'month') {
      const [y, m] = selectedMonth.split('-').map(Number);
      const days = getDaysInMonth(y, m);
      const dailyExp = new Array(days).fill(0);
      const dailyInc = new Array(days).fill(0);

      for (const tx of periodTxs) {
        const dIdx = Number(tx.date.slice(8, 10)) - 1;
        if (dIdx >= 0 && dIdx < days) {
          if (tx.type === 'income') dailyInc[dIdx] += tx.amount;
          else dailyExp[dIdx] += tx.amount;
        }
      }

      const maxVal = Math.max(...dailyExp, 1);
      const totalExp = dailyExp.reduce((a, b) => a + b, 0);
      const activeDays = dailyExp.filter((v) => v > 0).length;
      const avgExp = activeDays > 0 ? Math.round(totalExp / activeDays) : 0;

      return `
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">每日消費趨勢</h2>
              <p class="card-subtitle">有消費日平均 <span class="sensitive-amount">${formatMoney(avgExp)}</span>／日</p>
            </div>
          </div>
          <div class="trend-chart-scroll">
            <div class="trend-bars" style="min-width:560px;">
              ${dailyExp
                .map((exp, idx) => {
                  const dayNum = idx + 1;
                  const pct = exp > 0 ? Math.max((exp / maxVal) * 100, 5) : 0;
                  const dateStr = `${selectedMonth}-${String(dayNum).padStart(2, '0')}`;
                  return `
                    <button
                      type="button"
                      class="trend-bar-col"
                      data-trend-info="${m}月${dayNum}日｜支出 ${formatMoney(exp)}｜收入 ${formatMoney(dailyInc[idx])}"
                      data-trend-date="${dateStr}"
                      title="${m}月${dayNum}日 支出 ${formatMoney(exp)}"
                    >
                      <div class="trend-bar-stack">
                        <div class="trend-bar-fill ${exp <= 0 ? 'is-zero' : ''}" style="height:${pct.toFixed(1)}%;"></div>
                      </div>
                      <span class="trend-bar-label">${dayNum === 1 || dayNum % 5 === 0 || dayNum === days ? dayNum : ''}</span>
                    </button>
                  `;
                })
                .join('')}
            </div>
          </div>
          <div class="trend-readout sensitive-amount" id="stats-trend-readout">
            點擊或滑過任一長條可查看當日收支明細，再次點擊可前往該日手帳
          </div>
        </div>
      `;
    }

    // 年統計：12 個月支出與收入對照長條圖
    const monthExp = new Array(12).fill(0);
    const monthInc = new Array(12).fill(0);
    for (const tx of periodTxs) {
      const mIdx = Number(tx.date.slice(5, 7)) - 1;
      if (mIdx >= 0 && mIdx < 12) {
        if (tx.type === 'income') monthInc[mIdx] += tx.amount;
        else monthExp[mIdx] += tx.amount;
      }
    }
    const maxVal = Math.max(...monthExp, ...monthInc, 1);

    return `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">${selectedYear} 年各月收支趨勢</h2>
            <p class="card-subtitle">暖橘色為支出、鼠尾草綠為收入</p>
          </div>
        </div>
        <div class="trend-chart-scroll">
          <div class="trend-bars" style="min-width:480px;">
            ${monthExp
              .map((exp, idx) => {
                const inc = monthInc[idx];
                const expPct = exp > 0 ? Math.max((exp / maxVal) * 100, 5) : 0;
                const incPct = inc > 0 ? Math.max((inc / maxVal) * 100, 5) : 0;
                const mNum = idx + 1;
                return `
                  <button
                    type="button"
                    class="trend-bar-col"
                    data-trend-info="${selectedYear}年${mNum}月｜支出 ${formatMoney(exp)}｜收入 ${formatMoney(inc)}｜結餘 ${formatMoney(inc - exp, { showSign: true })}"
                    title="${mNum}月 支出 ${formatMoney(exp)} / 收入 ${formatMoney(inc)}"
                  >
                    <div class="trend-bar-stack">
                      <div class="trend-bar-fill ${exp <= 0 ? 'is-zero' : ''}" style="height:${expPct.toFixed(1)}%;"></div>
                      <div class="trend-bar-fill is-income ${inc <= 0 ? 'is-zero' : ''}" style="height:${incPct.toFixed(1)}%;"></div>
                    </div>
                    <span class="trend-bar-label">${mNum}月</span>
                  </button>
                `;
              })
              .join('')}
          </div>
        </div>
        <div class="trend-readout sensitive-amount" id="stats-trend-readout">
          滑過或點擊各月份長條，可檢視該月收支與結餘摘要
        </div>
      </div>
    `;
  }

  /** 建立「心情 × 消費洞察」HTML */
  function buildMoodInsightHtml() {
    const prefix = getActivePrefix();
    const moodStats = new Map();

    for (const [date, entry] of Object.entries(store.state.diaries)) {
      if (!date.startsWith(prefix) || !entry.mood) continue;
      const dayExpense = store.getDayTotals(date).expense;
      if (!moodStats.has(entry.mood)) {
        moodStats.set(entry.mood, { moodId: entry.mood, days: 0, totalExpense: 0 });
      }
      const bucket = moodStats.get(entry.mood);
      bucket.days += 1;
      bucket.totalExpense += dayExpense;
    }

    const rows = Array.from(moodStats.values())
      .map((item) => ({
        ...item,
        meta: getMoodMeta(item.moodId),
        avg: item.days > 0 ? Math.round(item.totalExpense / item.days) : 0,
      }))
      .filter((r) => r.meta)
      .sort((a, b) => b.avg - a.avg);

    if (rows.length === 0) {
      return `
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">心情 × 消費洞察</h2>
              <p class="card-subtitle">觀察不同情緒狀態下的平均單日花費</p>
            </div>
          </div>
          <div class="empty-state" style="padding:20px 10px;">
            <p>本期尚未記錄心情標籤，在今日日記點選心情後即可自動生成洞察。</p>
          </div>
        </div>
      `;
    }

    const maxAvg = Math.max(...rows.map((r) => r.avg), 1);
    const highest = rows[0];
    const lowest = rows[rows.length - 1];

    let insightMsg = `本期記錄到「${highest.meta.label}」共 ${highest.days} 天，平均單日花費 ${formatMoney(highest.avg)}。`;
    if (rows.length >= 2 && highest.avg !== lowest.avg) {
      insightMsg = `在「${highest.meta.label}」的日子平均單日消費最高（${formatMoney(highest.avg)}／日），而在「${lowest.meta.label}」的日子花費相對平緩（${formatMoney(lowest.avg)}／日）。`;
    }

    return `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">心情 × 消費洞察</h2>
            <p class="card-subtitle">不同心情日子的平均單日支出</p>
          </div>
        </div>
        <div class="mood-insight-list">
          ${rows
            .map((r) => {
              const widthPct = r.avg > 0 ? Math.max((r.avg / maxAvg) * 100, 6) : 2;
              return `
                <div class="mood-insight-row">
                  <span class="mood-insight-pill" style="background:${r.meta.bg};color:${r.meta.fg};">
                    ${r.meta.emoji} ${r.meta.label}
                  </span>
                  <div class="mood-insight-track" title="${r.meta.label}：${r.days} 天，平均 ${formatMoney(r.avg)}/日">
                    <div class="mood-insight-fill" style="width:${widthPct.toFixed(1)}%;background:${r.meta.bar};"></div>
                  </div>
                  <span class="mood-insight-val sensitive-amount">${formatMoney(r.avg)}/日</span>
                </div>
              `;
            })
            .join('')}
        </div>
        <div class="insight-callout sensitive-amount">💡 ${insightMsg}</div>
      </div>
    `;
  }

  /** 建立可點擊跳轉的 12 個月年度寫作熱力圖 */
  function buildAnnualHeatmapHtml() {
    const year = periodMode === 'month' ? Number(selectedMonth.slice(0, 4)) : selectedYear;
    let totalWrittenDays = 0;

    const monthsHtml = Array.from({ length: 12 }, (_, idx) => {
      const m = idx + 1;
      const days = getDaysInMonth(year, m);
      const firstWeekday = new Date(year, idx, 1).getDay();

      const cells = [];
      for (let pad = 0; pad < firstWeekday; pad += 1) {
        cells.push('<span class="heatmap-day is-pad" aria-hidden="true"></span>');
      }

      for (let d = 1; d <= days; d += 1) {
        const dateStr = `${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const diary = store.getDiary(dateStr);
        const hasDiary = store.hasDiaryContent(diary);
        const totals = store.getDayTotals(dateStr);
        const hasTx = totals.count > 0;
        if (hasDiary) totalWrittenDays += 1;

        const photoCount = Array.isArray(diary?.photos) ? diary.photos.length : 0;
        let level = 0;
        if (hasDiary || hasTx) {
          const textLen = (diary?.content || '').trim().length;
          if (diary?.starred || (hasDiary && hasTx && (textLen >= 40 || photoCount > 0))) level = 4;
          else if ((hasDiary && hasTx) || textLen >= 80 || photoCount >= 2) level = 3;
          else if (hasDiary) level = 2;
          else level = 1;
        }

        const mood = diary?.mood ? getMoodMeta(diary.mood) : null;
        const tip = `${year}年${m}月${d}日${mood ? ` · ${mood.emoji}${mood.label}` : ''}${
          hasDiary ? ' · 有日記' : ''
        }${photoCount > 0 ? ` · ${photoCount} 張照片` : ''}${totals.expense > 0 ? ` · 支出 ${formatMoney(totals.expense)}` : ''}`;

        cells.push(`
          <button
            type="button"
            class="heatmap-day ${level > 0 ? `lv-${level}` : ''}"
            data-heatmap-date="${dateStr}"
            data-heatmap-tip="${escapeHtml(tip)}"
            title="${escapeHtml(tip)}"
            aria-label="${escapeHtml(tip)}"
          ></button>
        `);
      }

      return `
        <div class="heatmap-month-box">
          <div class="heatmap-month-name">${m}月</div>
          <div class="heatmap-days-grid">${cells.join('')}</div>
        </div>
      `;
    }).join('');

    return `
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">${year} 年年度書寫熱力圖</h2>
            <p class="card-subtitle">今年已寫下 ${totalWrittenDays} 天日記，點擊任一格可直達該日手帳</p>
          </div>
        </div>
        <div class="heatmap-scroll">
          <div class="heatmap-months">${monthsHtml}</div>
        </div>
        <div class="heatmap-footer">
          <span id="heatmap-readout" class="sensitive-amount">滑過格子預覽當日狀態，點擊直接跳轉</span>
          <span class="heatmap-legend">
            <span>少</span>
            <span class="heatmap-legend-swatch" style="background:var(--heatmap-empty);"></span>
            <span class="heatmap-legend-swatch" style="background:#E9CFB9;"></span>
            <span class="heatmap-legend-swatch" style="background:#DDA585;"></span>
            <span class="heatmap-legend-swatch" style="background:#C97A57;"></span>
            <span class="heatmap-legend-swatch" style="background:#9C5335;"></span>
            <span>多</span>
          </span>
        </div>
      </div>
    `;
  }

  function render(container) {
    const periodTxs = getPeriodTransactions();
    const diaryDates = getPeriodDiaryDates();
    const streak = store.getWritingStreak();

    let totalExpense = 0;
    let totalIncome = 0;
    for (const tx of periodTxs) {
      if (tx.type === 'income') totalIncome += tx.amount;
      else totalExpense += tx.amount;
    }
    const netBalance = Math.round((totalIncome - totalExpense) * 100) / 100;

    // 預算進度（月統計模式）
    const budget = store.state.settings.monthlyBudget || 0;
    const budgetPct = budget > 0 ? (totalExpense / budget) * 100 : 0;
    const budgetRemaining = Math.round((budget - totalExpense) * 100) / 100;
    const budgetClass = budgetPct >= 100 ? 'is-over' : budgetPct >= 80 ? 'is-warn' : '';

    // 分類彙總（供甜甜圈圖與點擊展開明細）
    const catMap = new Map();
    const typedTxs = periodTxs.filter((tx) => tx.type === donutType);
    const donutTotal = typedTxs.reduce((sum, tx) => sum + tx.amount, 0);

    for (const tx of typedTxs) {
      if (!catMap.has(tx.categoryId)) {
        catMap.set(tx.categoryId, {
          category: store.getCategoryById(tx.categoryId),
          total: 0,
          items: [],
        });
      }
      const g = catMap.get(tx.categoryId);
      g.total += tx.amount;
      g.items.push(tx);
    }

    const catGroups = Array.from(catMap.values())
      .map((g) => ({
        ...g,
        total: Math.round(g.total * 100) / 100,
        items: g.items.sort((a, b) => b.date.localeCompare(a.date)),
      }))
      .sort((a, b) => b.total - a.total);

    if (expandedCatId && !catGroups.some((g) => g.category.id === expandedCatId)) {
      expandedCatId = null;
    }

    const periodLabel = periodMode === 'month' ? formatMonthLabel(selectedMonth) : `${selectedYear}年`;

    container.innerHTML = `
      <section class="view-section" aria-label="帳務統計與年度洞察">
        <!-- 月／年統計切換與期間導覽 -->
        <div class="card">
          <div class="stats-header-bar">
            <div class="segmented" role="tablist" aria-label="統計週期切換">
              <button type="button" class="segmented-btn ${periodMode === 'month' ? 'is-active' : ''}" data-period-mode="month">月統計</button>
              <button type="button" class="segmented-btn ${periodMode === 'year' ? 'is-active' : ''}" data-period-mode="year">年統計</button>
            </div>
            <div class="period-nav">
              <button type="button" class="icon-btn" data-period-shift="-1" aria-label="上一期">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 18l-6-6 6-6"/></svg>
              </button>
              <span class="period-label">${periodLabel}</span>
              <button type="button" class="icon-btn" data-period-shift="1" aria-label="下一期">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 18l6-6-6-6"/></svg>
              </button>
            </div>
          </div>
        </div>

        <!-- 四大摘要 KPI -->
        <div class="kpi-grid">
          <div class="kpi-card">
            <span class="kpi-label">${periodMode === 'month' ? '本月' : '全年'}總支出</span>
            <span class="kpi-value amt-expense sensitive-amount">${formatMoney(totalExpense)}</span>
            <span class="kpi-sub">${periodTxs.filter((t) => t.type === 'expense').length} 筆支出</span>
          </div>
          <div class="kpi-card">
            <span class="kpi-label">${periodMode === 'month' ? '本月' : '全年'}總收入</span>
            <span class="kpi-value amt-income sensitive-amount">${formatMoney(totalIncome)}</span>
            <span class="kpi-sub">${periodTxs.filter((t) => t.type === 'income').length} 筆收入</span>
          </div>
          <div class="kpi-card">
            <span class="kpi-label">本期結餘</span>
            <span class="kpi-value ${netBalance >= 0 ? 'amt-income' : 'amt-expense'} sensitive-amount">
              ${formatMoney(netBalance, { showSign: true })}
            </span>
            <span class="kpi-sub">收入 − 支出</span>
          </div>
          <div class="kpi-card">
            <span class="kpi-label">寫日記天數</span>
            <span class="kpi-value" style="color:var(--accent);">${diaryDates.length} 天</span>
            <span class="kpi-sub">目前連續 ${streak} 天</span>
          </div>
        </div>

        <!-- 每月預算進度條（月統計模式） -->
        ${
          periodMode === 'month'
            ? `
            <div class="card">
              <div class="card-header" style="margin-bottom:4px;">
                <h2 class="card-title">每月預算進度</h2>
                <button type="button" class="btn btn-sm btn-ghost" id="stats-edit-budget-btn">調整預算</button>
              </div>
              ${
                budget > 0
                  ? `
                  <div class="budget-bar-track">
                    <div class="budget-bar-fill ${budgetClass}" style="width:${Math.min(budgetPct, 100).toFixed(1)}%;"></div>
                  </div>
                  <div class="budget-meta-row">
                    <span>已花費 <strong class="sensitive-amount">${formatMoney(totalExpense)}</strong> ／ 預算 <span class="sensitive-amount">${formatMoney(budget)}</span>（${Math.round(budgetPct)}%）</span>
                    <span class="${budgetRemaining < 0 ? 'amt-expense' : 'amt-income'} sensitive-amount" style="font-weight:700;">
                      ${budgetRemaining >= 0 ? `剩餘 ${formatMoney(budgetRemaining)}` : `超支 ${formatMoney(Math.abs(budgetRemaining))}`}
                    </span>
                  </div>
                `
                  : '<p style="margin:6px 0 0;font-size:0.86rem;color:var(--text-muted);">尚未設定每月預算上限，可至設定頁新增預算提醒。</p>'
              }
            </div>
          `
            : ''
        }

        <!-- 簡單記帳風格甜甜圈圖 + 點擊分類展開明細 -->
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">分類佔比與明細</h2>
              <p class="card-subtitle">點擊任一分類列即可直接展開當期所有明細</p>
            </div>
            <div class="segmented">
              <button type="button" class="segmented-btn ${donutType === 'expense' ? 'is-active' : ''}" data-donut-type="expense">支出</button>
              <button type="button" class="segmented-btn ${donutType === 'income' ? 'is-active' : ''}" data-donut-type="income">收入</button>
            </div>
          </div>

          <div class="donut-layout">
            ${buildDonutSvg(catGroups, donutTotal)}

            <div class="cat-rank-list">
              ${
                catGroups.length === 0
                  ? `
                  <div class="empty-state" style="padding:28px 12px;">
                    <strong>本期尚無${donutType === 'income' ? '收入' : '支出'}紀錄</strong>
                    <p>新增記帳後將自動繪製圓餅圖與分類排行</p>
                  </div>
                `
                  : catGroups
                      .map((g) => {
                        const pct = donutTotal > 0 ? (g.total / donutTotal) * 100 : 0;
                        const isExpanded = expandedCatId === g.category.id;
                        return `
                          <div class="cat-rank-group ${isExpanded ? 'is-expanded' : ''}">
                            <button
                              type="button"
                              class="cat-rank-row"
                              data-toggle-cat="${escapeHtml(g.category.id)}"
                              aria-expanded="${isExpanded}"
                            >
                              ${renderCategoryBubble(g.category, 'cat-bubble-sm')}
                              <div class="cat-rank-mid">
                                <div class="cat-rank-top">
                                  <span>
                                    <span class="cat-rank-name">${escapeHtml(g.category.name)}</span>
                                    <span class="cat-rank-count">${g.items.length} 筆</span>
                                  </span>
                                  <span class="cat-rank-pct">${pct.toFixed(1)}%</span>
                                </div>
                                <div class="cat-rank-bar">
                                  <div class="cat-rank-bar-fill" style="width:${Math.max(pct, 2).toFixed(1)}%;background:${g.category.fg};"></div>
                                </div>
                              </div>
                              <div class="cat-rank-right">
                                <span class="cat-rank-amt ${donutType === 'income' ? 'amt-income' : 'amt-expense'} sensitive-amount">
                                  ${formatMoney(g.total)}
                                </span>
                                <svg class="cat-rank-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>
                              </div>
                            </button>

                            ${
                              isExpanded
                                ? `
                                <div class="cat-rank-details">
                                  ${g.items
                                    .map((tx) => {
                                      const dInfo = formatDisplayDate(tx.date);
                                      return `
                                        <div class="cat-detail-item" data-detail-edit-tx="${escapeHtml(tx.id)}" role="button" tabindex="0">
                                          <div class="cat-detail-left">
                                            <span class="cat-detail-date">${dInfo.short}</span>
                                            <span class="cat-detail-note sensitive-text">${tx.note ? escapeHtml(tx.note) : escapeHtml(g.category.name)}</span>
                                          </div>
                                          <span class="${tx.type === 'income' ? 'amt-income' : 'amt-expense'} sensitive-amount" style="font-weight:700;">
                                            ${formatMoney(tx.amount, { type: tx.type })}
                                          </span>
                                        </div>
                                      `;
                                    })
                                    .join('')}
                                </div>
                              `
                                : ''
                            }
                          </div>
                        `;
                      })
                      .join('')
              }
            </div>
          </div>
        </div>

        <!-- 日／月趨勢長條圖 -->
        ${buildTrendChartHtml(periodTxs)}

        <!-- 心情 × 消費洞察 -->
        ${buildMoodInsightHtml()}

        <!-- 12 個月年度書寫熱力圖 -->
        ${buildAnnualHeatmapHtml()}
      </section>
    `;

    bindEvents(container);
  }

  function bindEvents(container) {
    container.querySelectorAll('[data-period-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.dataset.periodMode;
        if (periodMode !== nextMode) {
          periodMode = nextMode;
          if (periodMode === 'year') {
            selectedYear = Number(selectedMonth.slice(0, 4));
          }
          expandedCatId = null;
          render(container);
        }
      });
    });

    container.querySelectorAll('[data-period-shift]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const delta = Number(btn.dataset.periodShift);
        if (periodMode === 'month') {
          selectedMonth = shiftMonth(selectedMonth, delta);
          selectedYear = Number(selectedMonth.slice(0, 4));
        } else {
          selectedYear += delta;
          selectedMonth = `${selectedYear}-${selectedMonth.slice(5, 7)}`;
        }
        expandedCatId = null;
        render(container);
      });
    });

    const editBudgetBtn = container.querySelector('#stats-edit-budget-btn');
    if (editBudgetBtn) {
      editBudgetBtn.addEventListener('click', () => onNavigate('settings'));
    }

    container.querySelectorAll('[data-donut-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        donutType = btn.dataset.donutType;
        expandedCatId = null;
        render(container);
      });
    });

    // 點擊分類列或甜甜圈區塊展開／收合明細
    container.querySelectorAll('[data-toggle-cat]').forEach((el) => {
      el.addEventListener('click', () => {
        const catId = el.dataset.toggleCat;
        expandedCatId = expandedCatId === catId ? null : catId;
        render(container);
      });
    });

    // 點擊展開後的明細項目直接開啟編輯視窗
    container.querySelectorAll('[data-detail-edit-tx]').forEach((el) => {
      el.addEventListener('click', () => onOpenCalc({ editTxId: el.dataset.detailEditTx }));
    });

    // 趨勢長條圖互動提示
    const trendReadout = container.querySelector('#stats-trend-readout');
    let lastTappedDate = null;
    container.querySelectorAll('.trend-bar-col').forEach((col) => {
      const showInfo = () => {
        if (trendReadout) trendReadout.textContent = col.dataset.trendInfo;
      };
      col.addEventListener('mouseenter', showInfo);
      col.addEventListener('focus', showInfo);
      col.addEventListener('click', () => {
        showInfo();
        const dt = col.dataset.trendDate;
        if (dt && lastTappedDate === dt) {
          onJumpToDate(dt);
        }
        lastTappedDate = dt || null;
      });
    });

    // 年度熱力圖提示與點擊直達該日
    const heatmapReadout = container.querySelector('#heatmap-readout');
    container.querySelectorAll('[data-heatmap-date]').forEach((btn) => {
      btn.addEventListener('mouseenter', () => {
        if (heatmapReadout) heatmapReadout.textContent = `${btn.dataset.heatmapTip}（點擊前往）`;
      });
      btn.addEventListener('click', () => onJumpToDate(btn.dataset.heatmapDate));
    });
  }

  return { render };
}
