import { useId } from 'react';
import {
    COOPERATION_FORMAT,
    ENGAGEMENT,
    PAPERWORK,
    WEEKLY_LOAD,
} from '../../pages/catalogFormat.js';
import { CalendarIcon } from './requests/icons.jsx';
import './requestForm.css';

function toggleId(ids, id) {
    const value = Number(id);
    if (!Number.isInteger(value) || value <= 0) return ids;
    const next = Array.isArray(ids) ? ids.map(Number) : [];
    if (next.includes(value)) return next.filter((item) => item !== value);
    return [...next, value];
}

const RecruitmentRequestForm = ({
    form,
    onChange,
    specialities = [],
    cities = [],
    skills = [],
    disabled = false,
    actions = null,
    error = '',
    notice = '',
}) => {
    const base = useId();
    const fieldId = (name) => `${base}-${name}`;
    const set = (patch) => onChange({ ...form, ...patch });

    const selectedSpecialities = Array.isArray(form.specialityIds) ? form.specialityIds.map(Number) : [];
    const selectedCities = Array.isArray(form.cityIds) ? form.cityIds.map(Number) : [];
    const selectedSkills = Array.isArray(form.skillIds) ? form.skillIds.map(Number) : [];
    const paid = form.paid === true;

    const selectField = (name, label, options, {
        required = false,
        placeholder = 'Не указано',
        extraHint = '',
    } = {}) => (
        <div className="requestForm__field">
            <label className="requestForm__label" htmlFor={fieldId(name)}>
                {label}
                {required ? ' *' : ''}
                {extraHint ? <span className="requestForm__optional"> {extraHint}</span> : null}
            </label>
            <div className="requestForm__selectWrap">
                <select
                    id={fieldId(name)}
                    required={required}
                    disabled={disabled}
                    value={form[name] ?? ''}
                    onChange={(event) => set({ [name]: event.target.value })}
                >
                    <option value="">{placeholder}</option>
                    {Object.entries(options).map(([id, optionLabel]) => (
                        <option key={id} value={id}>{optionLabel}</option>
                    ))}
                </select>
                <span className="requestForm__chevron" aria-hidden="true" />
            </div>
        </div>
    );

    const chipGroup = (name, label, items, selected) => (
        <div className="requestForm__field">
            <span className="requestForm__label" id={fieldId(name)}>
                {label}
            </span>
            {items.length === 0 ? (
                <span className="requestForm__hint">Справочник недоступен — выберите значения позже.</span>
            ) : (
                <div
                    className="requestForm__chips"
                    role="group"
                    aria-labelledby={fieldId(name)}
                >
                    {items.map((item) => {
                        const id = Number(item.id);
                        const pressed = selected.includes(id);
                        return (
                            <button
                                key={item.id}
                                type="button"
                                className="requestForm__chip"
                                aria-pressed={pressed}
                                disabled={disabled}
                                onClick={() => set({ [`${name}Ids`]: toggleId(selected, item.id) })}
                            >
                                {item.name}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );

    return (
        <div className="requestForm">
            <div className="requestForm__layout">
                <section className="requestForm__panel" aria-label="Данные заявки">
                    <section className="requestForm__section">
                        <h2 className="requestForm__sectionTitle">
                            Основная информация
                            <span className="requestForm__required">(*обязательные)</span>
                        </h2>
                        <div className="requestForm__fields">
                            <div className="requestForm__row requestForm__row--primary">
                                <div className="requestForm__field">
                                    <label className="requestForm__label" htmlFor={fieldId('company')}>
                                        Название компании
                                        <span className="requestForm__optional"> (если заполняет администратор)</span>
                                    </label>
                                    <input
                                        id={fieldId('company')}
                                        type="text"
                                        maxLength={255}
                                        disabled={disabled}
                                        value={form.companyName ?? ''}
                                        onChange={(event) => set({ companyName: event.target.value })}
                                    />
                                </div>
                                {selectField('cooperationFormat', 'Формат сотрудничества', COOPERATION_FORMAT)}
                            </div>

                            <div className="requestForm__row requestForm__row--three">
                                <div className="requestForm__field">
                                    <label className="requestForm__label" htmlFor={fieldId('count')}>
                                        Сколько студентов нужно *
                                    </label>
                                    <input
                                        id={fieldId('count')}
                                        type="number"
                                        min="1"
                                        step="1"
                                        required
                                        disabled={disabled}
                                        value={form.studentCount}
                                        onChange={(event) => set({ studentCount: event.target.value })}
                                    />
                                </div>
                                {selectField('readyToRequestStudents', 'Готовы запросить студентов', {
                                    yes: 'Да',
                                    no: 'Нет',
                                }, { placeholder: 'Не указано' })}
                                <div className="requestForm__field">
                                    <span className="requestForm__label">Оплата</span>
                                    <div className="requestForm__toggleLine">
                                        <button
                                            type="button"
                                            className="requestForm__toggle"
                                            role="switch"
                                            aria-checked={paid}
                                            aria-label="Оплачивается"
                                            disabled={disabled}
                                            onClick={() => set({
                                                paid: !paid,
                                                salary: !paid ? form.salary : '',
                                            })}
                                        />
                                        <span>Оплачивается</span>
                                    </div>
                                </div>
                            </div>

                            {chipGroup('speciality', 'Специальности *', specialities, selectedSpecialities)}
                            {chipGroup('city', 'Города *', cities, selectedCities)}
                        </div>
                    </section>

                    <section className="requestForm__section">
                        <h2 className="requestForm__sectionTitle">Оплата и условия</h2>
                        <div className="requestForm__fields">
                            <div className="requestForm__row">
                                <div className="requestForm__field">
                                    <label className="requestForm__label" htmlFor={fieldId('salary')}>
                                        Зарплата, ₽
                                    </label>
                                    <input
                                        id={fieldId('salary')}
                                        type="number"
                                        min="0"
                                        step="1"
                                        disabled={disabled || !paid}
                                        value={form.salary ?? ''}
                                        onChange={(event) => set({ salary: event.target.value })}
                                    />
                                </div>
                                {selectField('weeklyLoad', 'Нагрузка в неделю', WEEKLY_LOAD)}
                            </div>
                            <div className="requestForm__row">
                                {selectField('paperwork', 'Оформление', PAPERWORK)}
                                {selectField('engagement', 'Занятость', ENGAGEMENT, { placeholder: 'Любая' })}
                            </div>
                        </div>
                    </section>

                    <section className="requestForm__section">
                        <h2 className="requestForm__sectionTitle">Задачи и требования</h2>
                        <div className="requestForm__fields">
                            <div className="requestForm__row">
                                <div className="requestForm__field">
                                    <label className="requestForm__label" htmlFor={fieldId('tasks')}>Задачи *</label>
                                    <textarea
                                        id={fieldId('tasks')}
                                        required
                                        rows={4}
                                        disabled={disabled}
                                        value={form.tasks}
                                        onChange={(event) => set({ tasks: event.target.value })}
                                    />
                                </div>
                                <div className="requestForm__field">
                                    <label className="requestForm__label" htmlFor={fieldId('qual')}>
                                        Требования к квалификации *
                                    </label>
                                    <textarea
                                        id={fieldId('qual')}
                                        required
                                        rows={4}
                                        disabled={disabled}
                                        value={form.qualificationRequirements}
                                        onChange={(event) => set({ qualificationRequirements: event.target.value })}
                                    />
                                </div>
                            </div>
                            <div className="requestForm__row">
                                <div className="requestForm__field">
                                    <label className="requestForm__label" htmlFor={fieldId('work')}>
                                        Условия работы *
                                    </label>
                                    <textarea
                                        id={fieldId('work')}
                                        required
                                        rows={4}
                                        disabled={disabled}
                                        value={form.workConditions}
                                        onChange={(event) => set({ workConditions: event.target.value })}
                                    />
                                </div>
                                <div className="requestForm__field">
                                    <label className="requestForm__label" htmlFor={fieldId('schedule')}>
                                        Сроки работы
                                    </label>
                                    <textarea
                                        id={fieldId('schedule')}
                                        rows={4}
                                        disabled={disabled}
                                        value={form.scheduleNote}
                                        onChange={(event) => set({ scheduleNote: event.target.value })}
                                    />
                                </div>
                            </div>
                            {chipGroup('skill', 'Навыки', skills, selectedSkills)}
                            <div className="requestForm__field">
                                <label className="requestForm__label" htmlFor={fieldId('extra')}>
                                    Прочая информация
                                </label>
                                <textarea
                                    id={fieldId('extra')}
                                    rows={3}
                                    disabled={disabled}
                                    value={form.extraInfo}
                                    onChange={(event) => set({ extraInfo: event.target.value })}
                                />
                            </div>
                        </div>
                    </section>
                </section>

                <aside className="requestForm__panel requestForm__publication" aria-label="Публикация заявки">
                    <h2 className="requestForm__pubTitle">
                        Публикация
                        <span
                            className="requestForm__info"
                            title="Заявка будет видна студентам в выбранный период."
                        >
                            i
                        </span>
                    </h2>
                    <div className="requestForm__dateGroup">
                        <label className="requestForm__dateLabel" htmlFor={fieldId('from')}>
                            Начало публикации
                        </label>
                        <div className="requestForm__dateWrap">
                            <input
                                id={fieldId('from')}
                                type="datetime-local"
                                disabled={disabled}
                                value={form.publishedFrom}
                                onChange={(event) => set({ publishedFrom: event.target.value })}
                            />
                            <CalendarIcon size={14} />
                        </div>
                    </div>
                    <div className="requestForm__dateGroup">
                        <label className="requestForm__dateLabel" htmlFor={fieldId('to')}>
                            Окончание
                        </label>
                        <div className="requestForm__dateWrap">
                            <input
                                id={fieldId('to')}
                                type="datetime-local"
                                disabled={disabled}
                                value={form.publishedTo}
                                onChange={(event) => set({ publishedTo: event.target.value })}
                            />
                            <CalendarIcon size={14} />
                        </div>
                    </div>

                    <p className="requestForm__publicationHint">
                        Название карточки формируется по выбранной специальности.
                        Поля со звёздочкой обязательны для публикации; черновик можно сохранить неполным.
                    </p>

                    {actions ? <div className="requestForm__actions">{actions}</div> : null}
                    {error ? <p className="requestForm__error" role="alert">{error}</p> : null}
                    {notice ? <p className="requestForm__notice" role="status">{notice}</p> : null}
                </aside>
            </div>
        </div>
    );
};

export default RecruitmentRequestForm;
