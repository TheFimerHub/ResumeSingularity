import { useCallback, useEffect, useRef, useState } from 'react';
import { Toast } from '../../../design-system/toast.jsx';
import PasswordSettings from '../accountSettings/PasswordSettings.jsx';
import { Button, Field, RadioFields } from '../../../design-system/components.jsx';
import partnerAvatar from '../../assets/icons/partner-avatar.svg';
import partnerUpload from '../../assets/icons/partner-upload.svg';
import AccountEmailDialog from '../accountSettings/AccountEmailDialog.jsx';
import { fetchAuthMe } from '../../services/authApi.js';
import { patchRecruiter, uploadRecruiterPhoto } from '../../services/accountApi.js';
import { filterCityNames, getRecruiterMe } from '../../services/getApi.js';
import { getImageUrl } from '../../config/api.js';
import { formatRuPhoneInput, normalizePhoneNumber } from '../../utils/registrationIdentity.js';
import '../studentProfileResume/studentProfileResume.css';
import './recruiterProfile.css';

const sameText = (left, right) => String(left ?? '').trim() === String(right ?? '').trim();

const NAME_RE = /^[a-zA-Zа-яёА-ЯЁ']+(?:[ -][a-zA-Zа-яёА-ЯЁ']+)*$/;
const TG_RE = /^@?[a-zA-Z0-9_]{5,32}$/;
const TG_NAME_MAX = 32;
const COMPANY_MAX = 255;
const PHOTO_TYPES = ['image/jpeg', 'image/png'];
const PHOTO_MAX_BYTES = 4 * 1024 * 1024;

const sanitizeTelegram = (raw) => {
    const value = String(raw ?? '').replace(/[^a-zA-Z0-9_@]/g, '');
    const name = value.replace(/@/g, '').slice(0, TG_NAME_MAX);
    return value.startsWith('@') || name ? `@${name}` : '';
};

/** Формат проверяем только у изменённого поля: при регистрации ФИО проверялось лишь на пустоту. */
const nameError = (value, saved, label, required) => {
    const text = String(value ?? '').trim();
    if (!text) return required ? `Укажите ${label}` : '';
    if (sameText(value, saved)) return '';
    if (text.length < 2 || text.length > 50) return 'От 2 до 50 символов';
    if (!NAME_RE.test(text)) return 'Только буквы, пробел, дефис и апостроф';
    return '';
};

/** Маска оставляет «+7» и «@» в пустом поле — это не ввод. */
const hasPhoneDigits = (value) => String(value ?? '').replace(/\D/g, '').length > 1;
const hasTelegramName = (value) => String(value ?? '').replace(/@/g, '').trim().length > 0;

const photoError = (file) => {
    if (!file) return '';
    if (!PHOTO_TYPES.includes(file.type)) return 'Только JPG или PNG';
    if (file.size > PHOTO_MAX_BYTES) return 'Файл больше 4 МБ';
    return '';
};

const RecruiterProfile = ({ profile, onSaved, onDirtyChange }) => {
    const [emailDialog, setEmailDialog] = useState(false);
    const [accountEmail, setAccountEmail] = useState('');
    const [accountEmailLoaded, setAccountEmailLoaded] = useState(false);
    const [accountEmailError, setAccountEmailError] = useState('');
    const [emailVerified, setEmailVerified] = useState(false);
    useEffect(() => {
        let cancelled = false;
        fetchAuthMe().then((me) => {
            if (cancelled) return;
            setAccountEmail(me.email || '');
            setEmailVerified(me.emailVerified === true);
            setAccountEmailLoaded(true);
            setAccountEmailError('');
        }).catch(() => {
            if (!cancelled) setAccountEmailError('Не удалось загрузить почту аккаунта');
        });
        return () => { cancelled = true; };
    }, [profile?.id]);
    const [open, setOpen] = useState(true);
    const [photoPreview, setPhotoPreview] = useState('');
    const [firstName, setFirstName] = useState(profile?.firstName || '');
    const [lastName, setLastName] = useState(profile?.lastName || '');
    const [middleName, setMiddleName] = useState(profile?.middleName || '');
    const [companyName, setCompanyName] = useState(profile?.companyName || '');
    const [city, setCity] = useState(profile?.city || '');
    const [phoneNumber, setPhoneNumber] = useState(() => formatRuPhoneInput(profile?.phoneNumber || ''));
    const [cityOptions, setCityOptions] = useState([]);
    const photoInputRef = useRef(null);
    const [telegramUsername, setTelegramUsername] = useState(profile?.telegramUsername || '');
    const [photoFile, setPhotoFile] = useState(null);
    const [saving, setSaving] = useState(false);
    const [notification, setNotification] = useState(null);
    const dismissNotification = useCallback(() => setNotification(null), []);
    const [fieldErrors, setFieldErrors] = useState({});
    const focusErrorRef = useRef(false);

    useEffect(() => {
        setFirstName(profile?.firstName || '');
        setLastName(profile?.lastName || '');
        setMiddleName(profile?.middleName || '');
        setCompanyName(profile?.companyName || '');
        setCity(profile?.city || '');
        setPhoneNumber(formatRuPhoneInput(profile?.phoneNumber || ''));
        setTelegramUsername(profile?.telegramUsername || '');
        setPhotoFile(null);
        setFieldErrors({});
    }, [profile]);

    useEffect(() => {
        if (!focusErrorRef.current || !open) return;
        focusErrorRef.current = false;
        const firstKey = Object.keys(fieldErrors)[0];
        if (firstKey) document.getElementById(`recruiter-${firstKey}`)?.focus();
    }, [fieldErrors, open]);

    useEffect(() => {
        let cancelled = false;
        filterCityNames()
            .then((names) => {
                if (!cancelled) setCityOptions(names);
            })
            .catch(() => {
                if (!cancelled) setCityOptions([]);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    const clearFieldError = (key) => {
        setFieldErrors((prev) => {
            if (!prev[key]) return prev;
            const next = { ...prev };
            delete next[key];
            return next;
        });
    };

    const validate = () => {
        const company = companyName.trim();
        const telegram = telegramUsername.trim();
        const errors = {
            photo: photoError(photoFile),
            firstName: nameError(firstName, profile?.firstName, 'имя', true),
            lastName: nameError(lastName, profile?.lastName, 'фамилию', true),
            middleName: nameError(middleName, profile?.middleName, 'отчество', false),
            companyName: !sameText(companyName, profile?.companyName) && company.length > COMPANY_MAX
                    ? `Не длиннее ${COMPANY_MAX} символов`
                    : '',
            city: city.trim() ? '' : 'Выберите город',
            phoneNumber: hasPhoneDigits(phoneNumber) && !normalizePhoneNumber(phoneNumber)
                ? 'Формат +79991234567'
                : '',
            telegramUsername: hasTelegramName(telegram) && !TG_RE.test(telegram)
                ? 'От 5 до 32 символов: латиница, цифры, _'
                : '',
        };
        return Object.fromEntries(Object.entries(errors).filter(([, message]) => message));
    };

    const handleSave = async () => {
        const errors = validate();
        setFieldErrors(errors);
        if (Object.keys(errors).length > 0) {
            focusErrorRef.current = true;
            setOpen(true);
            setNotification(null);
            return;
        }

        const body = {};
        if (!sameText(firstName, profile?.firstName) && firstName.trim()) body.firstName = firstName.trim();
        if (!sameText(lastName, profile?.lastName) && lastName.trim()) body.lastName = lastName.trim();
        // Необязательные поля можно очистить: пустое значение тоже является изменением.
        if (!sameText(middleName, profile?.middleName)) body.middleName = middleName.trim();
        if (!sameText(companyName, profile?.companyName)) body.companyName = companyName.trim() || null;
        if (!sameText(city, profile?.city) && city.trim()) body.city = city.trim();
        const savedPhone = formatRuPhoneInput(profile?.phoneNumber || '');
        if (!sameText(phoneNumber, savedPhone)) {
            body.phoneNumber = hasPhoneDigits(phoneNumber) ? normalizePhoneNumber(phoneNumber) : '';
        }
        if (!sameText(telegramUsername, profile?.telegramUsername)) {
            body.telegramUsername = telegramUsername.trim();
        }

        if (Object.keys(body).length === 0 && !photoFile) {
            setNotification({ message: 'Нет изменений для сохранения', tone: 'error' });
            return;
        }

        setSaving(true);
        setNotification(null);
        try {
            if (Object.keys(body).length > 0) {
                await patchRecruiter(profile.id, body);
                if (body.companyName === null) {
                    const updated = await getRecruiterMe();
                    if (updated?.companyName?.trim()) {
                        throw new Error('Сервер пока не поддерживает удаление названия компании. Нужно добавить очистку companyName на бэкенде.');
                    }
                }
            }
            if (photoFile) {
                await uploadRecruiterPhoto(profile.id, photoFile);
            }
            await onSaved?.();
            setNotification({ message: 'Изменения сохранены' });
            window.dispatchEvent(new Event('resume:profile-updated'));
        } catch (err) {
            setNotification({ message: err?.message || 'Не удалось сохранить', tone: 'error' });
        } finally {
            setSaving(false);
        }
    };

    const handlePhotoChange = (event) => {
        const file = event.target.files?.[0] || null;
        setPhotoFile(file);
        const message = photoError(file);
        setFieldErrors((prev) => {
            const next = { ...prev };
            if (message) next.photo = message;
            else delete next.photo;
            return next;
        });
    };

    const photoUrl = photoPreview || (profile?.imagePath ? getImageUrl(profile.imagePath) : '');
    const fullName = [lastName, firstName, middleName].filter(Boolean).join(' ');
    const dirty = Boolean(photoFile) || [
        [firstName, profile?.firstName], [lastName, profile?.lastName],
        [middleName, profile?.middleName], [companyName, profile?.companyName],
        [city, profile?.city], [phoneNumber, formatRuPhoneInput(profile?.phoneNumber || '')],
        [telegramUsername, profile?.telegramUsername],
    ].some(([value, initial]) => !sameText(value, initial));

    useEffect(() => {
        if (!photoFile || photoError(photoFile)) {
            setPhotoPreview('');
            return;
        }
        const url = URL.createObjectURL(photoFile);
        setPhotoPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [photoFile]);

    useEffect(() => {
        onDirtyChange?.(dirty);
        return () => onDirtyChange?.(false);
    }, [dirty, onDirtyChange]);

    useEffect(() => {
        if (!dirty) return;
        const warn = (event) => { event.preventDefault(); event.returnValue = ''; };
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [dirty]);

    function reset() {
        setFirstName(profile?.firstName || '');
        setLastName(profile?.lastName || '');
        setMiddleName(profile?.middleName || '');
        setCompanyName(profile?.companyName || '');
        setCity(profile?.city || '');
        setPhoneNumber(formatRuPhoneInput(profile?.phoneNumber || ''));
        setTelegramUsername(profile?.telegramUsername || '');
        setPhotoFile(null);
        setFieldErrors({});
        setNotification(null);
        if (photoInputRef.current) photoInputRef.current.value = '';
    }

    function field(key, label, value, setter, attributes = {}) {
        const telegram = key === 'telegramUsername';
        return (
            <Field id={`recruiter-${key}`} label={label} value={telegram ? value.replace(/^@/, '') : value}
                prefix={telegram ? '@' : undefined} error={fieldErrors[key]}
                onChange={(event) => { setter(event.target.value); clearFieldError(key); }} {...attributes} />
        );
    }

    return (
        <div className="partnerSettings" data-ds-theme data-role="employer">
            <div className="partnerSettings__heading"><h1>Мой аккаунт</h1></div>
            <form noValidate onSubmit={(event) => { event.preventDefault(); if (!saving) void handleSave(); }}>
                {dirty && (
                    <div className="partnerSettings__saveBar">
                        <p>Вы внесли изменения. Сохраните их, чтобы они не пропали.</p>
                        <div>
                            <button type="button" className="partnerSettings__button" disabled={saving} onClick={reset}>Отмена</button>
                            <button type="submit" className="partnerSettings__button partnerSettings__button--primary" disabled={saving}>
                                {saving ? 'Сохраняем…' : 'Сохранить'}
                            </button>
                        </div>
                    </div>
                )}
                <div className="partnerSettings__layout">
                    <fieldset disabled={saving} className="partnerSettings__editor">
                        <section className="partnerSettings__panel">
                            <h2>Данные профиля</h2>
                            <div className="partnerSettings__grid">
                                {field('lastName', 'Фамилия', lastName, setLastName, { autoComplete: 'family-name', maxLength: 50 })}
                                {field('companyName', 'Название организации', companyName, setCompanyName, { autoComplete: 'organization', maxLength: COMPANY_MAX })}
                                {field('firstName', 'Имя', firstName, setFirstName, { autoComplete: 'given-name', maxLength: 50 })}
                                <Field label="Ваша должность / роль" disabled value="" placeholder="Должность" />
                                {field('middleName', 'Отчество', middleName, setMiddleName, { autoComplete: 'additional-name', maxLength: 50 })}
                                <Field id="recruiter-city" label="Город" value={city} error={fieldErrors.city}
                                    options={[[ '', 'Выберите город'], ...[...new Set([city, ...cityOptions].filter(Boolean))].map((name) => [name, name])]}
                                    onChange={(event) => { setCity(event.target.value); clearFieldError('city'); }} />
                            </div>
                            {photoUrl ? <div className="partnerSettings__photo">
                                <div className="partnerSettings__avatar">
                                    {photoUrl ? <img src={photoUrl} alt="Ваше фото" /> : <img src={partnerAvatar} alt="" />}
                                </div>
                                <div><p>Ваша фотография</p><span>{photoFile?.name || 'JPG или PNG, до 4 МБ'}</span></div>
                                <button id="recruiter-photo" type="button" className="partnerSettings__button partnerSettings__button--white" onClick={() => photoInputRef.current?.click()}>
                                    {photoUrl ? 'Загрузить другое' : 'Загрузить фото'}
                                </button>
                            </div> : <div className="partnerSettings__emptyPhoto">
                                <span>Ваша фотография</span>
                                <button id="recruiter-photo" type="button" className="partnerSettings__dropzone"
                                    onClick={() => photoInputRef.current?.click()}>
                                    <img src={partnerUpload} width={56} height={48} alt="" />
                                    <span>Загрузите логотип компании или свою фотографию</span>
                                    <span>формат jpeg/png, не более 4 МБ</span>
                                </button>
                            </div>}
                            <input ref={photoInputRef} type="file" accept="image/jpeg,image/png" hidden onChange={handlePhotoChange} />
                            {fieldErrors.photo && <p className="partnerSettings__error">{fieldErrors.photo}</p>}
                        </section>
                        <section className="partnerSettings__panel">
                            <h2>Контактные данные <span>(для менеджеров)</span></h2>
                            <div className="partnerSettings__email">
                                <Field id="partner-email" label={<span>Почта аккаунта {emailVerified && <span className="partnerSettings__verified">Подтверждена</span>}</span>}
                                    type="email" value={accountEmail} readOnly error={accountEmailError} hint="Используется для входа и восстановления доступа"
                                    action={<Button variant="secondary" disabled={!accountEmailLoaded} onClick={() => setEmailDialog(true)}>
                                        {accountEmail && !emailVerified ? 'Подтвердить почту' : 'Изменить почту'}
                                    </Button>} />
                            </div>
                            <div className="partnerSettings__grid">
                                {field('phoneNumber', 'Телефон', phoneNumber, (value) => setPhoneNumber(formatRuPhoneInput(value)), {
                                    type: 'tel', inputMode: 'tel', autoComplete: 'tel', placeholder: '+7 (900) 000-00-00',
                                })}
                                {field('telegramUsername', 'Имя пользователя в Telegram', telegramUsername,
                                    (value) => setTelegramUsername(sanitizeTelegram(value)), { placeholder: 'username', autoComplete: 'off' })}
                            </div>
                            <div className="partnerSettings__unavailable">
                                <RadioFields label="Выберите предпочтительный способ связи" name="contactPreference" value="" disabled
                                    options={[[ 'phone', 'Телефон'], ['email', 'Почта'], ['telegram', 'Телеграм']]} />
                                <Field label="Другой способ связи" placeholder="Другое (указать)" hideLabel disabled />
                                <Field label="Удобное время для связи" placeholder="Например, по будням с 10:00 до 18:00 МСК" disabled />
                            </div>
                        </section>
                    </fieldset>
                    <aside className="partnerSettings__panel partnerSettings__preview">
                        <h2>Карточка работодателя</h2>
                        <div className="partnerSettings__card">
                            <div className="partnerSettings__cardHead">
                                <div className="partnerSettings__avatar">
                                    {photoUrl ? <img src={photoUrl} alt="" /> : <img src={partnerAvatar} alt="" />}
                                </div>
                                <div><p>{companyName.trim() || fullName || 'Работодатель'}</p><span>{city || 'Город не указан'}</span></div>
                            </div>
                            <dl><dt>ФИО</dt><dd>{fullName || 'Не указано'}</dd>
                                <dt className="partnerSettings__future">Удобное время для связи</dt><dd className="partnerSettings__future">Не указано</dd>
                            </dl>
                        </div>
                        <p className="partnerSettings__hint">Если не указано название компании, на карточке будет отображаться ФИО.</p>
                    </aside>
                </div>
            </form>
            <div className="partnerSettings__layout accountSettings__passwordRow">
                <PasswordSettings onNotify={setNotification} />
            </div>
            {emailDialog && <AccountEmailDialog email={accountEmail} emailVerified={emailVerified} onClose={() => setEmailDialog(false)}
                onUpdated={(email, verified) => {
                    setAccountEmail(email);
                    setEmailVerified(verified);
                    if (verified) setNotification({ message: 'Почта подтверждена' });
                }} />}
            <Toast notification={notification} onDismiss={dismissNotification} />
        </div>
    );
};

export default RecruiterProfile;
