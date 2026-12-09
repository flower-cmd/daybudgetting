/**
 * 日日手帳 — 簡單記帳風格圓形粉彩馬卡龍分類、心情與 SVG 圖示庫
 */

/** 統一線條風格 SVG 路徑庫（viewBox="0 0 24 24"） */
export const ICON_PATHS = {
  // 支出圖示 (16)
  utensils:
    '<path d="M5 3v7a3 3 0 0 0 3 3v8"/><path d="M8 3v7"/><path d="M11 3v7"/><path d="M17 3v18"/><path d="M17 3c2.2 0 3 2.2 3 5s-.8 4.5-3 4.5"/>',
  cup:
    '<path d="M6 8h11l-1.2 11a2 2 0 0 1-2 1.8H9.2a2 2 0 0 1-2-1.8L6 8Z"/><path d="M5 8h13"/><path d="M14 3l-1.5 5"/><circle cx="10" cy="15.5" r=".8" fill="currentColor"/><circle cx="13.2" cy="14.5" r=".8" fill="currentColor"/>',
  bus:
    '<rect x="5" y="4" width="14" height="14" rx="3"/><path d="M5 11h14"/><path d="M8 18v2"/><path d="M16 18v2"/><circle cx="8.5" cy="14.5" r=".9" fill="currentColor"/><circle cx="15.5" cy="14.5" r=".9" fill="currentColor"/>',
  bag:
    '<path d="M6 8h12l-1 12a2 2 0 0 1-2 1.8H9a2 2 0 0 1-2-1.8L6 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  basket:
    '<path d="M4 10h16l-1.6 8.5a2 2 0 0 1-2 1.5H7.6a2 2 0 0 1-2-1.5L4 10Z"/><path d="M9 10l2-5"/><path d="M15 10l-2-5"/><path d="M9.5 14v3"/><path d="M14.5 14v3"/>',
  ticket:
    '<path d="M4 9a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v1.5a1.5 1.5 0 0 0 0 3V15a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1.5a1.5 1.5 0 0 0 0-3V9Z"/><path d="M14 7v10" stroke-dasharray="2 2"/>',
  home:
    '<path d="M4 11l8-6.5L20 11"/><path d="M6 10v9a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-9"/><path d="M10 20v-5h4v5"/>',
  bolt:
    '<path d="M13 3L5.5 13h5.5L10 21l8.5-10.5H13L13 3Z"/>',
  medical:
    '<rect x="4" y="5" width="16" height="14" rx="3"/><path d="M12 9v6"/><path d="M9 12h6"/>',
  book:
    '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5v-16Z"/><path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H20"/>',
  users:
    '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19c.6-3 2.8-4.5 5.5-4.5s4.9 1.5 5.5 4.5"/><circle cx="16.5" cy="9.5" r="2.2"/><path d="M16.5 14.5c2 0 3.6 1.1 4 3.5"/>',
  paw:
    '<circle cx="7.5" cy="9.5" r="1.5"/><circle cx="12" cy="7.5" r="1.5"/><circle cx="16.5" cy="9.5" r="1.5"/><path d="M8 15.5c0-2 1.8-3.5 4-3.5s4 1.5 4 3.5c0 1.7-1.4 2.8-4 2.8s-4-1.1-4-2.8Z"/>',
  plane:
    '<path d="M19.5 4.5L4 11l5.5 2.5L12 19l2-5.5 5.5-9Z"/><path d="M9.5 13.5l5-5"/>',
  sparkle:
    '<path d="M12 3l2 5.5L19.5 10.5 14 12.5 12 18l-2-5.5L4.5 10.5 10 8.5 12 3Z"/><path d="M18.5 16l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2Z"/>',
  repeat:
    '<path d="M17 4l3 3-3 3"/><path d="M4 11V9a2 2 0 0 1 2-2h14"/><path d="M7 20l-3-3 3-3"/><path d="M20 13v2a2 2 0 0 1-2 2H4"/>',
  tag:
    '<path d="M4 11.5V5a1 1 0 0 1 1-1h6.5l8 8a1.4 1.4 0 0 1 0 2l-5.5 5.5a1.4 1.4 0 0 1-2 0l-8-8Z"/><circle cx="8.5" cy="8.5" r="1" fill="currentColor"/>',

  // 收入圖示 (6)
  briefcase:
    '<rect x="3.5" y="7" width="17" height="12" rx="2.5"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7"/><path d="M3.5 12.5h17"/>',
  trophy:
    '<path d="M7 5h10v4a5 5 0 0 1-10 0V5Z"/><path d="M7 6H4.5a2 2 0 0 0 2 3.5"/><path d="M17 6h2.5a2 2 0 0 1-2 3.5"/><path d="M12 14v5"/><path d="M8.5 19h7"/>',
  trending:
    '<path d="M4 16.5l5.5-5.5 3.5 3.5L20 7.5"/><path d="M15 7.5h5v5"/>',
  laptop:
    '<rect x="5" y="5" width="14" height="10" rx="2"/><path d="M3 18h18"/>',
  gift:
    '<rect x="4" y="9" width="16" height="11" rx="2"/><path d="M3 9h18"/><path d="M12 9v11"/><path d="M12 9c-1.8 0-3.5-1.2-3.5-2.8A1.7 1.7 0 0 1 10.2 4.5c1.2 0 1.8 1.5 1.8 4.5Z"/><path d="M12 9c1.8 0 3.5-1.2 3.5-2.8a1.7 1.7 0 0 0-1.7-1.7c-1.2 0-1.8 1.5-1.8 4.5Z"/>',
  coin:
    '<circle cx="12" cy="12" r="8"/><path d="M12 8v8"/><path d="M14.5 9.8c0-1-1.1-1.6-2.5-1.6s-2.5.6-2.5 1.6 1 1.5 2.5 1.8 2.5.9 2.5 1.9-1.1 1.7-2.5 1.7-2.5-.7-2.5-1.7"/>',

  // 自訂分類額外可選圖示 (6)
  coffee:
    '<path d="M5 9h11v5a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5V9Z"/><path d="M16 10h2a2.5 2.5 0 0 1 0 5h-2"/><path d="M8 5.5c0-1 .8-1.5.8-2"/><path d="M12 5.5c0-1 .8-1.5.8-2"/>',
  music:
    '<path d="M9 18V7l10-2v11"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
  heart:
    '<path d="M12 20s-7-4.5-7-9.8A4.2 4.2 0 0 1 9.2 6c1.4 0 2.3.7 2.8 1.6.5-.9 1.4-1.6 2.8-1.6A4.2 4.2 0 0 1 19 10.2C19 15.5 12 20 12 20Z"/>',
  dumbbell:
    '<path d="M6.5 8v8"/><path d="M17.5 8v8"/><path d="M4 10v4"/><path d="M20 10v4"/><path d="M6.5 12h11"/>',
  camera:
    '<path d="M4 8.5A2 2 0 0 1 6 6.5h2.2l1.3-2h5l1.3 2H18a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8.5Z"/><circle cx="12" cy="12.8" r="3.2"/>',
  leaf:
    '<path d="M5 19c2-6 7-11 14-13-1 7-6 12-13 13Z"/><path d="M5 19l7-7"/>',
};

/** 內建 16 種支出 + 6 種收入（圓形粉彩馬卡龍配色） */
export const DEFAULT_CATEGORIES = [
  // 16 Expense Categories
  { id: 'food', name: '飲食', type: 'expense', icon: 'utensils', bg: '#FDE4CF', fg: '#B86B35' },
  { id: 'drink', name: '飲料', type: 'expense', icon: 'cup', bg: '#FBEBD2', fg: '#A87431' },
  { id: 'transport', name: '交通', type: 'expense', icon: 'bus', bg: '#D8EAF8', fg: '#497AA3' },
  { id: 'shopping', name: '購物', type: 'expense', icon: 'bag', bg: '#FADCE6', fg: '#B3587A' },
  { id: 'daily', name: '日用品', type: 'expense', icon: 'basket', bg: '#E2F0E1', fg: '#538252' },
  { id: 'entertainment', name: '娛樂', type: 'expense', icon: 'ticket', bg: '#EAE0FA', fg: '#7256A6' },
  { id: 'housing', name: '居住', type: 'expense', icon: 'home', bg: '#EFE3D5', fg: '#8B6748' },
  { id: 'utilities', name: '水電通訊', type: 'expense', icon: 'bolt', bg: '#DCEFF4', fg: '#447F8D' },
  { id: 'medical', name: '醫療', type: 'expense', icon: 'medical', bg: '#FCE0DF', fg: '#B85654' },
  { id: 'education', name: '學習', type: 'expense', icon: 'book', bg: '#E1E8FA', fg: '#5268A6' },
  { id: 'social', name: '社交聚餐', type: 'expense', icon: 'users', bg: '#FDE6D8', fg: '#B86947' },
  { id: 'pet', name: '寵物', type: 'expense', icon: 'paw', bg: '#F6E6D0', fg: '#9D7141' },
  { id: 'travel', name: '旅遊', type: 'expense', icon: 'plane', bg: '#D8F0EA', fg: '#458576' },
  { id: 'beauty', name: '美妝服飾', type: 'expense', icon: 'sparkle', bg: '#F9E0EE', fg: '#A85987' },
  { id: 'subscription', name: '訂閱服務', type: 'expense', icon: 'repeat', bg: '#E6E4F7', fg: '#625FA3' },
  { id: 'other_expense', name: '其他支出', type: 'expense', icon: 'tag', bg: '#ECE6DF', fg: '#776D64' },

  // 6 Income Categories
  { id: 'salary', name: '薪資', type: 'income', icon: 'briefcase', bg: '#DCF0E3', fg: '#46825D' },
  { id: 'bonus', name: '獎金', type: 'income', icon: 'trophy', bg: '#FCF0D2', fg: '#A77F2C' },
  { id: 'investment', name: '投資理財', type: 'income', icon: 'trending', bg: '#D8ECF2', fg: '#457D8E' },
  { id: 'parttime', name: '兼職副業', type: 'income', icon: 'laptop', bg: '#E8E3F8', fg: '#6F5DA6' },
  { id: 'gift', name: '禮金紅包', type: 'income', icon: 'gift', bg: '#FADEE2', fg: '#B35867' },
  { id: 'other_income', name: '其他收入', type: 'income', icon: 'coin', bg: '#E6EFE6', fg: '#5B7F5A' },
];

/** 設定頁自訂分類可選粉彩馬卡龍色票 */
export const CUSTOM_COLOR_PRESETS = [
  { name: '蜜桃粉', bg: '#FADEE2', fg: '#B35867' },
  { name: '奶油杏', bg: '#FDE4CF', fg: '#B86B35' },
  { name: '檸檬黃', bg: '#FCF0D2', fg: '#A77F2C' },
  { name: '開心果綠', bg: '#E2F0E1', fg: '#538252' },
  { name: '薄荷青', bg: '#D8F0EA', fg: '#458576' },
  { name: '晴空藍', bg: '#D8EAF8', fg: '#497AA3' },
  { name: '薰衣草紫', bg: '#EAE0FA', fg: '#7256A6' },
  { name: '奶茶棕', bg: '#EFE3D5', fg: '#8B6748' },
];

/** 自訂分類可選圖示鍵清單 */
export const CUSTOM_ICON_KEYS = [
  'coffee', 'music', 'heart', 'dumbbell', 'camera', 'leaf',
  'utensils', 'cup', 'bag', 'book', 'plane', 'paw',
  'gift', 'sparkle', 'home', 'coin', 'tag', 'ticket',
];

/** 6 種日記心情定義（對應心情 × 消費洞察） */
export const MOODS = [
  { id: 'happy', label: '開心', emoji: '😊', bg: '#FDECC8', fg: '#A87424', bar: '#E8B458' },
  { id: 'fulfilled', label: '充實', emoji: '✨', bg: '#FCE2D4', fg: '#B56341', bar: '#DA8A67' },
  { id: 'calm', label: '平靜', emoji: '😌', bg: '#DFEFE6', fg: '#4B8265', bar: '#77A88E' },
  { id: 'tired', label: '疲累', emoji: '😮‍💨', bg: '#E9E3F5', fg: '#6F5B9E', bar: '#9C8CC4' },
  { id: 'anxious', label: '焦慮', emoji: '😟', bg: '#F9DFDD', fg: '#B25852', bar: '#D4827C' },
  { id: 'sad', label: '難過', emoji: '😢', bg: '#DCEBF7', fg: '#4F7FA8', bar: '#7AA6CC' },
];

export function getMoodMeta(moodId) {
  return MOODS.find((m) => m.id === moodId) || null;
}

/** 渲染分類圓形粉彩 SVG 圖示球 */
export function renderCategoryBubble(cat, sizeClass = '') {
  const safeCat = cat || { bg: '#ECE6DF', fg: '#776D64', icon: 'tag', name: '其他' };
  const path = ICON_PATHS[safeCat.icon] || ICON_PATHS.tag;
  return `
    <span class="cat-bubble ${sizeClass}" style="background:${safeCat.bg};color:${safeCat.fg};" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">
        ${path}
      </svg>
    </span>
  `;
}

/** 渲染單純 SVG 圖示（用於設定頁圖示挑選） */
export function renderIconSvg(iconKey, size = 20) {
  const path = ICON_PATHS[iconKey] || ICON_PATHS.tag;
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      ${path}
    </svg>
  `;
}
