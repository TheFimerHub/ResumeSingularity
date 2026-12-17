import {
    COOPERATION_FORMAT,
    REQUEST_STATUS,
    RESPONSE_STATUS,
    labelOf,
    namesById,
} from '../../../pages/catalogFormat.js';
import {
    formatRejectionMessage, hasRegistrationBasics, pathForStudentStage, resolveStudentStage, STUDENT_STAGE,
} from '../../../utils/studentOnboarding.js';

export function responseResumePrompt(account, student, { readiness, hasLocalDraft, cardMissing } = {}) {
    const status = String(account?.accountStatus ?? '').toUpperCase();
    if (status === 'APPROVED') return null;
    if (account?.emailVerified === false) {
        return {
            description: 'Подтвердите почту, чтобы заполнить резюме и отправить его на проверку.',
            action: 'Подтвердить почту',
            to: pathForStudentStage(STUDENT_STAGE.CONFIRM_EMAIL),
        };
    }

    const resumePath = pathForStudentStage(STUDENT_STAGE.QUESTIONNAIRE);
    if (status === 'REJECTED' || status === 'IN_REVISION') {
        const reason = formatRejectionMessage(account);
        return {
            description: reason
                ? `Резюме нужно доработать. Причина: ${reason}`
                : 'Доработайте резюме и отправьте его на повторную проверку.',
            action: 'Продолжить резюме',
            to: resumePath,
        };
    }
    if (status === 'PENDING_APPROVAL'
        && resolveStudentStage(account, student, readiness) === STUDENT_STAGE.PENDING_REVIEW) {
        return {
            description: 'Резюме на проверке. После одобрения вы сможете откликаться на заявки.',
            action: 'Посмотреть резюме',
            to: pathForStudentStage(STUDENT_STAGE.PENDING_REVIEW),
        };
    }
    if (status !== 'REGISTRATION' && status !== 'PENDING_APPROVAL' && !cardMissing) return null;

    const started = hasLocalDraft || hasRegistrationBasics(student)
        || [student?.bio, student?.imagePath, student?.hhLink, student?.specialityId]
            .some((value) => String(value ?? '').trim())
        || Boolean(student?.skills?.length);

    return {
        description: started
            ? 'Закончите резюме и отправьте его на проверку. После одобрения вы сможете откликнуться.'
            : 'Создайте резюме и отправьте его на проверку. После одобрения вы сможете откликнуться.',
        action: started ? 'Продолжить резюме' : 'Создать резюме',
        to: resumePath,
    };
}

export const PAPERWORK_CHOICES = { SELF_EMPLOYED: 'Самозанятость / ИП', LABOR_CODE: 'Трудовой договор', OTHER: 'Другое' };

const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

export const REQUEST_STATUS_META = {
    DRAFT: { label: REQUEST_STATUS.DRAFT, tone: 'neutral' },
    OPEN: { label: REQUEST_STATUS.OPEN, tone: 'success' },
    CLOSED: { label: REQUEST_STATUS.CLOSED, tone: 'neutral', icon: 'close' },
};

export const RESPONSE_STATUS_META = {
    PENDING: { label: RESPONSE_STATUS.PENDING, tone: 'warning' },
    ACCEPTED: { label: RESPONSE_STATUS.ACCEPTED, tone: 'success' },
    REJECTED: { label: RESPONSE_STATUS.REJECTED, tone: 'error' },
};

export const requestDisplayStatus = (status) => status === 'ARCHIVED' ? 'CLOSED' : status;

export const requestStatusMeta = (status) => (
    REQUEST_STATUS_META[requestDisplayStatus(status)] || {
        label: labelOf(REQUEST_STATUS, status, 'Не указан'),
        tone: 'neutral',
    }
);

export const responseStatusMeta = (status) => (
    RESPONSE_STATUS_META[status] || {
        label: labelOf(RESPONSE_STATUS, status, 'Не указан'),
        tone: 'warning',
    }
);

export const requestKind = (request) => (
    labelOf(COOPERATION_FORMAT, request?.cooperationFormat, 'Формат не указан')
);

export function requestTitle(request, specialities = []) {
    const title = String(request?.companyName ?? '').trim();
    if (title) return title;

    const specialityNames = namesById(request?.specialityIds, specialities);
    if (specialityNames !== '—') return specialityNames;

    return 'Заявка на подбор';
}

export function requestCity(request, cities = []) {
    const value = namesById(request?.cityIds, cities);
    return value === '—' ? 'Город не указан' : value;
}

export function pluralStudents(value) {
    const count = Math.abs(Number(value));
    if (!Number.isInteger(count) || count <= 0) return 'студентов';
    const mod10 = count % 10;
    const mod100 = count % 100;
    if (mod10 === 1 && mod100 !== 11) return 'студент';
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'студента';
    return 'студентов';
}

export function studentsText(request) {
    const count = Number(request?.studentCount);
    if (!Number.isInteger(count) || count <= 0) return 'Кол-во студентов не указано';
    return `${count} ${pluralStudents(count)}`;
}

export function parseDate(value) {
    if (!value) return null;
    const text = String(value);
    const date = new Date(text.length === 16 ? `${text}:00` : text);
    return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value) {
    const date = parseDate(value);
    if (!date) return '—';
    return `${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}.${date.getFullYear()}`;
}

export function deadlineText(request) {
    if (!request?.publishedTo) return 'Бессрочно';
    return `Набор до ${formatDate(request.publishedTo)}`;
}

export function responseDateValue(response) {
    return response?.createdAt
        || response?.createdDate
        || response?.responseDate
        || response?.appliedAt
        || null;
}

export function formatResponseDate(value) {
    const date = parseDate(value);
    if (!date) return null;
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}, ${hours}:${minutes}`;
}

export function studentName(response) {
    return [response?.firstName, response?.lastName].filter(Boolean).join(' ').trim() || 'Студент';
}

export function studentInitials(response) {
    const first = String(response?.firstName || '').trim();
    const last = String(response?.lastName || '').trim();
    if (first && last) return `${first[0]}${last[0]}`.toUpperCase();
    const name = studentName(response);
    return name.slice(0, 2).toUpperCase();
}

export function avatarTone(seed) {
    const text = String(seed || '');
    let sum = 0;
    for (let index = 0; index < text.length; index += 1) {
        sum += text.charCodeAt(index);
    }
    return (sum % 4) + 1;
}

export function sortResponseDate(response) {
    const date = parseDate(responseDateValue(response));
    return date ? date.getTime() : 0;
}
