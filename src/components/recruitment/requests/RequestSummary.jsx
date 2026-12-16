import { Button, Card } from '../../../../design-system/components.jsx';
import { Icon } from '../../../../design-system/icons/index.jsx';
import { COOPERATION_FORMAT, ENGAGEMENT, WEEKLY_LOAD, labelOf, namesById } from '../../../pages/catalogFormat.js';
import { PAPERWORK_CHOICES, requestTitle } from './requestUtils.js';
import './requestSummary.css';

const SALARY_FORMAT = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 });

function selectionLabel(ids, catalogue, anyLabel) {
    if (catalogue.length && catalogue.every(({ id }) => ids.some((value) => String(value) === String(id)))) return anyLabel;
    return namesById(ids, catalogue);
}

export default function RequestSummary({ form, specialities, cities, skills, onEdit, status, actions,
    extraFacts = [], titleAs: Title = 'h3' }) {
    const title = requestTitle(form, specialities);
    const SectionTitle = Title === 'h1' ? 'h2' : 'h4';
    const salary = form.paid && form.salary ? `${SALARY_FORMAT.format(Number(form.salary))}/мес` : '';
    const facts = [
        ['Формат', labelOf(COOPERATION_FORMAT, form.cooperationFormat, 'Не указан')],
        ['Город', selectionLabel(form.cityIds, cities, 'Любой город')],
        ['Мест для студентов', form.studentCount || '—'],
        ...extraFacts,
    ];
    const conditions = [
        ['Нагрузка', WEEKLY_LOAD[form.weeklyLoad]],
        ['Занятость', ENGAGEMENT[form.engagement]],
        ['Оформление сотрудничества', labelOf(PAPERWORK_CHOICES, form.paperwork, '')],
    ].filter(([, value]) => value);
    const skillNames = form.skillIds.length ? namesById(form.skillIds, skills) : '';
    const sections = [
        { title: 'Задачи и требования', editLabel: 'Задачи', step: 1, content: [
            ['Задачи', form.tasks], ['Требования', form.qualificationRequirements],
            ['Навыки', skillNames], ['Дополнительная информация', form.extraInfo],
        ] },
        { title: 'Условия работы', editLabel: 'Условия', step: 2, content: [
            ['Условия', form.workConditions], ['Сроки работы', form.scheduleNote],
        ] },
    ];

    function editButton(step, label) {
        if (!onEdit) return null;
        return (
            <Button variant="ghost" onClick={() => onEdit(step)} aria-label={`Изменить раздел «${label}»`}>
                <Icon name="edit" source="product" size={16} />Изменить
            </Button>
        );
    }

    return (
        <Card className="requestSummary">
            <header className="requestSummarySection">
                {status && <div className="requestSummary__status">{status}</div>}
                <div className="requestSummaryHeading">
                    <Title>{title}</Title>
                    {actions || editButton(0, 'Кого ищем')}
                </div>
                {salary && <p className="requestSummarySalary">{salary}</p>}
                <dl className="requestSummaryFacts">
                    {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
                </dl>
            </header>
            {sections.map(({ title: heading, editLabel, step, content }) => (
                <section key={heading} className="requestSummarySection">
                    <div className="requestSummaryHeading">
                        <SectionTitle>{heading}</SectionTitle>
                        {editButton(step, editLabel)}
                    </div>
                    {step === 2 && conditions.length > 0 && (
                        <dl className="requestSummaryFacts">
                            {conditions.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
                        </dl>
                    )}
                    <dl className="requestSummaryDetails">
                        {content.filter(([, value]) => String(value ?? '').trim()).map(([label, value]) => (
                            <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
                        ))}
                    </dl>
                </section>
            ))}
        </Card>
    );
}
