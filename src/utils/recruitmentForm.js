/**
 * Чистые преобразования формы заявки 1.0.9.
 * Здесь нет Vite-конфигурации и браузерных API — модуль можно проверять в Node.
 */

const asArray = (value) => (Array.isArray(value) ? value : []);

const LOCAL_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

export function fromApiDateTime(value) {
    if (!value) return '';
    const text = String(value);
    if (!LOCAL_DATE_TIME.test(text)) return '';
    return text.slice(0, 16);
}

export function toApiDateTime(value) {
    if (value == null) return null;
    const text = String(value).trim();
    if (!text) return null;
    if (!LOCAL_DATE_TIME.test(text)) return null;

    // datetime-local хранит локальное время без зоны — не преобразуем его в UTC,
    // чтобы сервер получил те же часы, которые выбрал пользователь.
    const withSeconds = text.length === 16 ? `${text}:00` : text.slice(0, 19);
    const date = new Date(withSeconds);
    if (Number.isNaN(date.getTime())) return null;
    return withSeconds;
}

const idsFrom = (value) =>
    asArray(value)
        .map((item) => (item && typeof item === 'object' ? item.id : item))
        .map(Number)
        .filter((id) => Number.isInteger(id) && id > 0);

const optionalText = (value) => String(value ?? '').trim() || null;

export function readRecruitmentTitle(request) {
    return optionalText(request?.title) || optionalText(request?.companyName) || '';
}

const parseSalary = (value, { required = false } = {}) => {
    const text = String(value ?? '').trim();
    if (!text) {
        if (required) throw new Error('Укажите зарплату');
        return null;
    }
    const amount = Number(text);
    if (!Number.isSafeInteger(amount) || amount < 0) {
        throw new Error('Зарплата — целое число от 0');
    }
    return amount;
};

export function getRecruitmentFormErrors(form, { draft = false } = {}) {
    const errors = {};
    const count = optionalText(form.studentCount);

    if ((!draft || count) && (!Number.isInteger(Number(count)) || Number(count) < 1)) {
        errors.studentCount = 'Укажите целое число от 1';
    }
    if (!draft) {
        if (!idsFrom(form.specialityIds).length) errors.specialityIds = 'Выберите хотя бы одну специальность';
        if (!idsFrom(form.cityIds).length) errors.cityIds = 'Выберите хотя бы один город';
        if (!optionalText(form.tasks)) errors.tasks = 'Опишите задачи студента';
        if (!optionalText(form.qualificationRequirements)) errors.qualificationRequirements = 'Опишите требования к студенту';
        if (!optionalText(form.workConditions)) errors.workConditions = 'Опишите условия работы';
    }

    if (form.paid) {
        try {
            parseSalary(form.salary, { required: !draft });
        } catch (error) {
            errors.salary = error.message;
        }
    }

    const from = toApiDateTime(form.publishedFrom);
    const to = toApiDateTime(form.publishedTo);
    if (form.publishedFrom && !from) errors.publishedFrom = 'Проверьте дату начала публикации';
    if (form.publishedTo && !to) errors.publishedTo = 'Проверьте дату окончания публикации';
    if (from && to && from > to) errors.publishedTo = 'Окончание должно быть не раньше начала публикации';

    return errors;
}

export function emptyRequestForm() {
    return {
        title: '',
        tasks: '',
        qualificationRequirements: '',
        workConditions: '',
        studentCount: '1',
        cooperationFormat: '',
        readyToRequestStudents: '',
        scheduleNote: '',
        extraInfo: '',
        publishedFrom: '',
        publishedTo: '',
        specialityIds: [],
        cityIds: [],
        skillIds: [],
        paid: false,
        salary: '',
        paperwork: '',
        engagement: '',
        weeklyLoad: '',
    };
}

export function formFromRequest(row) {
    let ready = '';
    if (row?.readyToRequestStudents === true) ready = 'yes';
    if (row?.readyToRequestStudents === false) ready = 'no';

    const count = Number(row?.studentCount);
    return {
        title: readRecruitmentTitle(row),
        tasks: row?.tasks ?? '',
        qualificationRequirements: row?.qualificationRequirements ?? '',
        workConditions: row?.workConditions ?? '',
        studentCount: String(Number.isInteger(count) && count > 0 ? count : 1),
        cooperationFormat: row?.cooperationFormat ?? '',
        readyToRequestStudents: ready,
        scheduleNote: row?.scheduleNote ?? '',
        extraInfo: row?.extraInfo ?? '',
        publishedFrom: fromApiDateTime(row?.publishedFrom),
        publishedTo: fromApiDateTime(row?.publishedTo),
        specialityIds: idsFrom(row?.specialityIds),
        cityIds: idsFrom(row?.cityIds),
        skillIds: idsFrom(row?.skillIds),
        paid: row?.paid === true,
        salary: row?.salary == null ? '' : String(row.salary),
        paperwork: row?.paperwork ?? '',
        engagement: row?.engagement ?? '',
        weeklyLoad: row?.weeklyLoad ?? '',
    };
}

function buildPayload(source, { draft }) {
    const tasks = String(source.tasks ?? '').trim();
    const qualificationRequirements = String(source.qualificationRequirements ?? '').trim();
    const workConditions = String(source.workConditions ?? '').trim();
    const countText = String(source.studentCount ?? '').trim();
    const studentCount = countText ? Number(countText) : null;
    const specialityIds = [...new Set(idsFrom(source.specialityIds))];
    const cityIds = [...new Set(idsFrom(source.cityIds))];
    const skillIds = [...new Set(idsFrom(source.skillIds))];
    const publishedFrom = toApiDateTime(source.publishedFrom);
    const publishedTo = toApiDateTime(source.publishedTo);

    if (source.publishedFrom && !publishedFrom) {
        throw new Error('Проверьте дату начала публикации');
    }
    if (source.publishedTo && !publishedTo) {
        throw new Error('Проверьте дату окончания публикации');
    }
    if (publishedFrom && publishedTo && publishedFrom > publishedTo) {
        throw new Error('Начало публикации позже её конца');
    }

    const paid = source.paid === true || source.paid === 'yes' || source.paid === 'true';
    // Сервер хранит зарплату только при paid=true, поэтому в остальных случаях поле не отправляем.
    const salary = paid ? parseSalary(source.salary, { required: !draft }) : null;

    if (!draft) {
        if (!tasks || !qualificationRequirements || !workConditions) {
            throw new Error('Заполните задачи, требования и условия работы');
        }
        if (!Number.isInteger(studentCount) || studentCount < 1) {
            throw new Error('Укажите число студентов от 1');
        }
        if (!specialityIds.length) throw new Error('Выберите хотя бы одну специальность');
        if (!cityIds.length) throw new Error('Выберите хотя бы один город');
    }

    let readyToRequestStudents = null;
    if (source.readyToRequestStudents === 'yes' || source.readyToRequestStudents === true) {
        readyToRequestStudents = true;
    }
    if (source.readyToRequestStudents === 'no' || source.readyToRequestStudents === false) {
        readyToRequestStudents = false;
    }

    const enumOrNull = (value) => String(value ?? '').trim() || null;

    return {
        title: optionalText(source.title),
        tasks: tasks || null,
        qualificationRequirements: qualificationRequirements || null,
        workConditions: workConditions || null,
        studentCount,
        cooperationFormat: enumOrNull(source.cooperationFormat),
        readyToRequestStudents,
        scheduleNote: optionalText(source.scheduleNote),
        extraInfo: optionalText(source.extraInfo),
        publishedFrom,
        publishedTo,
        specialityIds,
        cityIds,
        skillIds,
        paid,
        salary,
        paperwork: enumOrNull(source.paperwork),
        engagement: enumOrNull(source.engagement),
        weeklyLoad: enumOrNull(source.weeklyLoad),
    };
}

/** Полная заявка: обязательные поля проверяются до запроса. */
export function payloadFromForm(form) {
    return buildPayload(form || {}, { draft: false });
}

/** Черновик: незаполненные поля допустимы, массивы всё равно отправляются, чтобы не стереть связи. */
export function draftPayloadFromForm(form) {
    return buildPayload(form || {}, { draft: true });
}
