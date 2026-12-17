function normalizeSearchText(value) {
    return value.normalize('NFKC').toLocaleLowerCase('ru').replaceAll('ё', 'е');
}

export function catalogSearchTerms(query) {
    return normalizeSearchText(query).trim().split(/\s+/).filter(Boolean);
}

export function matchesCatalogSearch(terms, fields) {
    if (!terms.length) return true;
    const text = normalizeSearchText(fields.filter(value => typeof value === 'string').join(' '));
    return terms.every(term => text.includes(term));
}
