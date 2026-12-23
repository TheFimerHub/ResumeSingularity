import { API_BASE_URL } from '../config/api.js';
import {
    debug109Enabled,
    debugElapsed,
    debugStart,
    errorTypeOf,
    flagsOf,
    idsOf,
    logDebug109,
    presenceOf,
    shapeOf,
} from '../utils/debug109.js';
import { isPatchResponseEmpty, mergeAuthPatch } from '../utils/release109Logic.js';

import { createSessionStore } from './sessionStore.js';

export const SESSION_SYNC_KEY = 'resume:session-sync';
/** Пока студент не подтвердил почту, /registration не должен сбрасывать его из‑за cookie. */
export const EMAIL_CONFIRMATION_PENDING_KEY = 'resume:email-confirmation-pending';
export const EMAIL_CONFIRMATION_EMAIL_KEY = 'resume:email-confirmation-email';
export const REGISTRATION_USERNAME_KEY = 'resume:registration-username';
export const REGISTRATION_TEMP_PASSWORD_KEY = 'resume:registration-temp-password';
/** Роль незавершённой регистрации: student | recruiter — спрашивать «продолжить?» только при повторном выборе той же. */
export const REGISTRATION_PENDING_ROLE_KEY = 'resume:registration-pending-role';
const AUTH_ROLE_KEY = 'resumeAuthRole';
const LEGACY_SESSION_KEYS = [
    'isAuthenticated', 'isAuthenticated_time', 'resumeAuthUsername', AUTH_ROLE_KEY,
    'resumeAuthUserId', 'resumeAuthAccountStatus', 'resumeAuthEmailVerified',
];

const DEBUG_ID_FIELDS = [
    'id', 'userId', 'cardId', 'recruiterId', 'studentId', 'requestId', 'responseId',
];
const DEBUG_AUTH_PRESENT_FIELDS = [
    'id', 'email', 'phoneNumber', 'emailVerified', 'role', 'roles', 'authorities', 'accountStatus',
];
const DEBUG_AUTH_FLAG_FIELDS = ['role', 'accountStatus', 'emailVerified'];

const normalizeRole = (raw) => {
    const value = String(raw || '').trim().toUpperCase().replace(/^ROLE_/, '');
    return value || null;
};

const isAdminRole = (role) => normalizeRole(role) === 'ADMIN';

const extractRoleFromMe = (me) => {
    if (!me || typeof me !== 'object') return null;
    if (me.role != null) return normalizeRole(me.role);
    if (Array.isArray(me.roles) && me.roles.length) {
        const roles = me.roles.map((r) => normalizeRole(typeof r === 'string' ? r : r?.name || r?.role));
        if (roles.some(isAdminRole)) return 'ADMIN';
        return roles.find(Boolean) || null;
    }
    if (Array.isArray(me.authorities) && me.authorities.length) {
        const list = me.authorities.map((a) =>
            normalizeRole(typeof a === 'string' ? a : a?.authority || a?.role),
        );
        if (list.some(isAdminRole)) return 'ADMIN';
        return list.find(Boolean) || null;
    }
    return null;
};

const clearSessionCache = () => {
    try {
        LEGACY_SESSION_KEYS.forEach((key) => localStorage.removeItem(key));
    } catch {
        // Session verification also works with storage disabled.
    }
};

const publishSessionChange = (kind) => {
    try {
        localStorage.setItem(SESSION_SYNC_KEY, JSON.stringify({ kind, nonce: Math.random() }));
    } catch {
        // Cross-tab notifications are optional when storage is disabled.
    }
};

const sessionSignal = (signal) => AbortSignal.any([signal, AbortSignal.timeout(10000)]);

const normalizeAuthMe = (me) => {
    const role = extractRoleFromMe(me);
    return role ? { ...me, role } : null;
};

const requestAuthMe = async (stage = 'authMe.load', signal) => {
    const startedAt = debug109Enabled() ? debugStart() : null;
    let httpStatus = null;
    let ok = false;
    let errorType = null;
    let data = {};

    try {
        const response = await fetch(`${API_BASE_URL}auth/me`, {
            method: 'GET',
            credentials: 'include',
            signal: sessionSignal(signal),
        });
        httpStatus = response.status;
        if (!response.ok) {
            const err = new Error(`auth/me failed: ${response.status}`);
            err.status = response.status;
            throw err;
        }
        const contentType = response.headers.get('content-type');
        if (contentType?.includes('application/json')) {
            try {
                data = await response.json();
            } catch {
                data = {};
            }
        }
        ok = true;
        return data;
    } catch (error) {
        errorType = errorTypeOf(error);
        if (error?.status != null) httpStatus = error.status;
        throw error;
    } finally {
        if (startedAt != null) {
            logDebug109(() => ({
                scenario: 'authMe.load',
                stage,
                endpoint: 'auth/me',
                method: 'GET',
                httpStatus,
                ok,
                errorType,
                durationMs: debugElapsed(startedAt),
                shape: shapeOf(data),
                present: presenceOf(data, DEBUG_AUTH_PRESENT_FIELDS),
                ids: idsOf(data, DEBUG_ID_FIELDS),
                flags: flagsOf(data, DEBUG_AUTH_FLAG_FIELDS),
            }));
        }
    }
};

export const sessionStore = createSessionStore({
    requestMe: requestAuthMe,
    refresh: refreshCookies,
    normalize: normalizeAuthMe,
    onChange({ status, me }) {
        if (status === 'authenticated') {
            try {
                localStorage.setItem(AUTH_ROLE_KEY, me.role);
            } catch {
                // The cached role only hints which refresh endpoint to try first.
            }
        }
        if (status === 'anonymous') clearSessionCache();
    },
});

const sessionError = (status) => {
    const error = new Error(status === 'anonymous' ? 'Требуется вход' : 'Не удалось проверить сессию');
    if (status === 'anonymous') {
        error.status = 401;
        error.requiresAuth = true;
    }
    return error;
};

/** Read the verified session, or explicitly reload account metadata after a mutation. */
export const fetchAuthMe = async ({ stage, reload = false } = {}) => {
    let current = sessionStore.getSnapshot();
    if (reload || current.status === 'checking') current = await sessionStore.check(stage);
    if (current.status !== 'authenticated') throw sessionError(current.status);
    return current.me;
};

const checkNewSession = async (stage, revision) => {
    if (revision !== sessionStore.getRevision()) return;
    const current = await sessionStore.check(stage);
    if (revision === sessionStore.getRevision()) publishSessionChange('login');
    return current;
};

/** Черновик регистрации в sessionStorage (почта/логин/ожидание кода). */
export const clearRegistrationDraft = () => {
    sessionStorage.removeItem(EMAIL_CONFIRMATION_PENDING_KEY);
    sessionStorage.removeItem(EMAIL_CONFIRMATION_EMAIL_KEY);
    sessionStorage.removeItem(REGISTRATION_USERNAME_KEY);
    sessionStorage.removeItem(REGISTRATION_TEMP_PASSWORD_KEY);
    sessionStorage.removeItem(REGISTRATION_PENDING_ROLE_KEY);
};

export const isEmailConfirmationPending = () =>
    sessionStorage.getItem(EMAIL_CONFIRMATION_PENDING_KEY) === '1';

/** Есть незавершённая регистрация именно для этой роли. */
export const isRegistrationPendingForRole = (role) => {
    if (!isEmailConfirmationPending() || !role) return false;
    const pendingRole = sessionStorage.getItem(REGISTRATION_PENDING_ROLE_KEY);
    // Старые сессии без ключа роли — только студент (раньше pending был только у студента)
    if (!pendingRole) return role === 'student';
    return pendingRole === role;
};

const parseLoginErrorMessage = (status, errorText) => {
    let serverMessage = '';
    try {
        const parsed = JSON.parse(errorText);
        serverMessage = String(parsed?.message || parsed?.error || '').trim();
    } catch {
        serverMessage = String(errorText || '').trim();
    }

    const lower = serverMessage.toLowerCase();
    // После регистрации/протухшей сессии JWT-фильтр часто отвечает так вместо Bad credentials
    if (
        status === 401
        && (/authentication is required|full authentication is required|unauthorized/i.test(lower)
            || !serverMessage)
    ) {
        return 'Неверный логин или пароль';
    }
    if (status === 401 || status === 403) {
        return serverMessage || 'Неверный логин или пароль';
    }
    return serverMessage || `Ошибка входа (${status})`;
};

/**
 * Принудительный сброс cookie перед login/регистрацией.
 * Всегда зовём logout (и admin/logout) — иначе старый HttpOnly ACCESS_TOKEN
 * уходит с credentials:include и /auth/login отвечает 401
 * "Authentication is required", не доходя до проверки пароля.
 * Нельзя пропускать logout из‑за кэша роли ADMIN в localStorage.
 */
export const clearServerSessionBeforeLogin = async () => {
    try {
        await fetch(`${API_BASE_URL}auth/logout`, {
            method: 'POST',
            credentials: 'include',
        });
    } catch {
        /* Предварительный logout best-effort: ошибка не должна блокировать вход. */
    }
    try {
        await fetch(`${API_BASE_URL}auth/admin/logout`, {
            method: 'POST',
            credentials: 'include',
        });
    } catch {
        /* То же для admin/logout. */
    }
};

/**
 * Авторизация пользователя
 * @param {string} username - Имя пользователя
 * @param {string} password - Пароль
 * @returns {Promise<Object>} Ответ сервера
 */
export const login = async (username, password) => {
    const startedAt = debug109Enabled() ? debugStart() : null;
    let httpStatus = null;
    let ok = false;
    let errorType = null;
    let parsedLoginData = null;

    const previousLogout = logoutInFlight;
    sessionStore.reset();
    const revision = sessionStore.getRevision();
    try {
        await previousLogout;
        await clearServerSessionBeforeLogin();

        const response = await fetch(`${API_BASE_URL}auth/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            credentials: 'include',
            body: JSON.stringify({
                username,
                password,
            }),
        });
        httpStatus = response.status;

        if (!response.ok) {
            const errorText = await response.text();
            const err = new Error(parseLoginErrorMessage(response.status, errorText));
            err.status = response.status;
            throw err;
        }

        const contentType = response.headers.get('content-type');
        const contentLength = response.headers.get('content-length');

        if (contentLength && parseInt(contentLength, 10) > 0) {
            if (contentType && contentType.includes('application/json')) {
                try {
                    parsedLoginData = await response.json();
                } catch {
                    parsedLoginData = null;
                }
            } else {
                const text = await response.text();
                if (text) {
                    try {
                        parsedLoginData = JSON.parse(text);
                    } catch {
                        parsedLoginData = null;
                    }
                }
            }
        }

        const session = await checkNewSession('login.post-auth-me', revision);
        if (session?.status === 'anonymous') throw sessionError('anonymous');
        ok = true;

        return parsedLoginData || { success: true };
    } catch (error) {
        errorType = errorTypeOf(error);
        if (error?.status != null) httpStatus = error.status;
        throw error;
    } finally {
        if (startedAt != null) {
            logDebug109(() => ({
                scenario: 'auth.login',
                stage: 'login.submit',
                endpoint: 'auth/login',
                method: 'POST',
                httpStatus,
                ok,
                errorType,
                durationMs: debugElapsed(startedAt),
                shape: shapeOf(parsedLoginData),
                present: presenceOf(parsedLoginData, DEBUG_AUTH_PRESENT_FIELDS),
                ids: idsOf(parsedLoginData, DEBUG_ID_FIELDS),
                flags: flagsOf(parsedLoginData, DEBUG_AUTH_FLAG_FIELDS),
            }));
        }
    }
};

const finishRegistration = async (body, role, revision) => {
    if (revision !== sessionStore.getRevision()) return;
    sessionStorage.setItem(EMAIL_CONFIRMATION_PENDING_KEY, '1');
    sessionStorage.setItem(REGISTRATION_PENDING_ROLE_KEY, role);
    sessionStorage.setItem(EMAIL_CONFIRMATION_EMAIL_KEY, body.email || '');
    sessionStorage.setItem(REGISTRATION_USERNAME_KEY, body.username || '');
    await checkNewSession('registration.post-auth-me', revision);
};

/**
 * POST /auth/register-student
 */
export const registerStudent = async (body) => {
    sessionStore.reset();
    const revision = sessionStore.getRevision();
    await logoutInFlight;
    const url = `${API_BASE_URL}auth/register-student`;
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
    });
    if (!response.ok) {
        const text = await response.text();
        let msg = text;
        try {
            msg = JSON.parse(text).message || text;
        } catch {
            /* empty */
        }
        const err = new Error(msg || `Ошибка ${response.status}`);
        err.status = response.status;
        throw err;
    }
    await finishRegistration(body, 'student', revision);
    const contentType = response.headers.get('content-type');
    if (contentType?.includes('application/json')) {
        return response.json();
    }
    return {};
};

/**
 * POST /auth/register-recruiter
 */
export const registerRecruiter = async (body) => {
    sessionStore.reset();
    const revision = sessionStore.getRevision();
    await logoutInFlight;
    const url = `${API_BASE_URL}auth/register-recruiter`;
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
    });
    if (!response.ok) {
        const text = await response.text();
        let msg = text;
        try {
            msg = JSON.parse(text).message || text;
        } catch {
            /* empty */
        }
        const err = new Error(msg || `Ошибка ${response.status}`);
        err.status = response.status;
        throw err;
    }
    await finishRegistration(body, 'recruiter', revision);
    const contentType = response.headers.get('content-type');
    if (contentType?.includes('application/json')) {
        return response.json();
    }
    return {};
};

const parseAuthError = async (response) => {    
    const text = await response.text();
    let msg = text;
    try {
        msg = JSON.parse(text).message || text;
    } catch {
        /* empty */
    }
    const err = new Error(msg || `Ошибка ${response.status}`);
    err.status = response.status;
    return err;
};  

/**
 * POST /auth/confirm-email
 * @param {string} code
 */
export const confirmEmail = async (code) => {
    const startedAt = debug109Enabled() ? debugStart() : null;
    let httpStatus = null;
    let ok = false;
    let errorType = null;
    const revision = sessionStore.getRevision();

    try {
        const response = await fetch(`${API_BASE_URL}auth/confirm-email`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ code }),
        });
        httpStatus = response.status;
        if (!response.ok) {
            throw await parseAuthError(response);
        }
        if (revision === sessionStore.getRevision()) {
            await sessionStore.check('account.emailConfirmation.post-me');
        }
        ok = true;
        return {};
    } catch (error) {
        errorType = errorTypeOf(error);
        if (error?.status != null) httpStatus = error.status;
        throw error;
    } finally {
        if (startedAt != null) {
            logDebug109(() => ({
                scenario: 'account.emailConfirmation',
                stage: 'account.email.confirm',
                endpoint: 'auth/confirm-email',
                method: 'POST',
                httpStatus,
                ok,
                errorType,
                durationMs: debugElapsed(startedAt),
            }));
        }
    }
};

export const resendEmailConfirmation = async () => {
    const startedAt = debug109Enabled() ? debugStart() : null;
    let httpStatus = null;
    let ok = false;
    let errorType = null;

    try {
        const response = await fetch(`${API_BASE_URL}auth/resend-email-confirmation`, {
            method: 'POST',
            credentials: 'include',
        });
        httpStatus = response.status;
        if (!response.ok) {
            throw await parseAuthError(response);
        }
        ok = true;
        return {};
    } catch (error) {
        errorType = errorTypeOf(error);
        if (error?.status != null) httpStatus = error.status;
        throw error;
    } finally {
        if (startedAt != null) {
            logDebug109(() => ({
                scenario: 'account.emailResend',
                stage: 'account.email.resend',
                endpoint: 'auth/resend-email-confirmation',
                method: 'POST',
                httpStatus,
                ok,
                errorType,
                durationMs: debugElapsed(startedAt),
            }));
        }
    }
};

export const forgotPassword = async (email) => {
    const url = `${API_BASE_URL}auth/forgot-password`;
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email }),
    });
    if (!response.ok) {
        throw await parseAuthError(response);
    }
    return {};
};

/**
 * PATCH /auth/me — почта и телефон аккаунта.
 * Успешный пустой ответ не затирает существующие данные и не делает
 * отсутствующее emailVerified равным false.
 */
export const patchAuthAccount = async (body) => {
    const startedAt = debug109Enabled() ? debugStart() : null;
    let httpStatus = null;
    let ok = false;
    let errorType = null;
    let data = {};
    const requestedEmail = Boolean(body?.email);
    const requestedPhone = Boolean(body?.phoneNumber);
    const revision = sessionStore.getRevision();

    try {
        const response = await fetch(`${API_BASE_URL}auth/me`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(body),
        });
        httpStatus = response.status;
        if (!response.ok) {
            throw await parseAuthError(response);
        }
        data = await response.json().catch(() => ({}));
        const merged = mergeAuthPatch(sessionStore.getSnapshot().me || {}, data);
        sessionStore.merge({ ...merged, role: extractRoleFromMe(merged) }, revision, requestedEmail);
        const confirmed = await fetchAuthMe({ stage: 'account.contacts.post-me', reload: true });
        if (revision !== sessionStore.getRevision()) throw new Error('Сессия изменена');
        if (requestedEmail && String(confirmed.email || '').toLowerCase() !== String(body.email).trim().toLowerCase()) {
            throw new Error('Сервер не подтвердил изменение адреса почты');
        }
        ok = true;
        return confirmed;
    } catch (error) {
        errorType = errorTypeOf(error);
        if (error?.status != null) httpStatus = error.status;
        throw error;
    } finally {
        if (startedAt != null) {
            logDebug109(() => ({
                scenario: requestedEmail ? 'account.emailChange' : requestedPhone ? 'account.phoneChange' : 'account.contacts',
                stage: 'account.contacts.patch',
                endpoint: 'auth/me',
                method: 'PATCH',
                httpStatus,
                ok,
                errorType,
                durationMs: debugElapsed(startedAt),
                shape: shapeOf(data),
                present: presenceOf(data, DEBUG_AUTH_PRESENT_FIELDS),
                ids: idsOf(data, DEBUG_ID_FIELDS),
                flags: {
                    ...flagsOf(data, DEBUG_AUTH_FLAG_FIELDS),
                    requestedEmail,
                    requestedPhone,
                    responseEmpty: isPatchResponseEmpty(data),
                },
            }));
        }
    }
};

/** POST /auth/change-password */
export const changePassword = async (currentPassword, newPassword) => {
    const startedAt = debug109Enabled() ? debugStart() : null;
    let httpStatus = null;
    let ok = false;
    let errorType = null;

    try {
        const response = await fetch(`${API_BASE_URL}auth/change-password`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ currentPassword, newPassword }),
        });
        httpStatus = response.status;
        if (!response.ok) {
            throw await parseAuthError(response);
        }
        ok = true;
        return {};
    } catch (error) {
        errorType = errorTypeOf(error);
        if (error?.status != null) httpStatus = error.status;
        throw error;
    } finally {
        if (startedAt != null) {
            logDebug109(() => ({
                scenario: 'account.passwordChange',
                stage: 'account.password.change',
                endpoint: 'auth/change-password',
                method: 'POST',
                httpStatus,
                ok,
                errorType,
                durationMs: debugElapsed(startedAt),
            }));
        }
    }
};

/**
 * POST /auth/reset-password
 */
export const resetPassword = async ({ email, code, newPassword, passwordConfirm }) => {
    const url = `${API_BASE_URL}auth/reset-password`;
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
            email,
            code,
            newPassword,
            passwordConfirm,
        }),
    });
    if (!response.ok) {
        throw await parseAuthError(response);
    }
    return {};
};


export const verifyResetPasswordCode = async (email, code) => {
    const probeA = `ProbeOk1!${Date.now()}`;
    const probeB = `ProbeBad2!${Date.now()}`;
    try {
        await resetPassword({
            email,
            code,
            newPassword: probeA,
            passwordConfirm: probeB,
        });
        return 'ok';
    } catch (err) {
        const message = String(err?.message || '').toLowerCase();
        const looksLikeBadCode =
            /код|code|otp|истёк|истек|expired|неверн|invalid|wrong|incorrect/.test(message);
        const looksLikeMismatch =
            /совпад|match|confirm|одинаков|различ|не совпад/.test(message);

        if (looksLikeBadCode && !looksLikeMismatch) {
            throw err;
        }
        if (looksLikeMismatch) {
            return 'ok';
        }
        if (looksLikeBadCode) {
            throw err;
        }
        const unknown = new Error(
            message || 'Не удалось проверить код. Запросите новый или попробуйте снова.',
        );
        unknown.status = err?.status;
        throw unknown;
    }
};

async function postRefresh(path, signal) {
    const response = await fetch(`${API_BASE_URL}${path}`, {
        method: 'POST',
        credentials: 'include',
        signal: sessionSignal(signal),
    });
    if (!response.ok) {
        const error = new Error(`Refresh failed: ${response.status}`);
        error.status = response.status;
        throw error;
    }
}

async function refreshCookies(signal) {
    let role = sessionStore.getSnapshot().me?.role;
    if (!role) {
        try {
            role = localStorage.getItem(AUTH_ROLE_KEY);
        } catch {
            // Start with the regular refresh endpoint when there is no role hint.
        }
    }
    if (isAdminRole(role)) {
        try {
            await postRefresh('auth/admin/refresh', signal);
        } catch (error) {
            if (error?.status !== 401 && error?.status !== 403) throw error;
            await postRefresh('auth/refresh', signal);
        }
        return;
    }
    try {
        await postRefresh('auth/refresh', signal);
    } catch (error) {
        if (error?.status !== 403) throw error;
        await postRefresh('auth/admin/refresh', signal);
    }
}

export const refreshSession = async (revision) => {
    if (revision !== sessionStore.getRevision()) throw sessionError('anonymous');
    const current = await sessionStore.check('session.recover');
    if (revision !== sessionStore.getRevision()) throw sessionError('anonymous');
    if (current.status !== 'authenticated') throw sessionError(current.status);
};

let logoutInFlight;

export const logoutServer = () => {
    if (logoutInFlight) return logoutInFlight;
    const role = sessionStore.getSnapshot().me?.role;
    sessionStore.reset();
    publishSessionChange('logout');
    const path = isAdminRole(role) ? 'auth/admin/logout' : 'auth/logout';
    logoutInFlight = fetch(`${API_BASE_URL}${path}`, {
        method: 'POST',
        credentials: 'include',
    }).catch(() => {}).finally(() => {
        logoutInFlight = undefined;
    });
    return logoutInFlight;
};
