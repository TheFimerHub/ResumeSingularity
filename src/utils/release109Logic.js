/**
 * Чистые правила стабилизации 1.0.9. Вынесены из компонентов, чтобы их можно
 * было проверять автотестами без React и без новых зависимостей.
 */

/**
 * Единственное поле заявки, для которого в коде есть доказательство, что оно
 * совпадает с id карточки работодателя: `GET /recruiter/me.id`.
 * `userId`/`createdById` из /auth/me и произвольные owner-поля сюда не попадают:
 * их семантика не подтверждена.
 */
export const OWNER_FIELDS = Object.freeze(['recruiterId']);

export function belongsToCard(row, cardId) {
    if (cardId == null || cardId === '') return false;
    const known = OWNER_FIELDS
        .map((field) => row?.[field])
        .filter((value) => value !== undefined && value !== null && value !== '');
    if (!known.length) return false;
    return known.some((value) => String(value) === String(cardId));
}

/**
 * Неизвестное состояние загрузки карточки/откликов не должно превращаться
 * в «отклика нет», иначе студент увидит кнопку повторной отправки.
 */
export function resolveOwnResponse({ responses, responsesLoaded, cardReady, cardId } = {}) {
    if (!responsesLoaded || !cardReady || cardId == null || cardId === '') {
        return { state: 'unknown', response: null };
    }
    const rows = Array.isArray(responses) ? responses : [];
    const response = rows.find(
        (row) => row?.studentId != null && String(row.studentId) === String(cardId),
    ) || null;
    return { state: response ? 'found' : 'none', response };
}

const MERGEABLE_AUTH_FIELDS = Object.freeze([
    'id',
    'username',
    'accountStatus',
    'email',
    'phoneNumber',
]);

/**
 * Успешный пустой PATCH /auth/me сохраняет прежние значения и не делает
 * absent-поле подтверждением отрицания (особенно emailVerified).
 */
export function mergeAuthPatch(current, patch) {
    const base = current && typeof current === 'object' && !Array.isArray(current) ? current : {};
    const result = { ...base };
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return result;

    MERGEABLE_AUTH_FIELDS.forEach((field) => {
        const value = patch[field];
        if (value === undefined || value === null || value === '') return;
        result[field] = value;
    });

    if (typeof patch.emailVerified === 'boolean') {
        result.emailVerified = patch.emailVerified;
    } else if (typeof base.emailVerified === 'boolean') {
        result.emailVerified = base.emailVerified;
    }
    return result;
}

export function isPatchResponseEmpty(patch) {
    return !patch || typeof patch !== 'object' || Array.isArray(patch) || Object.keys(patch).length === 0;
}

/**
 * Защищённый маршрут не должен редиректить, пока серверная проверка /auth/me
 * не завершилась. localStorage не является единственным источником истины.
 */
export function shouldRedirectUnverified({ authenticated, checkComplete, unverified } = {}) {
    if (!authenticated) return true;
    if (!checkComplete) return false;
    return unverified === true;
}

export function isAuthCheckPending({ authenticated, checkComplete } = {}) {
    return Boolean(authenticated) && !checkComplete;
}
