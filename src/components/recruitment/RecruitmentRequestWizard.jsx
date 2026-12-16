import { useEffect, useId, useRef, useState } from 'react';
import { COOPERATION_FORMAT, ENGAGEMENT, WEEKLY_LOAD, namesById } from '../../pages/catalogFormat.js';
import { listCatalogCities } from '../../services/recruitmentApi.js';
import { getAllSkills, getAllSpecialities } from '../../services/studentApi.js';
import { emptyRequestForm, getRecruitmentFormErrors } from '../../utils/recruitmentForm.js';
import { Button, Card, Choice, Field, RadioFields, Stepper, Tag, TagSearch } from '../../../design-system/components.jsx';
import '../../../design-system/tokens.css';
import { Icon } from '../../../design-system/icons/index.jsx';
import './requestWizard.css';

const STEPS = [
    {
        label: 'Кого ищем',
        title: 'Кого вы ищете',
        description: 'Укажите, сколько студентов нужно, какие специальности и города подходят.',
        fields: ['studentCount', 'cooperationFormat', 'specialityIds', 'cityIds', 'title'],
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
        fields: ['salary', 'workConditions'],
    },
    {
        label: 'Публикация',
        title: 'Проверка и публикация',
        description: 'Проверьте данные заявки и при необходимости укажите период публикации.',
        fields: ['publishedFrom', 'publishedTo'],
    },
];

const PAPERWORK_CHOICES = { SELF_EMPLOYED: 'Самозанятость / ИП', LABOR_CODE: 'Трудовой договор', OTHER: 'Другое' };
const INITIAL_OPTIONS = 5;
const ANY_SPECIALITY = 'Любая специальность';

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
const SALARY_FORMAT = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 });
const loadSkills = () => getAllSkills({ throwOnError: true });

function useCatalog(load) {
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

function CatalogPicker({ id, label, required, placeholder, catalog, selected, error, onChange, anyLabel }) {
    const [query, setQuery] = useState('');
    const [limit, setLimit] = useState(INITIAL_OPTIONS);
    const { items, status, retry } = catalog;
    const searchInput = useRef(null);
    const search = query.trim().toLocaleLowerCase('ru');
    const results = items.filter(({ id: itemId, name }) =>
        !selected.includes(itemId) && name.toLocaleLowerCase('ru').includes(search),
    );
    const allSelected = Boolean(anyLabel) && includesAll(selected, items);
    const selectedItems = allSelected ? [] : items.filter(({ id: itemId }) => selected.includes(itemId));

    function toggleAll() {
        onChange(allSelected ? [] : items.map(({ id }) => id));
        setQuery('');
        setLimit(INITIAL_OPTIONS);
    }

    function toggle(itemId) {
        const removing = selected.includes(itemId);
        onChange(removing ? selected.filter((value) => value !== itemId) : [...selected, itemId]);
        if (!removing) {
            setQuery('');
            setLimit(INITIAL_OPTIONS);
        }
        searchInput.current?.focus();
    }

    return (
        <div className="requestWizard__field requestWizard__picker" tabIndex={-1}>
            <label className="requestWizard__label" id={`${id}-label`} htmlFor={id}>
                {label}{required && <span className="requestWizard__required" aria-hidden="true"> *</span>}
            </label>
            <TagSearch
                ref={searchInput}
                id={id}
                value={query}
                placeholder={placeholder}
                disabled={status !== 'ready' || items.length === 0}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? `${id}-error` : undefined}
                onChange={(event) => {
                    setQuery(event.target.value);
                    setLimit(INITIAL_OPTIONS);
                }}
                onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.preventDefault();
                }}
            >
                {selectedItems.map((item) => (
                    <Tag key={item.id} onRemove={() => toggle(item.id)}>{item.name}</Tag>
                ))}
            </TagSearch>
            {error && <p className="requestWizard__error" id={`${id}-error`}>{error}</p>}
            {status === 'loading' && <p className="requestWizard__hint" role="status">Загружаем варианты…</p>}
            {status !== 'loading' && items.length === 0 && (
                <div className="requestWizard__pickerMessage" role="status">
                    <p className="requestWizard__hint">
                        {status === 'error' ? 'Не удалось загрузить варианты.' : 'В справочнике пока нет вариантов.'}
                    </p>
                    <Button variant="ghost" onClick={retry}>Повторить</Button>
                </div>
            )}
            {items.length > 0 && results.length === 0 && search && (
                <p className="requestWizard__hint" role="status">Ничего не найдено. Попробуйте другой запрос.</p>
            )}
            {anyLabel && status === 'ready' && items.length > 0 && (
                <Choice checked={allSelected} onChange={toggleAll}>{anyLabel}</Choice>
            )}
            {results.length > 0 && (
                <div className="requestWizard__chips" role="group" aria-labelledby={`${id}-label`}>
                    {results.slice(0, limit).map((item) => (
                        <Tag key={item.id} onClick={() => toggle(item.id)}>{item.name}</Tag>
                    ))}
                </div>
            )}
            {limit < results.length && (
                <Button variant="ghost" className="requestWizard__more" onClick={() => setLimit(limit + 15)}>
                    Показать ещё
                </Button>
            )}
        </div>
    );
}

function selectionLabel(ids, catalogue, anyLabel) {
    if (includesAll(ids, catalogue)) return anyLabel;
    return namesById(ids, catalogue);
}

function Review({ form, catalogues, onEdit }) {
    const title = form.title.trim()
        ? form.title.trim() : selectionLabel(form.specialityIds, catalogues.specialityIds.items, ANY_SPECIALITY);
    const salary = form.paid && form.salary ? `${SALARY_FORMAT.format(Number(form.salary))}/мес` : '';
    const facts = [
        ['Формат', COOPERATION_FORMAT[form.cooperationFormat]],
        ['Город', selectionLabel(form.cityIds, catalogues.cityIds.items, 'Любой город')],
        ['Мест для студентов', form.studentCount],
    ];
    const conditions = [
        ['Нагрузка', WEEKLY_LOAD[form.weeklyLoad]],
        ['Занятость', ENGAGEMENT[form.engagement]],
        ['Оформление сотрудничества', PAPERWORK_CHOICES[form.paperwork]],
    ].filter(([, value]) => value);
    const skills = form.skillIds.length ? namesById(form.skillIds, catalogues.skillIds.items) : '';
    const sections = [
        { title: 'Задачи и требования', editLabel: 'Задачи', step: 1, content: [
            ['Задачи', form.tasks], ['Требования', form.qualificationRequirements],
            ['Навыки', skills], ['Дополнительная информация', form.extraInfo],
        ] },
        { title: 'Условия работы', editLabel: 'Условия', step: 2, content: [
            ['Условия', form.workConditions], ['Сроки работы', form.scheduleNote],
        ] },
    ];

    function editButton(step, label) {
        return (
            <Button variant="ghost" onClick={() => onEdit(step)} aria-label={`Изменить раздел «${label}»`}>
                <Icon name="edit" source="product" size={16} />Изменить
            </Button>
        );
    }

    return (
        <Card className="requestWizard__vacancy">
            <header className="requestWizard__vacancySection">
                <div className="requestWizard__vacancyHeading">
                    <h3>{title}</h3>
                    {editButton(0, 'Кого ищем')}
                </div>
                {salary && <p className="requestWizard__vacancySalary">{salary}</p>}
                <dl className="requestWizard__vacancyFacts">
                    {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
                </dl>
            </header>
            {sections.map(({ title: heading, editLabel, step, content }) => (
                <section key={heading} className="requestWizard__vacancySection">
                    <div className="requestWizard__vacancyHeading">
                        <h4>{heading}</h4>
                        {editButton(step, editLabel)}
                    </div>
                    {step === 2 && conditions.length > 0 && (
                        <dl className="requestWizard__vacancyFacts">
                            {conditions.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
                        </dl>
                    )}
                    <dl className="requestWizard__vacancyDetails">
                        {content.filter(([, value]) => value.trim()).map(([label, value]) => (
                            <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
                        ))}
                    </dl>
                </section>
            ))}
        </Card>
    );
}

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
    const [submitError, setSubmitError] = useState('');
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
    const titleRequired = includesAll(form.specialityIds, specialities.items);
    const suggestedTitle = titleRequired ? '' : namesById(form.specialityIds, specialities.items).replace(/^—$/, '');
    if (!editingPublished && !Object.hasOwn(COOPERATION_FORMAT, form.cooperationFormat)) {
        errors.cooperationFormat = 'Выберите формат сотрудничества';
    }
    if (titleRequired && !form.title.trim()) errors.title = 'Введите название заявки';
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
        const target = element?.disabled ? element.closest('.requestWizard__field') : element;
        if (!target) return;
        target.focus({ preventScroll: true });
        const { top, bottom } = target.getBoundingClientRect();
        const header = document.querySelector('.requestsPage--wizard .studentCreatorHeader');
        const footer = document.querySelector('.requestWizard__footer');
        if (top < (header?.clientHeight ?? 0) + 10 || bottom > window.innerHeight - (footer?.clientHeight ?? 0) - 12) {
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
        if (submitError) setSubmitError('');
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
        setSubmitError('');
        try {
            await onSave({
                ...effectiveForm,
                title: form.title.trim() || suggestedTitle,
            }, mode);
        } catch (error) {
            setSubmitError(error?.message || (draft ? 'Не удалось сохранить черновик' : editingPublished ? 'Не удалось сохранить заявку' : 'Не удалось опубликовать заявку'));
            setFocusTarget({ id: fieldId('submit-error') });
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

    const primaryLabel = !isFinal ? 'Продолжить'
        : saving === 'update' ? 'Сохраняем изменения…'
        : saving === 'publish' ? 'Отправляем заявку…'
        : editingPublished ? 'Сохранить изменения'
        : publicationMode === 'scheduled' ? 'Запланировать'
        : mode === 'edit-draft' ? 'Сохранить и опубликовать' : 'Опубликовать';

    function picker(name, label, placeholder, required = false) {
        return (
            <CatalogPicker
                id={fieldId(name)}
                label={label}
                required={required}
                placeholder={placeholder}
                catalog={catalogues[name]}
                selected={form[name]}
                anyLabel={name === 'specialityIds' ? ANY_SPECIALITY : name === 'cityIds' ? 'Любой город' : undefined}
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
                                {picker('specialityIds', 'Специальности', 'Поиск специальности', true)}
                                {picker('cityIds', 'Города', 'Поиск города', true)}
                            </div>
                            {field('title', 'Название заявки', {
                                required: titleRequired,
                                maxLength: 255,
                                placeholder: suggestedTitle || 'Например, Стажёр в продуктовую команду',
                                help: titleRequired
                                    ? 'Укажите название для заявки с любой специальностью.'
                                    : 'Необязательно. По умолчанию — выбранные специальности через запятую.',
                            })}
                            {editing && (
                                <div className="requestWizard__row">
                                    {field('companyName', 'Название компании', { maxLength: 255 })}
                                    {field('readyToRequestStudents', 'Готовы запросить студентов', { options: { yes: 'Да', no: 'Нет' } })}
                                </div>
                            )}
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
                                        hint: 'Укажите сумму в рублях. Если она обсуждается, оставьте поле пустым.',
                                        onFocus: () => { if (!form.paid) setField('paid', true); },
                                    })}
                                </div>
                            </div>
                            <RadioFields label="Нагрузка в неделю" name="weeklyLoad" value={form.weeklyLoad}
                                options={[['', 'Не выбрано'], ...Object.entries(WEEKLY_LOAD)]}
                                onChange={(value) => setField('weeklyLoad', value)} />
                            {editing && field('engagement', 'Занятость', { options: ENGAGEMENT })}
                            <RadioFields label="Оформление сотрудничества" name="paperwork" value={form.paperwork}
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
                            <Review form={form} catalogues={catalogues} onEdit={goTo} />
                        </>
                    )}
                </fieldset>

                {submitError && (
                    <p className="requestWizard__submitError" id={fieldId('submit-error')} tabIndex={-1} role="alert">
                        {submitError}
                    </p>
                )}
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
                            <Button type="submit" disabled={Boolean(saving)} busy={saving === 'publish' || saving === 'update'}>
                                {primaryLabel}
                            </Button>
                        </div>
                    </div>
                </div>
            </form>
        </div>
    );
}
