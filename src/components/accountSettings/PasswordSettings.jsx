import { useId, useRef, useState } from 'react';
import { Button, Card, Field, MessageDialog } from '../../../design-system/components.jsx';
import { changePassword } from '../../services/authApi.js';
import './accountSettings.css';

export default function PasswordSettings({ onNotify }) {
    const formId = useId();
    const triggerRef = useRef(null);
    const [open, setOpen] = useState(false);
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);

    function closeDialog() {
        setOpen(false);
        setCurrentPassword('');
        setNewPassword('');
        setError('');
    }

    async function handleSubmit(event) {
        event.preventDefault();
        if (saving) return;
        setError('');
        if (!currentPassword || !newPassword) {
            setError('Заполните текущий и новый пароль');
            return;
        }
        setSaving(true);
        try {
            await changePassword(currentPassword, newPassword);
            closeDialog();
            onNotify({ message: 'Пароль изменён' });
        } catch (err) {
            setError(err?.message || 'Не удалось сменить пароль');
        } finally {
            setSaving(false);
        }
    }

    return (
        <Card as="section" className="partnerSettings__panel accountSettings__form accountSettings__passwordPanel">
            <h2>Смена пароля</h2>
            <Field label="Пароль скрыт" hideLabel value="********" readOnly hint="" autoComplete="off" tabIndex={-1}
                action={<Button ref={triggerRef} variant="secondary" onClick={() => setOpen(true)}>Изменить пароль</Button>} />
            <MessageDialog open={open} title="Изменить пароль" dismissLabel="Отмена" onDismiss={closeDialog}
                dismissDisabled={saving} returnFocusRef={triggerRef} content={open && (
                    <form id={formId} className="ds-message-dialog__field accountSettings__passwordFields" onSubmit={handleSubmit} noValidate>
                        <Field id="account-current-password" label="Текущий пароль" type="password" passwordToggle
                            autoComplete="current-password" value={currentPassword} disabled={saving}
                            onChange={(event) => setCurrentPassword(event.target.value)} />
                        <Field id="account-new-password" label="Новый пароль" type="password" passwordToggle
                            autoComplete="new-password" value={newPassword} disabled={saving}
                            onChange={(event) => setNewPassword(event.target.value)} />
                        {error && <p className="ds-message-dialog__error" role="alert">{error}</p>}
                    </form>
                )}>
                <Button type="submit" form={formId} busy={saving}>Сменить пароль</Button>
            </MessageDialog>
        </Card>
    );
}
