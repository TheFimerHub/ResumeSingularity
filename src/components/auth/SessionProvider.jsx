import { useEffect, useSyncExternalStore } from 'react';
import { SESSION_SYNC_KEY, sessionStore } from '../../services/authApi.js';
import { SessionContext } from './sessionContext.js';

const retry = () => sessionStore.check('session.retry');

export default function SessionProvider({ children }) {
    const session = useSyncExternalStore(sessionStore.subscribe, sessionStore.getSnapshot);

    useEffect(() => {
        if (sessionStore.getSnapshot().status === 'checking') {
            void sessionStore.check('session.start');
        }

        const onStorage = (event) => {
            if (event.key !== SESSION_SYNC_KEY || !event.newValue) return;
            let kind;
            try {
                ({ kind } = JSON.parse(event.newValue));
            } catch {
                return;
            }
            if (kind === 'logout') sessionStore.reset();
            if (kind === 'login') {
                sessionStore.reset('checking');
                void sessionStore.check('session.other-tab');
            }
        };

        window.addEventListener('storage', onStorage);
        return () => window.removeEventListener('storage', onStorage);
    }, []);

    return (
        <SessionContext.Provider value={{ ...session, role: session.me?.role ?? null, retry }}>
            {children}
        </SessionContext.Provider>
    );
}
