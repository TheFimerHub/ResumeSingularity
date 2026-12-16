const isDenied = (error) => error?.status === 401 || error?.status === 403;

/** Holds the confirmed identity and shares one network check within each session. */
export function createSessionStore({ requestMe, refresh, normalize, onChange = () => {} }) {
    let snapshot = { status: 'checking', me: null };
    let revision = 0;
    let inFlight;
    const listeners = new Set();

    const publish = (next) => {
        snapshot = next;
        onChange(next);
        listeners.forEach((listener) => listener());
        return snapshot;
    };

    const check = (stage) => {
        if (inFlight) return inFlight.promise;
        const controller = new AbortController();
        const signal = controller.signal;
        const operation = { controller };

        const verify = async () => {
            let me;
            try {
                me = await requestMe(stage, signal);
            } catch (error) {
                if (error?.status !== 401) throw error;
                signal.throwIfAborted();
                try {
                    await refresh(signal);
                } catch (refreshError) {
                    if (isDenied(refreshError)) return { status: 'anonymous', me: null };
                    throw refreshError;
                }
                signal.throwIfAborted();
                me = await requestMe(stage, signal);
            }
            const identity = normalize(me);
            if (!identity) throw new Error('Invalid auth/me response');
            const sameUser = snapshot.me?.id && snapshot.me.id === identity.id;
            return {
                status: 'authenticated',
                me: identity,
                emailChangePending: Boolean(sameUser && snapshot.emailChangePending && identity.emailVerified !== true),
            };
        };

        operation.promise = Promise.resolve().then(() => {
            signal.throwIfAborted();
            return verify();
        }).catch(() => ({ status: 'unavailable', me: null })).then((next) => {
            if (inFlight !== operation) return snapshot;
            inFlight = undefined;
            return publish(next);
        });
        inFlight = operation;
        if (snapshot.status === 'unavailable') publish({ status: 'checking', me: null });
        return operation.promise;
    };

    return {
        getSnapshot: () => snapshot,
        getRevision: () => revision,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        check,
        reset(status = 'anonymous') {
            revision += 1;
            const previous = inFlight;
            inFlight = undefined;
            previous?.controller.abort();
            return publish({ status, me: null });
        },
        merge(me, expectedRevision, emailChanged) {
            if (expectedRevision === revision && snapshot.status === 'authenticated') {
                publish({
                    status: 'authenticated',
                    me: { ...snapshot.me, ...me },
                    emailChangePending: emailChanged || snapshot.emailChangePending,
                });
            }
        },
    };
}
