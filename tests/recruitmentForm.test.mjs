import test from 'node:test';
import { formatResponseDate, parseApiTimestamp } from '../src/utils/apiTimestamp.js';
import assert from 'node:assert/strict';
import {
    draftPayloadFromForm,
    emptyRequestForm,
    formFromRequest,
    getRecruitmentFormErrors,
    payloadFromForm,
    readRecruitmentTitle,
} from '../src/utils/recruitmentForm.js';

const fullForm = () => ({
    ...emptyRequestForm(),
    title: 'Стажёр аналитик',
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

    assert.equal(payload.title, 'Стажёр аналитик');
    assert.equal(Object.hasOwn(payload, 'companyName'), false);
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
        title: 'Стажёр аналитик',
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
    assert.equal(form.title, 'Стажёр аналитик');
    assert.equal(form.paid, true);
    assert.equal(form.salary, '90000');
    assert.deepEqual(form.skillIds, [3, 4]);
    assert.equal(form.paperwork, 'SELF_EMPLOYED');
    assert.equal(form.engagement, 'PROJECT_WORK');
    assert.equal(form.weeklyLoad, 'UP_TO_10');
    assert.equal(form.publishedFrom, '2026-12-01T09:00');
});

test('название заявки сохраняется в title и восстанавливается из ответа API', () => {
    const title = 'Стажёр в продуктовую команду';
    for (const serialize of [draftPayloadFromForm, payloadFromForm]) {
        const payload = serialize({ ...fullForm(), title: `  ${title}  ` });
        assert.equal(payload.title, title);
        assert.equal(Object.hasOwn(payload, 'companyName'), false);
        assert.equal(Object.hasOwn(payload, 'recruiterCompanyName'), false);
        assert.equal(formFromRequest(payload).title, title);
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

test('название из нового DTO имеет приоритет, старые записи читаются через companyName', () => {
    const row = { title: '  Новое название  ', companyName: 'Старое название', recruiterCompanyName: 'Компания работодателя' };
    assert.equal(readRecruitmentTitle(row), 'Новое название');
    assert.equal(formFromRequest(row).title, 'Новое название');
    for (const title of [undefined, null, '', '  ']) {
        assert.equal(formFromRequest({ ...row, title }).title, 'Старое название');
    }
    assert.equal(readRecruitmentTitle({ recruiterCompanyName: 'Компания работодателя' }), '');
    const edited = { ...formFromRequest({ companyName: 'Старое название' }), title: 'Изменённая заявка' };
    assert.equal(draftPayloadFromForm(edited).title, 'Изменённая заявка');
    assert.equal(draftPayloadFromForm({ ...edited, title: '' }).title, null);
});

test('время события API без зоны считается UTC, явное смещение сохраняется', () => {
    const expected = '2026-12-22T19:36:58.510Z';
    for (const value of ['2026-12-22T19:36:58.510825', '2026-12-22T19:36:58.510Z', '2026-12-22T22:36:58.510+03:00']) {
        assert.equal(parseApiTimestamp(value).toISOString(), expected);
    }
    assert.equal(parseApiTimestamp('2026-12-22T19:36').toISOString(), '2026-12-22T19:36:00.000Z');
    assert.equal(parseApiTimestamp('invalid'), null);
    assert.equal(parseApiTimestamp(null), null);
});

test('время отклика отображается в часовом поясе устройства, включая переход суток', () => {
    const originalZone = process.env.TZ;
    try {
        const timestamp = '2026-12-22T19:36:58.510825';
        for (const [zone, expected] of [['UTC', '22 дек, 19:36'], ['Europe/Moscow', '22 дек, 22:36'], ['Europe/Samara', '22 дек, 23:36'], ['Asia/Yekaterinburg', '23 дек, 00:36']]) {
            process.env.TZ = zone;
            assert.equal(formatResponseDate(timestamp), expected);
        }
    } finally {
        if (originalZone === undefined) delete process.env.TZ;
        else process.env.TZ = originalZone;
    }
});
