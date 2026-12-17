import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { COOPERATION_FORMAT, ENGAGEMENT, WEEKLY_LOAD, namesById } from '../../pages/catalogFormat.js';
import { listCatalogCities } from '../../services/recruitmentApi.js';
import { getAllSkills, getAllSpecialities } from '../../services/studentApi.js';
import { emptyRequestForm, getRecruitmentFormErrors } from '../../utils/recruitmentForm.js';
import { Button, Choice, Field, RadioFields, Stepper } from '../../../design-system/components.jsx';
import { Toast } from '../../../design-system/toast.jsx';
import '../../../design-system/tokens.css';
import CatalogPicker from '../catalogPicker/CatalogPicker.jsx';
import { useCatalog } from '../catalogPicker/useCatalog.js';
import RequestSummary from './requests/RequestSummary.jsx';
import { PAPERWORK_CHOICES } from './requests/requestUtils.js';
import './requestWizard.css';

const STEPS = [
    {
        label: 'Кого ищем',
        title: 'Кого вы ищете',
        description: 'Укажите, сколько студентов нужно, какие специальности и города подходят.',
        fields: ['studentCount', 'cooperationFormat', 'specialityIds', 'cityIds', 'companyName'],
    },
    {
        label: 'Задачи',
        title: 'Задачи и навыки',
        description: 'Расскажите, чем будет заниматься студент и что нужно уметь на старте.',
        fields: ['tasks', 'qualificationRequirements'],
    },
    {
        label: 'Условия',
        title: 'Условия работы',
        description: 'Опишите формат работы, нагрузку и оплату.',
        fields: ['salary', 'paperwork', 'workConditions'],
    },
    {
        label: 'Публикация',
        title: 'Проверка и публикация',
        description: 'Проверьте данные заявки и при необходимости укажите период публикации.',
        fields: ['publishedFrom', 'publishedTo'],
    },
];

function tomorrowAtTen() {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const month = String(tomorrow.getMonth() + 1).padStart(2, '0');
    const day = String(tomorrow.getDate()).padStart(2, '0');
    return `${tomorrow.getFullYear()}-${month}-${day}T10:00`;
}

function includesAll(ids, items) {
    return items.length > 0 && items.every(({ id }) => ids.includes(id));
}
const loadSkills = () => getAllSkills({ throwOnError: true });

export default function RecruitmentRequestWizard({ onSave, onCancel, initialForm, initialStep = 0, mode = 'create' }) {
    const editing = mode !== 'create';
    const editingPublished = mode === 'edit-request';
    const baseId = useId();
    const [form, setForm] = useState(() => initialForm ?? emptyRequestForm());
    const [publicationMode, setPublicationMode] = useState(initialForm?.publishedFrom ? 'scheduled' : 'now');
    const [showPublicationEnd, setShowPublicationEnd] = useState(Boolean(initialForm?.publishedTo));
    const [step, setStep] = useState(initialStep);
    const [furthestStep, setFurthestStep] = useState(editing ? STEPS.length - 1 : 0);
    const [revealed, setRevealed] = useState([]);
    const [focusTarget, setFocusTarget] = useState(editing ? { id: `${baseId}-step` } : null);
    const [saving, setSaving] = useState(null);
    const [notification, setNotification] = useState(null);
    const dismissToast = useCallback(() => setNotification(null), []);
    const savingRef = useRef(false);
    const specialities = useCatalog(getAllSpecialities);
    const cities = useCatalog(listCatalogCities);
    const skills = useCatalog(loadSkills);
    const catalogues = { specialityIds: specialities, cityIds: cities, skillIds: skills };
    const fieldId = (name) => `${baseId}-${name}`;
    const currentStep = STEPS[step];
    const isFinal = step === STEPS.length - 1;
    const effectiveForm = { ...form, publishedFrom: publicationMode === 'now' ? '' : form.publishedFrom };
    const errors = getRecruitmentFormErrors(effectiveForm);
    if (!Object.hasOwn(PAPERWORK_CHOICES, form.paperwork)) {
        errors.paperwork = 'Выберите оформление сотрудничества';
    }
    const titleRequired = includesAll(form.specialityIds, specialities.items);
    const suggestedTitle = titleRequired ? '' : namesById(form.specialityIds, specialities.items).replace(/^—$/, '');
    if (!editingPublished && !Object.hasOwn(COOPERATION_FORMAT, form.cooperationFormat)) {
        errors.cooperationFormat = 'Выберите формат сотрудничества';
    }
    if (titleRequired && !form.companyName.trim()) errors.companyName = 'Введите название заявки';
    if (publicationMode === 'scheduled' && (!editingPublished || form.publishedFrom !== initialForm.publishedFrom)) {
        if (!form.publishedFrom || new Date(form.publishedFrom) <= new Date()) {
            errors.publishedFrom = 'Укажите дату и время в будущем';
        }
    }
    if (form.publishedTo && (!editingPublished || form.publishedTo !== initialForm.publishedTo)
        && new Date(form.publishedTo) <= new Date()) {
        errors.publishedTo = 'Укажите дату окончания в будущем';
    }
    const errorFor = (name) => revealed.includes(name) ? errors[name] : undefined;

    useEffect(() => {
        if (!focusTarget) return;
        const element = document.getElementById(focusTarget.id);
        const target = element?.disabled
            ? element.closest('.requestWizard__picker')?.querySelector('[data-catalog-retry]')
                ?? element.closest('.requestWizard__panel')?.querySelector('.requestWizard__intro h2')
            : element;
        if (!target) return;
        target.focus({ preventScroll: true });
        const { top, bottom } = target.getBoundingClientRect();
        const footer = document.querySelector('.requestWizard__footer');
        if (top < 10 || bottom > window.innerHeight - (footer?.clientHeight ?? 0) - 12) {
            target.scrollIntoView({ block: 'start' });
        }
    }, [focusTarget]);

    function goTo(next, focusField = 'step') {
        setStep(next);
        setFurthestStep((previous) => Math.max(previous, next));
        setFocusTarget({ id: fieldId(focusField) });
    }

    function reveal(names) {
        setRevealed((previous) => [...new Set([...previous, ...names])]);
    }

    function setField(name, value) {
        setForm((previous) => ({
            ...previous, [name]: value,
            ...(!editing && name === 'weeklyLoad' ? { engagement: value ? (value === 'H40_PLUS' ? 'FULL_TIME' : 'PART_TIME') : '' } : {}),
        }));
        if (notification) dismissToast();
    }

    function check(errorMap, fields) {
        const first = fields.find((name) => errorMap[name]);
        if (!first) return true;
        reveal(fields.filter((name) => errorMap[name]));
        goTo(STEPS.findIndex(({ fields: stepFields }) => stepFields.includes(first)), first);
        return false;
    }

    async function save(mode) {
        if (savingRef.current) return;
        const draft = mode === 'draft';
        if (!check(draft ? getRecruitmentFormErrors(effectiveForm, { draft }) : errors, STEPS.flatMap(({ fields }) => fields))) return;

        savingRef.current = true;
        setSaving(mode);
        dismissToast();
        try {
            await onSave(effectiveForm, mode);
        } catch (error) {
            setNotification({
                message: error?.message || (draft ? 'Не удалось сохранить черновик' : editingPublished ? 'Не удалось сохранить заявку' : 'Не удалось опубликовать заявку'),
                tone: 'error',
            });
        } finally {
            savingRef.current = false;
            setSaving(null);
        }
    }

    function handleSubmit(event) {
        event.preventDefault();
        if (savingRef.current) return;
        if (isFinal) {
            void save(editingPublished ? 'update' : 'publish');
        } else if (check(errors, currentStep.fields)) {
            goTo(step + 1);
        }
    }

    function field(name, label, { required, hint, options, placeholder, rows, type = 'text', ...attributes } = {}) {
        return (
            <Field
                id={fieldId(name)}
                name={name}
                label={label}
                required={required}
                hint={hint}
                error={errorFor(name)}
                options={options ? [['', 'Не выбрано'], ...Object.entries(options)] : undefined}
                placeholder={placeholder}
                rows={rows}
                type={options || rows ? undefined : type}
                value={name === 'salary' && form.salary ? Number(form.salary).toLocaleString('ru-RU') : form[name]}
                onChange={(event) => {
                    const value = event.target.value;
                    if (name === 'salary') {
                        const amount = value.replace(/[\s₽]/g, '');
                        if (/^\d*$/.test(amount)) setField(name, amount.replace(/^0+(?=\d)/, ''));
                    } else setField(name, value);
                }}
                onBlur={() => reveal(type === 'datetime-local' ? ['publishedFrom', 'publishedTo'] : [name])}
                {...attributes}
            />
        );
    }

    const updateLabel = saving === 'update' ? 'Сохраняем изменения…' : 'Сохранить изменения';
    const primaryLabel = !isFinal ? 'Продолжить'
        : editingPublished ? updateLabel
        : saving === 'publish' ? 'Отправляем заявку…'
        : publicationMode === 'scheduled' ? 'Запланировать'
        : mode === 'edit-draft' ? 'Сохранить и опубликовать' : 'Опубликовать';

    function picker(name, label, placeholder, { help, anyLabel } = {}) {
        return (
            <CatalogPicker
                className="requestWizard__picker"
                id={fieldId(name)}
                label={label}
                required={Boolean(anyLabel)}
                placeholder={placeholder}
                help={help}
                catalog={catalogues[name]}
                selected={form[name]}
                anyLabel={anyLabel}
                error={errorFor(name)}
                onChange={(value) => setField(name, value)}
            />
        );
    }

    return (
        <div className="requestWizard">
            <form className="requestWizard__panel" noValidate onSubmit={handleSubmit} aria-labelledby={fieldId('step')} aria-busy={Boolean(saving)}>
                <div className="requestWizard__intro">
                    <h2 id={fieldId('step')} tabIndex={-1}>{isFinal && editingPublished ? 'Проверка изменений' : currentStep.title}</h2>
                    <p>{isFinal && editingPublished ? 'Проверьте данные заявки перед сохранением.' : currentStep.description}</p>
                </div>
                <fieldset className="requestWizard__body" disabled={Boolean(saving)} key={step}>
                    {step === 0 && (
                        <>
                            <div className="requestWizard__row">
                                {field('studentCount', 'Сколько студентов нужно', { type: 'number', required: true, min: 1, step: 1,
                                    onStepValue: (value) => setField('studentCount', value),
                                })}
                                {field('cooperationFormat', 'Формат сотрудничества', { options: COOPERATION_FORMAT, required: !editingPublished })}
                            </div>
                            <div className="requestWizard__row requestWizard__row--catalogues">
                                {picker('specialityIds', 'Специальности', 'Найти специальность в списке', {
                                    help: 'Выберите один или несколько вариантов из справочника.',
                                    anyLabel: 'Подходит любая специальность',
                                })}
                                {picker('cityIds', 'Города', 'Найти город в списке', {
                                    help: 'Выберите один или несколько вариантов из справочника.',
                                    anyLabel: 'Подходит любой город',
                                })}
                            </div>
                            {field('companyName', 'Название заявки', {
                                required: titleRequired,
                                maxLength: 255,
                                placeholder: suggestedTitle || 'Например, Стажёр в продуктовую команду',
                                help: titleRequired
                                    ? 'Укажите название для заявки с любой специальностью.'
                                    : 'Необязательно. По умолчанию — выбранные специальности через запятую.',
                            })}
                        </>
                    )}
                    {step === 1 && (
                        <>
                            <div className="requestWizard__row">
                                {field('tasks', 'Задачи', {
                                    required: true, rows: 4, placeholder: 'Например, сверстать страницы по макетам и подключить формы.',
                                })}
                                {field('qualificationRequirements', 'Требования', {
                                    required: true, rows: 4, placeholder: 'Например, уметь работать с макетами в Figma.',
                                })}
                            </div>
                            {picker('skillIds', 'Навыки', 'Поиск навыка')}
                            {field('extraInfo', 'Дополнительная информация', { rows: 2, placeholder: 'Например, нужен ли отклик с портфолио.' })}
                        </>
                    )}
                    {step === 2 && (
                        <>
                            <div className="requestWizard__row">
                                <Choice switchStyle name="paid" checked={form.paid}
                                    onChange={(event) => setField('paid', event.target.checked)}>
                                    С оплатой
                                </Choice>
                                <div className="requestWizard__salary" data-inactive={!form.paid || undefined}>
                                    {field('salary', 'Зарплата, ₽/мес', {
                                        inputMode: 'numeric', autoComplete: 'off', placeholder: '20 000',
                                        help: 'Укажите сумму в рублях. Если она обсуждается, оставьте поле пустым.',
                                        onFocus: () => { if (!form.paid) setField('paid', true); },
                                    })}
                                </div>
                            </div>
                            <RadioFields label="Нагрузка в неделю" name="weeklyLoad" value={form.weeklyLoad}
                                options={[['', 'Не выбрано'], ...Object.entries(WEEKLY_LOAD)]}
                                onChange={(value) => setField('weeklyLoad', value)} />
                            {editing && field('engagement', 'Занятость', { options: ENGAGEMENT })}
                            <RadioFields id={fieldId('paperwork')} label="Оформление сотрудничества" name="paperwork" value={form.paperwork}
                                required error={errorFor('paperwork')}
                                options={Object.entries(PAPERWORK_CHOICES)}
                                onChange={(value) => setField('paperwork', value)} />
                            <div className="requestWizard__row">
                                {field('workConditions', 'Условия работы', {
                                    required: true, rows: 3, placeholder: 'Например, удалённо, с наставником и созвоном раз в неделю.',
                                })}
                                {field('scheduleNote', 'Сроки работы', { rows: 3, placeholder: 'Например, проект на два месяца.' })}
                            </div>
                        </>
                    )}
                    {isFinal && (
                        <>
                            <fieldset className="requestWizard__payment">
                                <legend className="requestWizard__label">{editingPublished ? 'Начало публикации' : 'Когда опубликовать'}</legend>
                                <div className="requestWizard__paymentOptions">
                                    {[['now', editingPublished ? 'Без даты начала' : 'Опубликовать сейчас'],
                                        ['scheduled', editingPublished ? 'Указать дату начала' : 'Запланировать']].map(([value, label]) => (
                                        <Choice key={value} type="radio" name="publicationMode" checked={publicationMode === value}
                                            onChange={() => {
                                                setPublicationMode(value);
                                                if (value === 'scheduled' && !form.publishedFrom) {
                                                    setField('publishedFrom', tomorrowAtTen());
                                                }
                                            }}>
                                            {label}
                                        </Choice>
                                    ))}
                                </div>
                            </fieldset>
                            <div className="requestWizard__row">
                                {publicationMode === 'scheduled' && field('publishedFrom', 'Дата и время публикации', {
                                    type: 'datetime-local', required: true, calendar: true,
                                    hint: `Часовой пояс — ${Intl.DateTimeFormat().resolvedOptions().timeZone}`,
                                })}
                                <div className="requestWizard__publicationEnd">
                                    {showPublicationEnd ? (
                                        <>
                                            {field('publishedTo', 'Окончание публикации', { type: 'datetime-local', calendar: true })}
                                            <Button variant="ghost" onClick={() => {
                                                setField('publishedTo', '');
                                                setShowPublicationEnd(false);
                                                setFocusTarget({ id: fieldId('choose-publication-end') });
                                            }}>
                                                Убрать окончание публикации
                                            </Button>
                                        </>
                                    ) : (
                                        <>
                                            <span className="requestWizard__publicationEndLabel">Окончание публикации</span>
                                            <Button id={fieldId('choose-publication-end')} variant="secondary" onClick={() => {
                                                setShowPublicationEnd(true);
                                                setFocusTarget({ id: fieldId('publishedTo') });
                                            }}>
                                                Выбрать окончание публикации
                                            </Button>
                                            <p className="ds-field-note">Без даты заявка действует бессрочно.</p>
                                        </>
                                    )}
                                </div>
                            </div>
                            <RequestSummary form={form} specialities={specialities.items}
                                cities={cities.items} skills={skills.items} onEdit={goTo} />
                        </>
                    )}
                </fieldset>

                <div className="requestWizard__footer">
                    <Stepper
                        current={step}
                        maxReachable={furthestStep}
                        steps={STEPS.map(({ label }) => label)}
                        disabled={Boolean(saving)}
                        onChange={goTo}
                    />
                    <div className="requestWizard__footerBar">
                        <div className="requestWizard__footerActions">
                            {editingPublished && !isFinal && (
                                <Button variant="outline" onClick={() => void save('update')} disabled={Boolean(saving)} busy={saving === 'update'}>
                                    {updateLabel}
                                </Button>
                            )}
                            {!editingPublished && (
                                <Button variant="outline" onClick={() => void save('draft')} disabled={Boolean(saving)} busy={saving === 'draft'}>
                                    {saving === 'draft' ? 'Сохраняем черновик…' : 'Сохранить черновик'}
                                </Button>
                            )}
                            {onCancel && <Button variant="ghost" disabled={Boolean(saving)} onClick={onCancel}>Отмена</Button>}
                        </div>
                        <div className="requestWizard__navigation">
                            {step > 0 && (
                                <Button variant="secondary" onClick={() => goTo(step - 1)} disabled={Boolean(saving)}>
                                    Назад
                                </Button>
                            )}
                            <Button type="submit" disabled={Boolean(saving)} busy={isFinal && (saving === 'publish' || saving === 'update')}>
                                {primaryLabel}
                            </Button>
                        </div>
                    </div>
                </div>
            </form>
            <Toast notification={notification} onDismiss={dismissToast} />
        </div>
    );
}
