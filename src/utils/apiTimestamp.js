const ISO_WITHOUT_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/;
const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

// События API пока могут приходить в UTC без суффикса Z.
// Даты, у которых сервер явно передал смещение, сохраняют это смещение.
export function parseApiTimestamp(value) {
    if (!value) return null;
    const text = String(value).trim();
    const date = new Date(ISO_WITHOUT_ZONE.test(text) ? `${text}Z` : text);
    return Number.isNaN(date.getTime()) ? null : date;
}

export function formatResponseDate(value) {
    const date = parseApiTimestamp(value);
    if (!date) return null;
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}, ${hours}:${minutes}`;
}
