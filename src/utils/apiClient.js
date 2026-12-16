import { API_BASE_URL } from '../config/api.js';
import { requestWithSession } from '../services/sessionRequest.js';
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
} from './debug109.js';

const DEBUG_ID_FIELDS = [
    'id', 'userId', 'cardId', 'recruiterId', 'studentId', 'requestId', 'responseId',
    'ownerId', 'createdById', 'employerId', 'companyId', 'specialityId', 'cityId',
];
const DEBUG_FLAG_FIELDS = [
    'role', 'status', 'accountStatus', 'emailVerified', 'studentCount',
    'totalElements', 'totalPages', 'page', 'size',
];
const DEBUG_PRESENT_FIELDS = [
    'id', 'email', 'phoneNumber', 'emailVerified', 'role', 'roles', 'authorities', 'accountStatus',
];

const apiClientJsonRequest = async (endpoint, options = {}, onStatus = null) => {
    const defaultHeaders = {
        'Content-Type': 'application/json',
    };

    const skipSessionClearOn403 = options.skipSessionClearOn403 === true;
    const method = options.method || 'GET';
    const headers = { ...defaultHeaders, ...options.headers };
    const body = options.body;

    const url = `${API_BASE_URL}${endpoint}`;

    try {
        const request = () => fetch(url, {
            method,
            headers,
            body,
            credentials: 'include',
            signal: options.signal,
        });

        const response = await requestWithSession(request, {
            recover: !endpoint.startsWith('auth/'),
            signal: options.signal,
        });
        if (typeof onStatus === 'function') onStatus(response.status);

        if (response.status === 401) {
            const unauthorized = new Error('HTTP error! status: 401 - Unauthorized');
            unauthorized.status = 401;
            unauthorized.requiresAuth = true;
            throw unauthorized;
        }

        if (response.status === 403) {
            const errorText = await response.text();
            let responseBody = null;
            try {
                responseBody = errorText ? JSON.parse(errorText) : null;
            } catch {
                responseBody = { message: errorText };
            }
            // 403 = доступ запрещён при живой сессии; сессию не сбрасываем.
            const error = new Error(responseBody?.message || 'HTTP error! status: 403 - Forbidden');
            error.status = 403;
            error.responseBody = responseBody;
            error.softForbidden = skipSessionClearOn403;
            throw error;
        }

        if (!response.ok) {
            const errorText = await response.text();
            let responseBody = null;
            try {
                responseBody = errorText ? JSON.parse(errorText) : null;
            } catch {
                responseBody = { message: errorText };
            }
            const err = new Error(responseBody?.message || `Ошибка ${response.status}`);
            err.status = response.status;
            err.responseBody = responseBody;
            throw err;
        }

        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
            return await response.json();
        }
        const text = await response.text();
        if (text) {
            try {
                return JSON.parse(text);
            } catch {
                return { message: text };
            }
        }
        return {};
    } catch (error) {
        if (error?.status) throw error;

        if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
            throw new Error(`Не удалось подключиться к серверу API. Проверьте, запущен ли сервер по адресу: ${API_BASE_URL}`);
        }

        if (error.message.includes('401') || error.message.includes('Unauthorized')) {
            error.requiresAuth = true;
        }

        throw error;
    }
};

/**
 * Обёртка с диагностикой 1.0.9. При выключенном флаге не делает ничего:
 * таймер, вычисление структуры DTO и console.log не выполняются.
 */
export const apiClientJson = async (endpoint, options = {}) => {
    const startedAt = debug109Enabled() ? debugStart() : null;
    let httpStatus = null;
    let ok = false;
    let errorType = null;
    let result;

    try {
        result = await apiClientJsonRequest(endpoint, options, (status) => {
            httpStatus = status;
        });
        ok = true;
        return result;
    } catch (error) {
        errorType = errorTypeOf(error);
        if (error?.status != null) httpStatus = error.status;
        throw error;
    } finally {
        if (startedAt != null) {
            logDebug109(() => ({
                scenario: options.debugScenario || 'apiClient',
                stage: options.debugStage,
                endpoint,
                method: options.method || 'GET',
                httpStatus,
                ok,
                errorType,
                durationMs: debugElapsed(startedAt),
                shape: shapeOf(result),
                present: presenceOf(result, DEBUG_PRESENT_FIELDS),
                ids: idsOf(result, DEBUG_ID_FIELDS),
                flags: flagsOf(result, DEBUG_FLAG_FIELDS),
            }));
        }
    }
};
