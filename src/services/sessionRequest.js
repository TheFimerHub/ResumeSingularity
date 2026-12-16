import { refreshSession, sessionStore } from './authApi.js';

export async function requestWithSession(request, { recover = true, signal } = {}) {
    const revision = sessionStore.getRevision();
    const response = await request();
    if (response.status !== 401 || !recover || sessionStore.getSnapshot().status === 'anonymous') {
        return response;
    }

    signal?.throwIfAborted();
    await refreshSession(revision);
    signal?.throwIfAborted();
    return request();
}
