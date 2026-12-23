import { useCallback, useEffect, useRef, useState } from 'react';
import { Toast } from '../../../design-system/toast.jsx';
import { Button, Field } from '../../../design-system/components.jsx';
import { confirmEmail, fetchAuthMe, patchAuthAccount, resendEmailConfirmation } from '../../services/authApi.js';

export default function AccountEmailDialog({ email, emailVerified, onClose, onUpdated }) {
    const dialog = useRef(null);
    const backdropPressed = useRef(false);
    const [address, setAddress] = useState(email || '');
    const [stage, setStage] = useState(email && !emailVerified ? 2 : 1);
    const [code, setCode] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [notification, setNotification] = useState(null);
    const dismissNotification = useCallback(() => setNotification(null), []);

    useEffect(() => {
        dialog.current?.showModal();
    }, []);

    function isBackdrop(event) {
        if (event.target !== dialog.current) return false;
        const bounds = dialog.current.getBoundingClientRect();
        return event.clientX < bounds.left || event.clientX > bounds.right
            || event.clientY < bounds.top || event.clientY > bounds.bottom;
    }

    async function submit(event) {
        event.preventDefault();
        if (busy) return;
        setError('');
        dismissNotification();
        if (stage === 1 && (!event.currentTarget.querySelector('input[type=email]')?.validity.valid || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address.trim()))) {
            setError('Введите корректную почту');
            return;
        }
        if (stage === 2 && !/^\d{4}$/.test(code)) {
            setError('Введите четыре цифры из письма');
            return;
        }
        setBusy(true);
        try {
            if (stage === 1) {
                const me = await patchAuthAccount({ email: address.trim() });
                onUpdated(me.email, me.emailVerified === true);
                if (me.emailVerified) onClose();
                else setStage(2);
            } else {
                await confirmEmail(code);
                const me = await fetchAuthMe();
                if (me.emailVerified !== true) throw new Error('Почта пока не подтверждена');
                onUpdated(me.email || '', me.emailVerified === true);
                onClose();
            }
        } catch (failure) {
            setError(failure.message || 'Не удалось изменить почту');
        } finally {
            setBusy(false);
        }
    }

    async function resend() {
        if (busy) return;
        setBusy(true);
        setError('');
        try {
            await resendEmailConfirmation();
            setNotification({ message: 'Код отправлен повторно' });
        } catch (failure) {
            setNotification({ message: failure.message || 'Не удалось отправить код', tone: 'error' });
        } finally {
            setBusy(false);
        }
    }

    return (
        <dialog ref={dialog} className="partnerSettings__dialog" aria-labelledby="partner-email-title"
            onCancel={(event) => { if (busy) event.preventDefault(); else onClose(); }}
            onPointerDown={(event) => { backdropPressed.current = isBackdrop(event); }}
            onPointerCancel={() => { backdropPressed.current = false; }}
            onClick={(event) => {
                const clickedBackdrop = backdropPressed.current && isBackdrop(event);
                backdropPressed.current = false;
                if (clickedBackdrop && !busy) onClose();
            }}>
            <form onSubmit={submit} noValidate>
                <p className="partnerSettings__hint">Шаг {stage} из 2</p>
                <h2 id="partner-email-title">{stage === 1 ? 'Изменить почту' : 'Введите код из письма'}</h2>
                <p>{stage === 1 ? 'Проверьте новый адрес. После сохранения он заменит текущую почту, и потребуется код подтверждения.' : `Отправили код на ${address.trim()}`}</p>
                {stage === 1
                    ? <Field label="Новая электронная почта" type="email" autoComplete="email" value={address} disabled={busy}
                        onChange={(event) => setAddress(event.target.value)} />
                    : <Field label="Код подтверждения" inputMode="numeric" autoComplete="one-time-code" maxLength={4} value={code}
                        disabled={busy} onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))} />}
                {error && <p className="partnerSettings__error" role="alert">{error}</p>}
                {stage === 2 && (
                    <div className="partnerSettings__dialogActions">
                        <Button variant="ghost" disabled={busy} onClick={() => { setStage(1); setCode(''); setError(''); dismissNotification(); }}>Изменить адрес</Button>
                        <Button variant="secondary" disabled={busy} onClick={resend}>Отправить код снова</Button>
                    </div>
                )}
                <div className="partnerSettings__dialogActions">
                    <Button variant="secondary" disabled={busy} onClick={onClose}>Отмена</Button>
                    <Button type="submit" busy={busy}>
                        {busy ? 'Подождите…' : stage === 1 ? 'Изменить почту' : 'Подтвердить'}
                    </Button>
                </div>
            </form>
            <Toast notification={notification} onDismiss={dismissNotification} />
        </dialog>
    );
}
