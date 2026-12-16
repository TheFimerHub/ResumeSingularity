import { useSession } from './sessionContext.js';
import './sessionFeedback.css';

export default function SessionFeedback() {
    const { status, retry } = useSession();

    return (
        <main className="sessionFeedback">
            {status === 'unavailable' ? (
                <>
                    <p role="alert">Не удалось проверить сессию. Попробуйте ещё раз.</p>
                    <button type="button" onClick={retry}>Повторить</button>
                </>
            ) : (
                <p role="status">Проверяем сессию…</p>
            )}
        </main>
    );
}
