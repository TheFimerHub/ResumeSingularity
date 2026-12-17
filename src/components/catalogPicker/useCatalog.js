import { useEffect, useState } from 'react';

export function useCatalog(load) {
    const [attempt, setAttempt] = useState(0);
    const [catalog, setCatalog] = useState({ items: [], status: 'loading' });

    useEffect(() => {
        let cancelled = false;
        load().then((items) => {
            if (cancelled) return;
            const options = new Map();
            for (const item of items ?? []) {
                const id = Number(item?.id);
                const name = item?.name?.trim();
                if (Number.isInteger(id) && id > 0 && name) options.set(id, { id, name });
            }
            setCatalog({ status: 'ready', items: [...options.values()] });
        }).catch(() => {
            if (!cancelled) setCatalog({ items: [], status: 'error' });
        });
        return () => { cancelled = true; };
    }, [attempt, load]);

    function retry() {
        setCatalog({ items: [], status: 'loading' });
        setAttempt((previous) => previous + 1);
    }

    return { ...catalog, retry };
}
