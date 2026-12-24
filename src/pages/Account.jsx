import { useCallback, useEffect, useState } from 'react';
import { Toast } from '../../design-system/toast.jsx';
import Header from '../components/header/Header.jsx';
import { useSession } from '../components/auth/sessionContext.js';
import PasswordSettings from '../components/accountSettings/PasswordSettings.jsx';
import AccountEmailDialog from '../components/accountSettings/AccountEmailDialog.jsx';
import { Button, Card, Field } from '../../design-system/components.jsx';
import '../components/recruiterProfile/recruiterProfile.css';
import { fetchAuthMe, patchAuthAccount } from '../services/authApi.js';

const PHONE_OK = /^\+?\d{1,32}$/;

const Account = () => {
    const { role } = useSession();
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [savedPhone, setSavedPhone] = useState('');
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');
    const [emailVerified, setEmailVerified] = useState(true);
    const [emailDialog, setEmailDialog] = useState(false);
    const [phoneError, setPhoneError] = useState('');
    const [notification, setNotification] = useState(null);
    const dismissNotification = useCallback(() => setNotification(null), []);
    const [phoneSaving, setPhoneSaving] = useState(false);

    useEffect(() => {
        let cancelled = false;
        fetchAuthMe()
            .then((me) => {
                if (cancelled) return;
                const nextEmail = String(me?.email || '');
                const nextPhone = String(me?.phoneNumber || '');
                setSavedPhone(nextPhone);
                setEmail(nextEmail);
                setPhone(nextPhone);
                setEmailVerified(me?.emailVerified === true);
                setLoading(false);
            })
            .catch(() => {
                if (cancelled) return;
                setLoadError('Не удалось загрузить аккаунт.');
                setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    async function handlePhone(event) {
        event.preventDefault();
        if (phoneSaving) return;
        setPhoneError('');
        dismissNotification();
        const nextPhone = phone.trim();
        if (!nextPhone || nextPhone === savedPhone) {
            setNotification({ message: 'Нечего сохранять' });
            return;
        }
        if (!PHONE_OK.test(nextPhone)) {
            setPhoneError('Укажите телефон: необязательный + и до 32 цифр');
            return;
        }

        setPhoneSaving(true);
        try {
            const me = await patchAuthAccount({ phoneNumber: nextPhone });
            const storedPhone = String(me?.phoneNumber || savedPhone);
            setSavedPhone(storedPhone);
            setPhone(storedPhone);
            setNotification({ message: 'Телефон сохранён' });
        } catch (err) {
            setNotification({ message: err?.message || 'Не удалось сохранить телефон', tone: 'error' });
        } finally {
            setPhoneSaving(false);
        }
    }

    return (
        <div className="accountSettingsPage" data-ds-theme data-role={role === 'RECRUITER' ? 'employer' : 'student'}>
            <Header />
            <main className="partnerSettings accountSettings">
                <div className="partnerSettings__heading"><h1>Мой аккаунт</h1></div>
                {loading && <p className="ds-field-note" role="status">Загрузка…</p>}
                {loadError && <p className="partnerSettings__error" role="alert">{loadError}</p>}
                {!loading && !loadError && (
                    <div className="accountSettings__sections">
                        <Card as="section" className="partnerSettings__panel accountSettings__form">
                            <h2>Контактные данные</h2>
                            <Field id="account-email" label={<span>Почта аккаунта {emailVerified && <span className="partnerSettings__verified">Подтверждена</span>}</span>}
                                type="email" value={email} readOnly hint="Используется для входа и восстановления доступа"
                                action={<Button variant="secondary" disabled={phoneSaving} onClick={() => setEmailDialog(true)}>
                                    {email && !emailVerified ? 'Подтвердить почту' : 'Изменить почту'}
                                </Button>} />
                            <form className="accountSettings__form" onSubmit={handlePhone}>
                                <Field id="account-phone" label="Телефон" type="tel" autoComplete="tel" inputMode="tel"
                                    value={phone} disabled={phoneSaving} error={phoneError}
                                    onChange={(event) => { setPhone(event.target.value); setPhoneError(''); }} />
                                <div className="accountSettings__actions">
                                    <Button type="submit" busy={phoneSaving}>{phoneSaving ? 'Сохранение…' : 'Сохранить'}</Button>
                                </div>
                            </form>
                        </Card>
                        <PasswordSettings onNotify={setNotification} />
                    </div>
                )}
            </main>
            {emailDialog && <AccountEmailDialog email={email} emailVerified={emailVerified} onClose={() => setEmailDialog(false)}
                onUpdated={(updatedEmail, verified) => {
                    setEmail(updatedEmail);
                    setEmailVerified(verified);
                    if (verified) setNotification({ message: 'Почта подтверждена' });
                }} />}
            <Toast notification={notification} onDismiss={dismissNotification} />
        </div>
    );
};

export default Account;
