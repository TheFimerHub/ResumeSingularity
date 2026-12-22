import { useEffect, useRef, useState } from 'react';
import partnerAvatar from '../../assets/icons/partner-avatar.svg';
import partnerUpload from '../../assets/icons/partner-upload.svg';
import PartnerEmailDialog from './PartnerEmailDialog.jsx';
import { fetchAuthMe } from '../../services/authApi.js';
import { patchRecruiter, uploadRecruiterPhoto } from '../../services/accountApi.js';
import { filterCityNames, getRecruiterMe } from '../../services/getApi.js';
import { getImageUrl } from '../../config/api.js';
import { formatRuPhoneInput, normalizePhoneNumber } from '../../utils/registrationIdentity.js';
import CitySelect from '../resumeCreator/StepForm/CitySelect/CitySelect.jsx';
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
    const [accountEmail, setAccountEmail] = useState(profile?.email || '');
    const [emailVerified, setEmailVerified] = useState(false);
    useEffect(() => {
        let cancelled = false;
        fetchAuthMe().then((me) => {
            if (cancelled) return;
            setAccountEmail(me.email || profile?.email || '');
            setEmailVerified(me.emailVerified === true);
        }).catch(() => {});
        return () => { cancelled = true; };
    }, [profile?.email]);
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
    const [error, setError] = useState('');
    const [saved, setSaved] = useState(false);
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
        // Сообщение об успехе относится только к последнему сохранению.
        if (saved) setSaved(false);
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
            setError('');
            setSaved(false);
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
            setSaved(false);
            setError('Нет изменений для сохранения');
            return;
        }

        setSaving(true);
        setError('');
        setSaved(false);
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
            setSaved(true);
            await onSaved?.();
            window.dispatchEvent(new Event('resume:profile-updated'));
        } catch (err) {
            setError(err?.message || 'Не удалось сохранить');
        } finally {
            setSaving(false);
        }
    };

    const handlePhotoChange = (event) => {
        const file = event.target.files?.[0] || null;
        setPhotoFile(file);
        if (saved) setSaved(false);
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
        setError('');
        setSaved(false);
        if (photoInputRef.current) photoInputRef.current.value = '';
    }

    function field(key, label, value, setter, attributes = {}) {
        return (
            <label className="partnerSettings__field" htmlFor={`recruiter-${key}`}>
                <span>{label}</span>
                <div className={key === 'telegramUsername' ? 'partnerSettings__telegram' : undefined}>
                    {key === 'telegramUsername' && <span aria-hidden="true">@</span>}
                <input id={`recruiter-${key}`} value={key === 'telegramUsername' ? value.replace(/^@/, '') : value}
                    data-empty={!value.replace(/^@/, '').trim()}
                    onChange={(event) => { setter(event.target.value); clearFieldError(key); }}
                    aria-invalid={Boolean(fieldErrors[key])}
                    aria-describedby={fieldErrors[key] ? `recruiter-${key}-error` : undefined}
                    {...attributes} />
                </div>
                {fieldErrors[key] && <span className="partnerSettings__error" id={`recruiter-${key}-error`}>{fieldErrors[key]}</span>}
            </label>
        );
    }

    return (
        <div className="partnerSettings">
            <h1>Настройки аккаунта</h1>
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
                {error && <p className="partnerSettings__error" role="alert">{error}</p>}
                {saved && <p className="partnerSettings__success" role="status">Изменения сохранены</p>}
                <div className="partnerSettings__layout">
                    <fieldset disabled={saving} className="partnerSettings__editor">
                        <section className="partnerSettings__panel">
                            <h2>Данные профиля</h2>
                            <div className="partnerSettings__grid">
                                {field('lastName', 'Фамилия', lastName, setLastName, { autoComplete: 'family-name', maxLength: 50 })}
                                {field('companyName', 'Название организации', companyName, setCompanyName, { autoComplete: 'organization', maxLength: COMPANY_MAX })}
                                {field('firstName', 'Имя', firstName, setFirstName, { autoComplete: 'given-name', maxLength: 50 })}
                                <label className="partnerSettings__field"><span>Ваша должность / роль</span>
                                    <input disabled value="" placeholder="Должность" />
                                </label>
                                {field('middleName', 'Отчество', middleName, setMiddleName, { autoComplete: 'additional-name', maxLength: 50 })}
                                <div className="partnerSettings__field">
                                    <label htmlFor="recruiter-city">Город</label>
                                    <CitySelect id="recruiter-city" value={city} options={cityOptions}
                                        placeholder="Выберите город" onChange={(value) => { setCity(value); clearFieldError('city'); }} />
                                    {fieldErrors.city && <span className="partnerSettings__error">{fieldErrors.city}</span>}
                                </div>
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
                                <div className="partnerSettings__field">
                                    <label htmlFor="partner-email">Электронная почта {emailVerified && <span className="partnerSettings__verified">Подтверждена</span>}</label>
                                    <input id="partner-email" type="email" value={accountEmail} readOnly />
                                </div>
                                <button type="button" className="partnerSettings__button" onClick={() => setEmailDialog(true)}>Изменить почту</button>
                            </div>
                            <div className="partnerSettings__grid">
                                {field('phoneNumber', 'Телефон', phoneNumber, (value) => setPhoneNumber(formatRuPhoneInput(value)), {
                                    type: 'tel', inputMode: 'tel', autoComplete: 'tel', placeholder: '+7 (900) 000-00-00',
                                })}
                                {field('telegramUsername', 'Имя пользователя в Telegram', telegramUsername,
                                    (value) => setTelegramUsername(sanitizeTelegram(value)), { placeholder: 'username', autoComplete: 'off' })}
                            </div>
                            <fieldset className="partnerSettings__unavailable" disabled>
                                <legend>Выберите предпочтительный способ связи</legend>
                                <div className="partnerSettings__contactChoices">
                                    {['Телефон', 'Почта', 'Телеграм'].map((label) => (
                                        <label key={label}><input type="radio" name="contactPreference" />{label}</label>
                                    ))}
                                </div>
                                <input aria-label="Другой способ связи" placeholder="Другое (указать)" />
                                <label className="partnerSettings__field"><span>Удобное время для связи</span>
                                    <input placeholder="Например, по будням с 10:00 до 18:00 МСК" />
                                </label>
                            </fieldset>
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
            {emailDialog && <PartnerEmailDialog email={accountEmail} onClose={() => setEmailDialog(false)}
                onUpdated={(email, verified) => { setAccountEmail(email); setEmailVerified(verified); }} />}
        </div>
    );
};

export default RecruiterProfile;
