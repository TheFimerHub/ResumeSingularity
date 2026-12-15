import { useEffect, useId, useRef, useState } from 'react';
import { COOPERATION_FORMAT, ENGAGEMENT, WEEKLY_LOAD, namesById } from '../../pages/catalogFormat.js';
import { listCatalogCities } from '../../services/recruitmentApi.js';
import { getAllSkills, getAllSpecialities } from '../../services/studentApi.js';
import { emptyRequestForm, getRecruitmentFormErrors } from '../../utils/recruitmentForm.js';
import searchIcon from '../../assets/icons/searchIcon.svg';
import selectArrow from '../../assets/icons/resume-select-arrow.svg';
import { StepProgress } from '../resumeCreator/StepperFooter/StepperFooter.jsx';
import { PencilIcon } from './requests/icons.jsx';
import './requestWizard.css';

const STEPS = [
    {
        label: 'Кого ищем',
        title: 'Кого вы ищете',
        description: 'Укажите, сколько студентов нужно, какие специальности и города подходят.',
        fields: ['studentCount', 'specialityIds', 'cityIds'],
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

function Dropdown({ options, placeholder, ...props }) {
    const [open, setOpen] = useState(false);
    const root = useRef(null);
    const trigger = useRef(null);
    const entries = [['', placeholder || 'Не выбрано'], ...Object.entries(options)];

    useEffect(() => {
        if (!open) return;
        function outside(event) {
            if (!root.current?.contains(event.target)) setOpen(false);
        }
        document.addEventListener('pointerdown', outside);
        return () => document.removeEventListener('pointerdown', outside);
    }, [open]);

    function choose(value) {
        props.onChange({ target: { value } });
        setOpen(false);
        trigger.current?.focus();
    }

    function handleKey(event) {
        if (event.key === 'Escape') {
            event.preventDefault();
            setOpen(false);
            trigger.current?.focus();
        }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (!open) {
                setOpen(true);
                requestAnimationFrame(() => root.current?.querySelector('[aria-selected="true"]')?.focus());
            } else {
                const items = [...root.current.querySelectorAll('[role="option"]')];
                const index = items.indexOf(document.activeElement);
                items[(index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
            }
        }
        if (event.key === 'Tab') setOpen(false);
    }

    return (
        <div className="requestWizard__dropdown" ref={root} onKeyDown={handleKey}
            onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) {
                    setOpen(false);
                    props.onBlur?.();
                }
            }}>
            <button type="button" ref={trigger} id={props.id}
                className="requestWizard__control requestWizard__dropdownTrigger"
                data-empty={!props.value} aria-haspopup="listbox" aria-expanded={open}
                aria-controls={open ? props.id + '-options' : undefined}
                aria-invalid={props['aria-invalid']} aria-describedby={props['aria-describedby']}
                onClick={() => setOpen(!open)}>
                <span>{options[props.value] || placeholder || 'Не выбрано'}</span>
                <img src={selectArrow} width={18} height={9} alt="" />
            </button>
            {open && (
                <div className="requestWizard__dropdownMenu" role="listbox"
                    aria-label={document.getElementById(props.id)?.labels?.[0]?.textContent || 'Варианты'}
                    id={props.id + '-options'}>
                    {entries.map(([value, label]) => (
                        <button key={value} type="button" role="option"
                            aria-selected={props.value === value} tabIndex={-1}
                            className="requestWizard__dropdownOption" onClick={() => choose(value)}>
                            {label}{props.value === value && <span aria-hidden="true">✓</span>}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

function Field({ id, label, required, hint, error, children }) {
    return (
        <div className="requestWizard__field">
            <label className="requestWizard__label" htmlFor={id}>
                {label}{required && <span className="requestWizard__required" aria-hidden="true"> *</span>}
            </label>
            {children}
            {hint && <p className="requestWizard__hint" id={`${id}-hint`}>{hint}</p>}
            {error && <p className="requestWizard__error" id={`${id}-error`}>{error}</p>}
        </div>
    );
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
    const allSelected = Boolean(anyLabel) && items.length > 0 && items.every((item) => selected.includes(item.id));
    const selectedItems = allSelected ? [{ id: 'any', name: anyLabel }] : items.filter(({ id: itemId }) => selected.includes(itemId));

    function toggle(itemId) {
        if (itemId === 'any') {
            onChange(allSelected ? [] : items.map((item) => item.id));
            setQuery('');
            searchInput.current?.focus();
            return;
        }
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
            <div className="requestWizard__searchBox" data-invalid={Boolean(error)}>
                <img src={searchIcon} width={16} height={16} alt="" />
                {selectedItems.map((item) => (
                    <button
                        key={item.id}
                        type="button"
                        className="requestWizard__chip requestWizard__chip--selected"
                        aria-label={`Убрать «${item.name}»`}
                        onClick={() => toggle(item.id)}
                    >
                        {item.name}<span aria-hidden="true">×</span>
                    </button>
                ))}
                <input
                    ref={searchInput}
                    className="requestWizard__search"
                    id={id}
                    type="search"
                    value={query}
                    placeholder={placeholder}
                    disabled={status !== 'ready' || items.length === 0}
                    autoComplete="off"
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? `${id}-error` : undefined}
                    onChange={(event) => {
                        setQuery(event.target.value);
                        setLimit(INITIAL_OPTIONS);
                    }}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.preventDefault();
                    }}
                />
            </div>
            {error && <p className="requestWizard__error" id={`${id}-error`}>{error}</p>}
            {status === 'loading' && <p className="requestWizard__hint" role="status">Загружаем варианты…</p>}
            {status !== 'loading' && items.length === 0 && (
                <div className="requestWizard__pickerMessage" role="status">
                    <p className="requestWizard__hint">
                        {status === 'error' ? 'Не удалось загрузить варианты.' : 'В справочнике пока нет вариантов.'}
                    </p>
                    <button className="requestWizard__textButton" type="button" onClick={retry}>Повторить</button>
                </div>
            )}
            {items.length > 0 && results.length === 0 && search && (
                <p className="requestWizard__hint" role="status">Ничего не найдено. Попробуйте другой запрос.</p>
            )}
            {anyLabel && !allSelected && status === 'ready' && items.length > 0 && !search && (
                <button className="requestWizard__chip" type="button" onClick={() => toggle('any')}>{anyLabel}</button>
            )}
            {results.length > 0 && (
                <div className="requestWizard__chips" role="group" aria-labelledby={`${id}-label`}>
                    {results.slice(0, limit).map((item) => (
                        <button
                            key={item.id}
                            type="button"
                            className="requestWizard__chip"
                            onClick={() => toggle(item.id)}
                        >
                            {item.name}
                        </button>
                    ))}
                </div>
            )}
            {limit < results.length && (
                <button className="requestWizard__textButton" type="button" onClick={() => setLimit(limit + 15)}>
                    Показать ещё
                </button>
            )}
        </div>
    );
}

function selectionLabel(ids, catalogue, anyLabel) {
    if (catalogue.length && catalogue.every((item) => ids.includes(item.id))) return anyLabel;
    return namesById(ids, catalogue);
}

function Review({ form, catalogues, onEdit }) {
    const title = form.title.trim()
        ? form.title.trim() : selectionLabel(form.specialityIds, catalogues.specialityIds.items, 'Любая специальность');
    const sections = [
        ['Задачи', form.tasks], ['Требования', form.qualificationRequirements],
        ['Условия работы', form.workConditions], ['Сроки работы', form.scheduleNote],
        ['Дополнительная информация', form.extraInfo],
    ];
    return (
        <article className="requestWizard__vacancy">
            <p className="requestWizard__hint">Предпросмотр для студента</p>
            <h3>{title}</h3>
            <p className="requestWizard__vacancySalary">
                {form.paid ? (form.salary ? SALARY_FORMAT.format(Number(form.salary)) : 'Оплата по договорённости') : 'Без оплаты'}
            </p>
            <div className="requestWizard__chips">
                {[COOPERATION_FORMAT[form.cooperationFormat], selectionLabel(form.cityIds, catalogues.cityIds.items, 'Любой город'),
                    WEEKLY_LOAD[form.weeklyLoad], ENGAGEMENT[form.engagement], PAPERWORK_CHOICES[form.paperwork]]
                    .filter(Boolean).map((text) => <span className="requestWizard__chip" key={text}>{text}</span>)}
            </div>
            <p className="requestWizard__hint">Мест для студентов — {form.studentCount}</p>
            {sections.filter(([, text]) => text.trim()).map(([label, text]) => (
                <section key={label}><h4>{label}</h4><p>{text}</p></section>
            ))}
            {form.skillIds.length > 0 && <section><h4>Навыки</h4><p>{namesById(form.skillIds, catalogues.skillIds.items)}</p></section>}
            <div className="requestWizard__chips">
                {STEPS.slice(0, 3).map(({ label }, index) => (
                    <button type="button" className="requestWizard__textButton" key={label}
                        onClick={() => onEdit(index)} aria-label={`Изменить раздел «${label}»`}>
                        <PencilIcon />{label}
                    </button>
                ))}
            </div>
        </article>
    );
}

export default function RecruitmentRequestWizard({ onSave }) {
    const baseId = useId();
    const [form, setForm] = useState(emptyRequestForm);
    const [publicationMode, setPublicationMode] = useState('now');
    const [step, setStep] = useState(0);
    const [furthestStep, setFurthestStep] = useState(0);
    const [revealed, setRevealed] = useState([]);
    const [focusTarget, setFocusTarget] = useState(null);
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
    if (publicationMode === 'scheduled') {
        if (!form.publishedFrom || new Date(form.publishedFrom) <= new Date()) {
            errors.publishedFrom = 'Укажите дату и время в будущем';
        }
    }
    if (form.publishedTo && new Date(form.publishedTo) <= new Date()) {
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
            ...(name === 'weeklyLoad' ? { engagement: value ? (value === 'H40_PLUS' ? 'FULL_TIME' : 'PART_TIME') : '' } : {}),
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
                title: form.title.trim()
                    ? form.title.trim() : selectionLabel(form.specialityIds, specialities.items, 'Любая специальность').replace(/^—$/, ''),
            }, mode);
        } catch (error) {
            setSubmitError(error?.message || (draft ? 'Не удалось сохранить черновик' : 'Не удалось создать заявку'));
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
            void save('publish');
        } else if (check(errors, currentStep.fields)) {
            goTo(step + 1);
        }
    }

    function field(name, label, { required, hint, options, placeholder, rows, type = 'text', ...attributes } = {}) {
        const id = fieldId(name);
        const error = errorFor(name);
        const props = {
            id,
            name,
            required,
            'aria-invalid': Boolean(error),
            'aria-describedby': [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined,
            value: name === 'salary' && form.salary ? Number(form.salary).toLocaleString('ru-RU') : form[name],
            onChange: (event) => {
                const value = event.target.value;
                if (name === 'salary') {
                    const amount = value.replace(/[\s₽]/g, '');
                    if (/^\d*$/.test(amount)) setField(name, amount.replace(/^0+(?=\d)/, ''));
                } else setField(name, value);
            },
            onBlur: () => reveal(type === 'datetime-local' ? ['publishedFrom', 'publishedTo'] : [name]),
            className: 'requestWizard__control',
            ...attributes,
        };
        return (
            <Field id={id} label={label} required={required} hint={hint} error={error}>
                {options ? (
                    <Dropdown {...props} options={options} placeholder={placeholder} />
                ) : rows ? (
                    <textarea {...props} rows={rows} placeholder={placeholder} />
                ) : (
                    <input {...props} type={type} placeholder={placeholder} />
                )}
            </Field>
        );
    }

    function picker(name, label, placeholder, required = false) {
        return (
            <CatalogPicker
                id={fieldId(name)}
                label={label}
                required={required}
                placeholder={placeholder}
                catalog={catalogues[name]}
                selected={form[name]}
                anyLabel={name === 'specialityIds' ? 'Любая специальность' : name === 'cityIds' ? 'Любой город' : undefined}
                error={errorFor(name)}
                onChange={(value) => setField(name, value)}
            />
        );
    }

    return (
        <div className="requestWizard">
            <form className="requestWizard__panel" noValidate onSubmit={handleSubmit} aria-labelledby={fieldId('step')} aria-busy={Boolean(saving)}>
                <div className="requestWizard__intro">
                    <h2 id={fieldId('step')} tabIndex={-1}>{currentStep.title}</h2>
                    <p>{currentStep.description}</p>
                </div>
                <fieldset className="requestWizard__body" disabled={Boolean(saving)} key={step}>
                    {step === 0 && (
                        <>
                            <div className="requestWizard__row">
                                {field('studentCount', 'Сколько студентов нужно', { type: 'number', required: true, min: 1, step: 1 })}
                                {field('cooperationFormat', 'Формат сотрудничества', { options: COOPERATION_FORMAT })}
                            </div>
                            <div className="requestWizard__row requestWizard__row--catalogues">
                                {picker('specialityIds', 'Специальности', 'Поиск специальности', true)}
                                {picker('cityIds', 'Города', 'Поиск города', true)}
                            </div>
                            {field('title', 'Название заявки', {
                                maxLength: 255, placeholder: selectionLabel(form.specialityIds, specialities.items, 'Любая специальность'),
                                hint: 'Необязательно. По умолчанию — выбранные специальности через запятую.',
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
                                <fieldset className="requestWizard__field requestWizard__payment">
                                    <legend className="requestWizard__label">Оплата</legend>
                                    <div className="requestWizard__paymentOptions">
                                        {[false, true].map((paid) => (
                                            <label key={String(paid)} className="requestWizard__choice">
                                                <input
                                                    type="radio"
                                                    name="paid"
                                                    checked={form.paid === paid}
                                                    onChange={() => setField('paid', paid)}
                                                />
                                                {paid ? 'С оплатой' : 'Без оплаты'}
                                            </label>
                                        ))}
                                    </div>
                                </fieldset>
                                {form.paid && field('salary', 'Зарплата, ₽', {
                                    inputMode: 'numeric', autoComplete: 'off', placeholder: '20 000', hint: 'Укажите сумму в рублях. Если она обсуждается, оставьте поле пустым.',
                                })}
                            </div>
                            <div className="requestWizard__row">
                                {field('weeklyLoad', 'Нагрузка в неделю', { options: WEEKLY_LOAD })}
                            </div>
                            <fieldset className="requestWizard__payment">
                                <legend className="requestWizard__label">Оформление</legend>
                                <div className="requestWizard__paymentOptions">
                                    {Object.entries(PAPERWORK_CHOICES).map(([value, label]) => (
                                        <label className="requestWizard__choice" key={value}>
                                            <input type="radio" name="paperwork" checked={form.paperwork === value}
                                                onChange={() => setField('paperwork', value)} />{label}
                                        </label>
                                    ))}
                                </div>
                            </fieldset>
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
                                <legend className="requestWizard__label">Когда опубликовать</legend>
                                <div className="requestWizard__paymentOptions">
                                    {[['now', 'Опубликовать сейчас'], ['scheduled', 'Запланировать']].map(([value, label]) => (
                                        <label className="requestWizard__choice" key={value}>
                                            <input type="radio" name="publicationMode" checked={publicationMode === value}
                                                onChange={() => setPublicationMode(value)} />{label}
                                        </label>
                                    ))}
                                </div>
                            </fieldset>
                            <div className="requestWizard__row">
                                {publicationMode === 'scheduled' && field('publishedFrom', 'Дата и время публикации', {
                                    type: 'datetime-local', required: true,
                                    hint: `Часовой пояс — ${Intl.DateTimeFormat().resolvedOptions().timeZone}`,
                                })}
                                {field('publishedTo', 'Окончание публикации', { type: 'datetime-local', hint: 'Необязательно. Без даты заявка действует бессрочно.' })}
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
                    <StepProgress
                        currentStep={step + 1}
                        totalSteps={STEPS.length}
                        maxReachableStep={furthestStep + 1}
                        stepLabels={STEPS.map(({ label }) => label)}
                        disabled={Boolean(saving)}
                        onStepSelect={(stepNumber) => goTo(stepNumber - 1)}
                    />
                    <div className="requestWizard__footerBar">
                        <span className="requestWizard__stepLabel">Шаг {step + 1} из {STEPS.length}</span>
                        <button type="button" className="requestWizard__button requestWizard__button--quiet" onClick={() => void save('draft')} disabled={Boolean(saving)}>
                            {saving === 'draft' ? 'Сохраняем черновик…' : 'Сохранить черновик'}
                        </button>
                        <div className="requestWizard__navigation">
                            {step > 0 && (
                                <button type="button" className="requestWizard__button requestWizard__button--secondary" onClick={() => goTo(step - 1)} disabled={Boolean(saving)}>
                                    Назад
                                </button>
                            )}
                            <button type="submit" className="requestWizard__button requestWizard__button--primary" disabled={Boolean(saving)}>
                                {saving === 'publish' ? 'Создаём заявку…' : isFinal ? (publicationMode === 'scheduled' ? 'Запланировать' : 'Опубликовать') : 'Продолжить'}
                            </button>
                        </div>
                    </div>
                </div>
            </form>
        </div>
    );
}
