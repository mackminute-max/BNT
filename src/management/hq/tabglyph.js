// Item 34 (Mack 2026-12-05): ledger tabs are pill buttons with a symbol in a circle. Placeholder symbols are reused
// from a small set (keyword first, then by position) until Mack's icon art arrives.
const SET = ['★', '◆', '▲', '●', '■', '✚', '✦', '⚑', '♠', '♥'];
const WORDS = [[/overview|summary|home/i, '★'], [/goal|ambition|quest/i, '⚑'], [/mastery|talent/i, '✦'], [/renown|faction|nation|fame/i, '◆'], [/treasury|gold|market|buy|sell|wager|bet/i, '●'], [/facilit|build|workshop/i, '■'], [/track|race|series|competition/i, '▲'], [/news|notice/i, '✚']];
export const tabGlyph = (name, i = 0) => (WORDS.find(([re]) => re.test(name)) ?? [0, SET[i % SET.length]])[1];
export const tabInner = (name, i) => `<span class="hq-tab-ico" aria-hidden="true">${tabGlyph(name, i)}</span><span class="hq-tab-name">${name}</span>`;
