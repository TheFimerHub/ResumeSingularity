import { useEffect, useRef, useState } from 'react';
import { confirmEmail, fetchAuthMe, patchAuthAccount, resendEmailConfirmation } from '../../services/authApi.js';

export default function PartnerEmailDialog({ email, onClose, onUpdated }) {
    const dialog = useRef(null);
    const [address, setAddress] = useState(email || '');
    const [stage, setStage] = useState(1);
    const [code, setCode] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');

    useEffect(() => {
        dialog.current?.showModal();
    }, []);

    async function submit(event) {
        event.preventDefault();
        if (busy) return;
        setError('');
        setNotice('');
        if (stage === 1 && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address.trim())) {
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
                await patchAuthAccount({ email: address.trim() });
                onUpdated(address.trim(), false);
                setStage(2);
            } else {
                await confirmEmail(code);
                const me = await fetchAuthMe({ notify: false });
                onUpdated(me.email || address.trim(), me.emailVerified === true);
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
            setNotice('Код отправлен повторно');
        } catch (failure) {
            setError(failure.message || 'Не удалось отправить код');
        } finally {
            setBusy(false);
        }
    }

    return (
        <dialog ref={dialog} className="partnerSettings__dialog" aria-labelledby="partner-email-title"
            onCancel={(event) => { if (busy) event.preventDefault(); else onClose(); }}
            onClick={(event) => { if (event.target === dialog.current && !busy) onClose(); }}>
            <form onSubmit={submit} noValidate>
                <p className="partnerSettings__hint">Шаг {stage} из 2</p>
                <h2 id="partner-email-title">{stage === 1 ? 'Изменить почту' : 'Введите код из письма'}</h2>
                <p>{stage === 1 ? 'Укажите новый адрес. Мы отправим код подтверждения.' : `Отправили код на ${address.trim()}`}</p>
                <label className="partnerSettings__field">
                    <span>{stage === 1 ? 'Новая электронная почта' : 'Код подтверждения'}</span>
                    {stage === 1
                        ? <input type="email" autoComplete="email" value={address} disabled={busy} onChange={(event) => setAddress(event.target.value)} />
                        : <input type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={4} value={code}
                            disabled={busy} onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))} />}
                </label>
                {error && <p className="partnerSettings__error" role="alert">{error}</p>}
                {notice && <p role="status">{notice}</p>}
                {stage === 2 && <button className="partnerSettings__button" type="button" disabled={busy} onClick={resend}>Отправить код снова</button>}
                <div className="partnerSettings__dialogActions">
                    <button className="partnerSettings__button" type="button" disabled={busy} onClick={onClose}>Отмена</button>
                    <button className="partnerSettings__button partnerSettings__button--white" type="submit" disabled={busy}>
                        {busy ? 'Подождите…' : stage === 1 ? 'Изменить почту' : 'Подтвердить'}
                    </button>
                </div>
            </form>
        </dialog>
    );
}
