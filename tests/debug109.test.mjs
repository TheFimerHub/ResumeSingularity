import test from 'node:test';
import assert from 'node:assert/strict';
import {
    DEBUG_109_KEY,
    DEBUG_109_PREFIX,
    debug109Enabled,
    errorTypeOf,
    flagsOf,
    idsOf,
    logDebug109,
    presenceOf,
    shapeOf,
} from '../src/utils/debug109.js';
import {
    belongsToCard,
    isAuthCheckPending,
    isPatchResponseEmpty,
    mergeAuthPatch,
    resolveOwnResponse,
    shouldRedirectUnverified,
} from '../src/utils/release109Logic.js';

const createStorage = (enabled) => {
    const values = new Map();
    if (enabled) values.set(DEBUG_109_KEY, '1');
    return {
        getItem: (key) => (values.has(key) ? values.get(key) : null),
        setItem: (key, value) => values.set(key, String(value)),
        removeItem: (key) => values.delete(key),
    };
};

const installStorage = (enabled) => {
    Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        value: createStorage(enabled),
    });
};

const captureLogs = async (fn) => {
    const originalLog = console.log;
    const logs = [];
    console.log = (...args) => {
        logs.push(args);
    };
    try {
        await fn();
    } finally {
        console.log = originalLog;
    }
    return logs;
};

test('1. диагностика выключена по умолчанию', () => {
    installStorage(false);
    assert.equal(debug109Enabled(), false);
});

test('2. при выключенной диагностике logger не вызывает console и не строит метаданные', async () => {
    installStorage(false);
    let builderCalls = 0;
    const logs = await captureLogs(() => {
        logDebug109(() => {
            builderCalls += 1;
            return { scenario: 'noop' };
        });
    });
    assert.equal(builderCalls, 0);
    assert.equal(logs.length, 0);
});

test('3. при включённой диагностике логируются только разрешённые поля', async () => {
    installStorage(true);
    const logs = await captureLogs(() => {
        logDebug109(() => ({
            scenario: 'response.submit',
            stage: 'test',
            endpoint: 'recruitment-requests/42/responses',
            method: 'POST',
            httpStatus: 201,
            ok: true,
            durationMs: 12,
            shape: shapeOf({
                id: 7,
                studentId: 9,
                email: 'student@example.test',
                password: 'secret-value',
            }),
            present: presenceOf(
                { email: 'student@example.test', phoneNumber: '+70000000000', emailVerified: true },
                ['email', 'phoneNumber', 'emailVerified'],
            ),
            ids: idsOf(
                { id: 7, cardId: 9, email: 'student@example.test' },
                ['id', 'cardId', 'email'],
            ),
            flags: flagsOf(
                { role: 'STUDENT', emailVerified: true, email: 'student@example.test' },
                ['role', 'emailVerified', 'email'],
            ),
            note: 'ok',
        }));
    });

    assert.equal(logs.length, 1);
    assert.equal(logs[0][0], DEBUG_109_PREFIX);
    const meta = JSON.parse(logs[0][1]);

    assert.equal(meta.scenario, 'response.submit');
    assert.equal(meta.httpStatus, 201);
    assert.equal(meta.ok, true);
    assert.deepEqual(meta.ids, { id: 7, cardId: 9 });
    assert.equal(meta.shape.id.type, 'number');
    assert.equal(meta.shape.email, undefined);
    assert.equal(meta.shape.password, undefined);
    assert.equal(meta.present.emailProvided, true);
    assert.equal(meta.present.phoneProvided, true);
    assert.equal(meta.present.email, undefined);
    assert.equal(meta.present.phoneNumber, undefined);
    assert.equal(meta.flags.email, undefined);
    assert.equal(meta.flags.emailVerified, true);

    const serialized = JSON.stringify(meta);
    assert.equal(serialized.includes('student@example.test'), false);
    assert.equal(serialized.includes('+70000000000'), false);
    assert.equal(serialized.includes('secret-value'), false);
});

test('4. ошибки не раскрывают message с персональными данными', async () => {
    installStorage(true);
    const error = { name: 'TypeError', message: 'student@example.test/+70000000000' };
    assert.equal(errorTypeOf(error), 'TypeError');
    assert.equal(errorTypeOf({ status: 409, message: 'student@example.test' }), 'HTTP_409');

    const logs = await captureLogs(() => {
        logDebug109(() => ({
            scenario: 'response.submit',
            ok: false,
            errorType: errorTypeOf(error),
        }));
    });
    const serialized = JSON.stringify(logs);
    assert.equal(serialized.includes('student@example.test'), false);
    assert.equal(serialized.includes('+70000000000'), false);
});

test('5. неизвестный статус загрузки отклика не становится подтверждённым отсутствием', () => {
    const unknown = resolveOwnResponse({
        responses: [],
        responsesLoaded: false,
        cardReady: true,
        cardId: '42',
    });
    assert.equal(unknown.state, 'unknown');
    assert.equal(unknown.response, null);

    const cardUnknown = resolveOwnResponse({
        responses: [{ id: 1, studentId: 99 }],
        responsesLoaded: true,
        cardReady: false,
        cardId: null,
    });
    assert.equal(cardUnknown.state, 'unknown');

    const found = resolveOwnResponse({
        responses: [{ id: 1, studentId: 42, status: 'ACCEPTED' }],
        responsesLoaded: true,
        cardReady: true,
        cardId: '42',
    });
    assert.equal(found.state, 'found');
    assert.equal(found.response.status, 'ACCEPTED');
});

test('6. неизвестный владелец не получает разрешение на управление', () => {
    assert.equal(belongsToCard({}, '42'), false);
    assert.equal(belongsToCard({ recruiterId: undefined }, '42'), false);
    assert.equal(belongsToCard({ userId: '42', createdById: '42' }, '42'), false);
    assert.equal(belongsToCard({ ownerId: '42', employerId: '42' }, '42'), false);
    assert.equal(belongsToCard({ recruiterId: '43' }, '42'), false);
    assert.equal(belongsToCard({ recruiterId: 42 }, '42'), true);
});

test('7. успешный пустой PATCH не сбрасывает данные аккаунта', () => {
    const current = {
        id: '7',
        email: 'student@example.test',
        phoneNumber: '+70000000000',
        emailVerified: true,
    };
    const merged = mergeAuthPatch(current, {});
    assert.equal(isPatchResponseEmpty({}), true);
    assert.deepEqual(merged, current);
    assert.equal(merged.emailVerified, true);
});

test('8. отсутствие emailVerified в ответе не превращается в false', () => {
    const current = { email: 'student@example.test', emailVerified: true };
    const merged = mergeAuthPatch(current, { phoneNumber: '+70000000000' });
    assert.equal(Object.prototype.hasOwnProperty.call(merged, 'emailVerified'), true);
    assert.equal(merged.emailVerified, true);
    assert.equal(merged.phoneNumber, '+70000000000');

    const explicitFalse = mergeAuthPatch(current, { emailVerified: false });
    assert.equal(explicitFalse.emailVerified, false);
});

test('9. защищённый маршрут не делает ранний редирект до завершения проверки', () => {
    const unverifiedStored = { authenticated: true, checkComplete: false, unverified: true };
    assert.equal(isAuthCheckPending(unverifiedStored), true);
    assert.equal(shouldRedirectUnverified(unverifiedStored), false);

    assert.equal(shouldRedirectUnverified({
        authenticated: true,
        checkComplete: true,
        unverified: true,
    }), true);
    assert.equal(shouldRedirectUnverified({
        authenticated: false,
        checkComplete: true,
        unverified: false,
    }), true);
    assert.equal(shouldRedirectUnverified({
        authenticated: true,
        checkComplete: true,
        unverified: false,
    }), false);
});
