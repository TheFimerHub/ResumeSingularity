/** Временная диагностика релиза 1.0.9. Включается только ключом в localStorage. */
const DEBUG_KEY = 'SINGULARITY_DEBUG_109';
const PREFIX = '[SINGULARITY DEBUG 1.0.9]';

export const DEBUG_109_KEY = DEBUG_KEY;
export const DEBUG_109_PREFIX = PREFIX;

/** Значения этих полей можно показывать только как тип/наличие, никогда не как значение. */
const HIDDEN_VALUE_FIELDS = new Set([
    'email',
    'phone',
    'phoneNumber',
    'password',
    'currentPassword',
    'newPassword',
    'passwordConfirm',
    'code',
    'confirmationCode',
    'token',
    'accessToken',
    'refreshToken',
    'cookie',
    'authorization',
    'setCookie',
    'message',
    'error',
    'body',
    'payload',
    'username',
    'firstName',
    'lastName',
    'fullName',
]);

/** Технические ID, разрешённые для вывода в диагностике. */
const ID_FIELDS = new Set([
    'id',
    'userId',
    'cardId',
    'recruiterId',
    'studentId',
    'requestId',
    'responseId',
    'ownerId',
    'createdById',
    'employerId',
    'companyId',
    'specialityId',
    'cityId',
]);

/** Безопасные текстовые/логические значения. */
const SAFE_TEXT_FIELDS = new Set([
    'scenario',
    'stage',
    'endpoint',
    'method',
    'errorType',
    'note',
    'decision',
    'outcome',
    'destinationKind',
    'state',
    'result',
    'role',
    'status',
    'requestStatus',
    'responseStatus',
    'accountStatus',
]);

const SAFE_FLAG_FIELDS = new Set([
    'ok',
    'success',
    'loading',
    'loaded',
    'ready',
    'cardReady',
    'cardIdKnown',
    'canManage',
    'ownResponseFound',
    'ownResponseBefore',
    'emailVerified',
    'emailVerifiedProvided',
    'emailVerifiedBefore',
    'emailVerifiedAfter',
    'emailProvided',
    'phoneProvided',
    'usernameProvided',
    'emailChanged',
    'phoneChanged',
    'requestedEmail',
    'requestedPhone',
    'codeProvided',
    'passwordsMatch',
    'passwordProvided',
    'responseEmpty',
    'open',
    'archived',
    'hasPlaces',
    'hasEmail',
    'hasPhone',
    'hasCode',
    'hasResponse',
    'responsesLoaded',
    'needsEmailConfirm',
]);

const SAFE_NUMBER_FIELDS = new Set([
    'httpStatus',
    'durationMs',
    'studentCount',
    'needed',
    'accepted',
    'totalElements',
    'totalPages',
    'page',
    'size',
    'count',
    'length',
    'responsesCount',
]);

const shortText = (value, max = 96) => {
    const text = String(value ?? '');
    return text.length > max ? `${text.slice(0, max)}…` : text;
};

const safeId = (value) => {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value !== 'string') return null;
    const text = value.trim();
    if (!text || text.length > 64 || !/^[A-Za-z0-9._:-]+$/.test(text)) return null;
    return text;
};

const safePrimitive = (key, value) => {
    if (value == null) return null;
    if (ID_FIELDS.has(key)) return safeId(value);
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') {
        return Number.isFinite(value) && SAFE_NUMBER_FIELDS.has(key) ? value : null;
    }
    if (typeof value !== 'string') return null;
    if (SAFE_TEXT_FIELDS.has(key)) return shortText(value, 64);
    if (SAFE_FLAG_FIELDS.has(key) && /^[A-Za-z0-9_.-]{1,40}$/.test(value)) return shortText(value, 40);
    return null;
};

/** Только структура DTO: имена полей и типы, без значений. */
const typeOnly = (value, depth = 2) => {
    if (Array.isArray(value)) {
        return {
            type: 'array',
            length: value.length,
            item: value.length ? typeOnly(value[0], depth - 1) : null,
        };
    }
    if (value === null) return { type: 'null' };
    if (typeof value !== 'object') return { type: typeof value };
    if (depth <= 0) return { type: 'object' };
    const shape = {};
    Object.keys(value)
        .filter((key) => !HIDDEN_VALUE_FIELDS.has(key))
        .slice(0, 40)
        .forEach((key) => {
            shape[key] = typeOnly(value[key], depth - 1);
        });
    return shape;
};

export const shapeOf = (value) => typeOnly(value);

const SAFE_PRESENCE_ALIASES = {
    email: 'emailProvided',
    phone: 'phoneProvided',
    phoneNumber: 'phoneProvided',
    username: 'usernameProvided',
    password: 'passwordProvided',
    currentPassword: 'passwordProvided',
    newPassword: 'passwordProvided',
    code: 'codeProvided',
};

export const presenceOf = (value, fields = []) => {
    const result = {};
    fields.forEach((field) => {
        const safeKey = SAFE_PRESENCE_ALIASES[field] || field;
        result[safeKey] = Boolean(
            value && typeof value === 'object'
            && Object.prototype.hasOwnProperty.call(value, field)
            && value[field] != null
            && value[field] !== '',
        );
    });
    return result;
};

export const idsOf = (value, fields = []) => {
    const result = {};
    fields.forEach((field) => {
        const safe = safePrimitive(field, value?.[field]);
        if (safe != null) result[field] = safe;
    });
    return result;
};

export const flagsOf = (value, fields = []) => {
    const result = {};
    fields.forEach((field) => {
        const safe = safePrimitive(field, value?.[field]);
        if (safe != null) result[field] = safe;
    });
    return result;
};

/** Только статус/тип ошибки. Текст ошибки может содержать PII — не логируем его. */
export const errorTypeOf = (error) => {
    if (!error) return null;
    if (error.status != null) return `HTTP_${error.status}`;
    return shortText(error.name || 'Error', 40);
};

export const debug109Enabled = () => {
    try {
        return localStorage.getItem(DEBUG_KEY) === '1';
    } catch {
        return false;
    }
};

export const debugStart = () => (
    typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now()
);

export const debugElapsed = (startedAt) => {
    if (startedAt == null) return null;
    const now = typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now();
    return Math.round(now - startedAt);
};

const sanitizeBag = (bag) => {
    if (!bag || typeof bag !== 'object' || Array.isArray(bag)) return undefined;
    const result = {};
    Object.keys(bag)
        .filter((key) => !HIDDEN_VALUE_FIELDS.has(key))
        .slice(0, 40)
        .forEach((key) => {
            const safe = safePrimitive(key, bag[key]);
            if (safe != null) result[key] = safe;
        });
    return Object.keys(result).length ? result : undefined;
};

/**
 * Логирование только при включённом флаге. Функция-аргумент не вызывается,
 * пока диагностика выключена — лишних вычислений и запросов нет.
 */
export const logDebug109 = (builder) => {
    if (!debug109Enabled()) return;
    try {
        const raw = typeof builder === 'function' ? builder() : builder;
        if (!raw || typeof raw !== 'object') return;
        const meta = {
            scenario: shortText(raw.scenario || 'scenario', 64),
            stage: raw.stage ? shortText(raw.stage, 64) : undefined,
            endpoint: raw.endpoint ? shortText(raw.endpoint, 120) : undefined,
            method: raw.method ? shortText(raw.method, 10) : undefined,
            httpStatus: Number.isFinite(raw.httpStatus) ? raw.httpStatus : undefined,
            ok: typeof raw.ok === 'boolean' ? raw.ok : undefined,
            errorType: raw.errorType ? shortText(raw.errorType, 40) : undefined,
            durationMs: Number.isFinite(raw.durationMs) ? Math.round(raw.durationMs) : undefined,
            present: sanitizeBag(raw.present),
            shape: raw.shape && typeof raw.shape === 'object' ? raw.shape : undefined,
            ids: sanitizeBag(raw.ids),
            flags: sanitizeBag(raw.flags),
            state: sanitizeBag(raw.state),
            result: sanitizeBag(raw.result),
            note: raw.note ? shortText(raw.note, 96) : undefined,
        };
        console.log(PREFIX, JSON.stringify(meta));
    } catch {
        /* Диагностика никогда не должна ломать приложение. */
    }
};
