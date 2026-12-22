import test from 'node:test';
import assert from 'node:assert/strict';
import {
    draftPayloadFromForm,
    emptyRequestForm,
    formFromRequest,
    getRecruitmentFormErrors,
    payloadFromForm,
} from '../src/utils/recruitmentForm.js';

const fullForm = () => ({
    ...emptyRequestForm(),
    companyName: 'ООО Тест',
    tasks: 'Разобраться с отчётностью',
    qualificationRequirements: 'Excel',
    workConditions: 'Гибрид',
    studentCount: '2',
    specialityIds: [1, 1, 2],
    cityIds: [7],
    skillIds: [3, 3, 4],
    paid: true,
    salary: '120000',
    paperwork: 'LABOR_CODE',
    engagement: 'PART_TIME',
    weeklyLoad: 'H20_TO_39',
    publishedFrom: '2026-12-01T09:00',
    publishedTo: '2026-12-31T18:00',
});

test('10. черновик можно сохранить незаполненным', () => {
    const payload = draftPayloadFromForm({ ...emptyRequestForm(), studentCount: '' });

    assert.equal(payload.tasks, null);
    assert.equal(payload.studentCount, null);
    assert.deepEqual(payload.specialityIds, []);
    assert.deepEqual(payload.cityIds, []);
    assert.deepEqual(payload.skillIds, []);
    assert.equal(payload.paid, false);
    assert.equal(payload.salary, null);
    assert.equal(payload.paperwork, null);
});

test('11. полная заявка по-прежнему требует обязательные поля', () => {
    assert.throws(() => payloadFromForm(emptyRequestForm()), /Заполните задачи/);
    assert.throws(
        () => payloadFromForm({ ...fullForm(), cityIds: [] }),
        /Выберите хотя бы один город/,
    );
});

test('12. черновик и публикация отправляют подтверждённые новые поля', () => {
    const form = fullForm();
    const payload = payloadFromForm(form);
    const draft = draftPayloadFromForm(form);

    assert.equal(payload.companyName, 'ООО Тест');
    assert.equal(payload.studentCount, 2);
    assert.deepEqual(payload.skillIds, [3, 4]);
    assert.equal(payload.paid, true);
    assert.equal(payload.salary, 120000);
    assert.equal(payload.paperwork, 'LABOR_CODE');
    assert.equal(payload.engagement, 'PART_TIME');
    assert.equal(payload.weeklyLoad, 'H20_TO_39');
    assert.deepEqual(draft, payload);
});

test('13. зарплата не отправляется без оплаты и не бывает отрицательной', () => {
    const unpaid = payloadFromForm({ ...fullForm(), paid: false });
    assert.equal(unpaid.paid, false);
    assert.equal(unpaid.salary, null);

    assert.throws(
        () => payloadFromForm({ ...fullForm(), salary: '-1' }),
        /Зарплата — целое число от 0/,
    );
});

test('зарплата обязательна при публикации заявки с оплатой, черновик может быть неполным', () => {
    const form = { ...fullForm(), paid: true, salary: '' };
    assert.equal(getRecruitmentFormErrors(form).salary, 'Укажите зарплату');
    assert.throws(() => payloadFromForm(form), /Укажите зарплату/);
    assert.equal(getRecruitmentFormErrors(form, { draft: true }).salary, undefined);
    assert.equal(draftPayloadFromForm(form).salary, null);
    assert.equal(payloadFromForm({ ...form, salary: '20000' }).salary, 20000);
    assert.equal(payloadFromForm({ ...form, paid: false }).salary, null);
});

test('14. форма заявки восстанавливает новые поля из DTO', () => {
    const row = {
        id: 'request-1',
        companyName: 'ООО Тест',
        tasks: 'Задачи',
        qualificationRequirements: 'Требования',
        workConditions: 'Условия',
        studentCount: 3,
        specialityIds: [1],
        cityIds: [7],
        skillIds: [3, 4],
        paid: true,
        salary: 90000,
        paperwork: 'SELF_EMPLOYED',
        engagement: 'PROJECT_WORK',
        weeklyLoad: 'UP_TO_10',
        publishedFrom: '2026-12-01T09:00:00',
        publishedTo: '2026-12-31T18:00:00',
    };

    const form = formFromRequest(row);
    assert.equal(form.companyName, 'ООО Тест');
    assert.equal(form.paid, true);
    assert.equal(form.salary, '90000');
    assert.deepEqual(form.skillIds, [3, 4]);
    assert.equal(form.paperwork, 'SELF_EMPLOYED');
    assert.equal(form.engagement, 'PROJECT_WORK');
    assert.equal(form.weeklyLoad, 'UP_TO_10');
    assert.equal(form.publishedFrom, '2026-12-01T09:00');
});

test('название заявки сохраняется в companyName и восстанавливается из ответа API', () => {
    const title = 'Стажёр в продуктовую команду';
    for (const serialize of [draftPayloadFromForm, payloadFromForm]) {
        const payload = serialize({ ...fullForm(), companyName: `  ${title}  ` });
        assert.equal(payload.companyName, title);
        assert.equal(Object.hasOwn(payload, 'title'), false);
        assert.equal(formFromRequest(payload).companyName, title);
    }
});

test('15. некорректное окно публикации отклоняется до запроса', () => {
    assert.throws(
        () => draftPayloadFromForm({
            ...emptyRequestForm(),
            publishedFrom: '2026-12-31T18:00',
            publishedTo: '2026-12-01T09:00',
        }),
        /Начало публикации позже её конца/,
    );
});
