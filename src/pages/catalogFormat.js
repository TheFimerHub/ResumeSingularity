import { getImageUrl } from '../config/api.js';

export {
    draftPayloadFromForm,
    emptyRequestForm,
    formFromRequest,
    fromApiDateTime,
    payloadFromForm,
    toApiDateTime,
} from '../utils/recruitmentForm.js';

export const REQUEST_STATUS = {
    DRAFT: 'Черновик',
    OPEN: 'Открыта',
    CLOSED: 'Закрыта',
    ARCHIVED: 'В архиве',
};

export const RESPONSE_STATUS = {
    PENDING: 'Ждёт решения',
    ACCEPTED: 'Принят',
    REJECTED: 'Отказ',
};

export const COOPERATION_FORMAT = {
    SEMESTER_PROJECT: 'Проект на семестр',
    SUMMER_PRACTICE: 'Летняя практика',
    INTERNSHIP: 'Стажировка',
    VACANCY: 'Вакансия',
    OTHER: 'Другое',
};

export const PAPERWORK = {
    SELF_EMPLOYED: 'СМЗ/ИП',
    LABOR_CODE: 'ТК РФ',
    OTHER: 'Другое',
};

export const ENGAGEMENT = {
    FULL_TIME: 'Фулл-тайм',
    PART_TIME: 'Парт-тайм',
    PROJECT_WORK: 'Проектная работа',
    OTHER: 'Другое',
};

export const WEEKLY_LOAD = {
    UP_TO_10: 'до 10 ч/нед',
    H10_TO_19: '10–19 ч/нед',
    H20_TO_39: '20–39 ч/нед',
    H40_PLUS: '40+ ч/нед',
};

const asArray = (value) => (Array.isArray(value) ? value : []);

export function labelOf(map, key, fallback = 'Не указано') {
    if (key == null || key === '') return fallback;
    return Object.prototype.hasOwnProperty.call(map, key) ? map[key] : String(key);
}

/**
 * Имена справочника по ID. Неизвестные ID не выводим «как есть»,
 * чтобы в интерфейсе не появлялись сырые числовые идентификаторы.
 */
export function namesById(ids, options = []) {
    const byId = new Map();
    asArray(options).forEach((item) => {
        if (item?.id == null || !item?.name) return;
        byId.set(String(item.id), String(item.name));
    });

    const names = [];
    asArray(ids).forEach((id) => {
        if (id == null || id === '') return;
        const name = byId.get(String(id));
        if (name && !names.includes(name)) names.push(name);
    });

    return names.length ? names.join(', ') : '—';
}

export function projectImageSrc(image) {
    if (!image) return null;
    if (typeof image === 'string') return image || null;
    if (image.imageUrl) return String(image.imageUrl);
    if (image.url) return String(image.url);
    if (image.imagePath) return getImageUrl(image.imagePath);
    return null;
}

export function sortedImages(images) {
    return asArray(images)
        .filter((image) => image && typeof image === 'object')
        .slice()
        .sort((a, b) => {
            const first = Number.isFinite(Number(a.sortOrder)) ? Number(a.sortOrder) : 0;
            const second = Number.isFinite(Number(b.sortOrder)) ? Number(b.sortOrder) : 0;
            return first - second;
        });
}

const LOCAL_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

export function formatWhen(value) {
    if (!value) return 'без ограничения';
    const text = String(value);
    if (!LOCAL_DATE_TIME.test(text)) return '—';
    const date = new Date(text.length === 16 ? `${text}:00` : text);
    if (Number.isNaN(date.getTime())) return '—';
    return text.replace('T', ' ').slice(0, 16);
}

/**
 * Проверка владельца заявки перенесена в чистые правила 1.0.9.
 * Сравниваем только подтверждённое поле `recruiterId` с id карточки
 * (`GET /recruiter/me.id`). Неизвестный владелец прав управления не даёт.
 * `companyId` — id компании, `userId` — id пользователя; оба поля не подходят.
 */
export { OWNER_FIELDS } from '../utils/release109Logic.js';
export { belongsToCard as belongsToUser } from '../utils/release109Logic.js';

export const projectCategories = [
    'Разработка', 'Аналитика', 'Дизайн', 'Разноплановый',
];

export const projectTagOptions = ['БУТКЕМП’26', 'Стартап'];

function itemLabel(item) {
    const value = typeof item === 'string' ? item : item?.name || item?.title;
    return typeof value === 'string' ? value.trim() : '';
}

export function projectTagLabels(project) {
    return [...new Set(asArray(project.tags).map(itemLabel).filter(Boolean).map((tag) => {
        const key = tag.toLocaleLowerCase('ru').replace(/[^a-zа-яё]/g, '');
        if (key === 'bootcamp' || key === 'буткемп') return projectTagOptions[0];
        if (key === 'startup' || key === 'стартап') return projectTagOptions[1];
        return tag;
    }))];
}

export function projectCityLabel(project) {
    return itemLabel(project.city) || itemLabel(project.cityName) || '';
}

export function projectSkillLabels(project) {
    return [...new Set([...asArray(project.directions), ...asArray(project.skills)]
        .map(itemLabel)
        .filter(Boolean))];
}

export function projectSearchFields(project, { city = projectCityLabel(project), tags = projectTagLabels(project) } = {}) {
    return [
        project.title, project.summary, project.body, project.section, city,
        ...tags, ...asArray(project.tags).map(itemLabel), ...projectSkillLabels(project),
    ];
}

const studentPlural = new Intl.PluralRules('ru');
const studentLabels = { one: 'студент', few: 'студента', many: 'студентов', other: 'студентов' };

export function studentCountLabel(count) {
    return `${count} ${studentLabels[studentPlural.select(count)]}`;
}
