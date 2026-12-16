import test from 'node:test';
import assert from 'node:assert/strict';
import { createSessionStore } from '../src/services/sessionStore.js';

const student = { id: 'student', role: 'STUDENT' };
const recruiter = { id: 'recruiter', role: 'RECRUITER' };
const http = (status) => Object.assign(new Error(`HTTP ${status}`), { status });
const normalize = (me) => me?.role ? me : null;

test('startup and simultaneous recoveries share one check and one refresh', async () => {
    let checks = 0;
    let refreshes = 0;
    const store = createSessionStore({
        normalize,
        async requestMe() {
            if (++checks === 1) throw http(401);
            return student;
        },
        async refresh() { refreshes++; },
    });

    assert.equal(store.getSnapshot().status, 'checking');
    const pending = store.check('startup');
    assert.equal(store.check('parallel request'), pending);
    assert.deepEqual((await pending).me, student);
    assert.equal(checks, 2);
    assert.equal(refreshes, 1);
});

test('a valid session does not rotate the refresh cookie', async () => {
    const store = createSessionStore({
        normalize,
        requestMe: async () => recruiter,
        refresh: async () => assert.fail('refresh must not run'),
    });

    assert.equal((await store.check()).status, 'authenticated');
    assert.deepEqual(store.getSnapshot().me, recruiter);
});

test('an explicit refresh denial produces an anonymous session', async () => {
    let checks = 0;
    const store = createSessionStore({
        normalize,
        async requestMe() {
            checks++;
            throw http(401);
        },
        refresh: async () => { throw http(403); },
    });

    assert.deepEqual(await store.check(), { status: 'anonymous', me: null });
    assert.equal(checks, 1);
});

test('a refresh outage is retryable without pretending the session expired', async () => {
    let requests = 0;
    const observed = [];
    const store = createSessionStore({
        normalize,
        async requestMe() {
            if (++requests === 1) throw http(401);
            return student;
        },
        refresh: async () => { throw http(503); },
    });
    const unsubscribe = store.subscribe(() => observed.push(store.getSnapshot().status));

    assert.equal((await store.check()).status, 'unavailable');
    assert.equal((await store.check()).status, 'authenticated');
    unsubscribe();
    assert.deepEqual(observed, ['unavailable', 'checking', 'authenticated']);
});

test('an invalid auth/me response does not authenticate the user', async () => {
    const store = createSessionStore({
        normalize,
        requestMe: async () => ({}),
        refresh: async () => assert.fail('refresh must not run'),
    });
    assert.deepEqual(await store.check(), { status: 'unavailable', me: null });
});

test('a late response cannot restore a session after logout', async () => {
    let finish;
    let signal;
    const store = createSessionStore({
        normalize,
        requestMe: (_, requestSignal) => {
            signal = requestSignal;
            return new Promise((resolve) => { finish = resolve; });
        },
    });
    const pending = store.check();
    await Promise.resolve();
    store.reset();
    assert.equal(signal.aborted, true);
    finish(student);
    await pending;

    assert.deepEqual(store.getSnapshot(), { status: 'anonymous', me: null });
});

test('a late request and account patch cannot overwrite the next identity', async () => {
    let finish;
    const store = createSessionStore({
        normalize,
        requestMe: (stage) => stage === 'old'
            ? new Promise((resolve) => { finish = resolve; })
            : Promise.resolve(recruiter),
    });
    const oldRevision = store.getRevision();
    const previous = store.check('old');
    await Promise.resolve();
    store.reset('checking');
    await store.check('new');
    finish(student);
    await previous;
    store.merge({ email: 'old@example.test' }, oldRevision, true);

    assert.deepEqual(store.getSnapshot().me, recruiter);
});

test('an in-place email change remains pending until auth/me confirms it', async () => {
    let verified = false;
    const store = createSessionStore({
        normalize,
        requestMe: async () => ({ ...recruiter, emailVerified: verified }),
    });
    await store.check();
    store.merge({ emailVerified: false }, store.getRevision(), true);
    await store.check();
    assert.equal(store.getSnapshot().emailChangePending, true);
    verified = true;
    await store.check();
    assert.equal(store.getSnapshot().emailChangePending, false);
});
