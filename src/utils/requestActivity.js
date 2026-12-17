const activity = new Map();
const keyFor = (accountId, requestId) => `resume:request-activity:${accountId}:${requestId}`;

export function readRequestActivity(accountId, requestId) {
    if (accountId == null || requestId == null) return 0;
    const key = keyFor(accountId, requestId);
    try {
        return Math.max(activity.get(key) ?? 0, Number(localStorage.getItem(key)) || 0);
    } catch {
        return activity.get(key) ?? 0;
    }
}

export function recordRequestActivity(accountId, requestId) {
    if (accountId == null || requestId == null) return;
    const key = keyFor(accountId, requestId);
    const timestamp = Math.max(Date.now(), readRequestActivity(accountId, requestId));
    activity.set(key, timestamp);
    try {
        localStorage.setItem(key, String(timestamp));
    } catch {
        // The current session can still sort by this action.
    }
}
