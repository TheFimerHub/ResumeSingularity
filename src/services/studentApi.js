import { API_BASE_URL } from '../config/api.js';
import { apiClientJson } from '../utils/apiClient.js';
import { unpackExperienceAdditionalInfo } from '../utils/experienceWebUrl.js';
import { getCompanyById } from './getApi.js';

const withPageQuery = (endpoint, pageable = { page: 0, size: 100 }) => {
    const page = typeof pageable.page === 'number' ? pageable.page : 0;
    const size = typeof pageable.size === 'number' ? pageable.size : 100;
    return `${endpoint}?page=${page}&size=${size}`;
};

const pageItems = (resp) => {
    if (Array.isArray(resp?.data)) return resp.data;
    if (Array.isArray(resp?.content)) return resp.content;
    if (Array.isArray(resp?.skills)) return resp.skills;
    if (Array.isArray(resp?.items)) return resp.items;
    if (Array.isArray(resp?.results)) return resp.results;
    if (Array.isArray(resp)) return resp;
    return [];
};

/**
 * GET /public/vitrina/home — лендинг без авторизации.
 * Не через apiClient: 401 не должен выкидывать с главной.
 * Бэкенд отдаёт только catalogVisible + publicProfileConsent.
 */
export const getPublicHomeVitrina = async () => {
    const response = await fetch(`${API_BASE_URL}public/vitrina/home`, {
        method: 'GET',
        credentials: 'include',
    });
    if (!response.ok) {
        const err = new Error(`vitrina/home failed: ${response.status}`);
        err.status = response.status;
        throw err;
    }
    let data = {};
    const contentType = response.headers.get('content-type');
    if (contentType?.includes('application/json')) {
        try {
            data = await response.json();
        } catch {
            data = {};
        }
    }
    return {
        students: Array.isArray(data?.students) ? data.students : [],
        projects: Array.isArray(data?.projects) ? data.projects : [],
    };
};

/**
 * Для главной / каталога: только видимые в каталоге.
 * Не требуем publicProfileConsent — иначе список часто пустой;
 * неодобренные обычно с catalogVisible=false и сюда не попадут.
 */
const CATALOG_CARD_FILTER = {
    catalogVisible: true,
};

export const getAllStudents = async () => {
    try {
        const pageSize = 200;
        const maxPages = 200;
        const byId = new Map();

        const cardOpts = { skipAuthRedirect: true };
        const first = await filterStudentCardsPage(
            CATALOG_CARD_FILTER,
            { page: 0, size: pageSize },
            cardOpts,
        );
        const totalPages = typeof first.totalPages === 'number' ? first.totalPages : 0;
        const pagesToFetch = Math.min(totalPages, maxPages);

        for (const s of first.data) {
            const key = s?.id != null ? String(s.id) : JSON.stringify(s);
            if (!byId.has(key)) byId.set(key, s);
        }

        for (let page = 1; page < pagesToFetch; page += 1) {
            const res = await filterStudentCardsPage(
                CATALOG_CARD_FILTER,
                { page, size: pageSize },
                cardOpts,
            );
            for (const s of res.data) {
                const key = s?.id != null ? String(s.id) : JSON.stringify(s);
                if (!byId.has(key)) byId.set(key, s);
            }
        }

        return Array.from(byId.values());
    } catch (error) {
        if (error.requiresAuth) {
            throw error;
        }
        throw error;
    }
};

export const getStudentById = async (id) => {
    try {
        const data = await apiClientJson(`student/${id}`, {
            method: 'GET',
        });
        return data;
    } catch (error) {
        if (error.requiresAuth) {
            throw error;
        }
        throw error;
    }
};

export const getPortfolioByStudentId = async (studentId) => {
    try {
        const data = await apiClientJson(withPageQuery('portfolio/filter'), {
            method: 'POST',
            body: JSON.stringify({ studentId }),
        });
        return pageItems(data);
    } catch (error) {
        return [];
    }
};

export const getInstitutionById = async (id) => {
    try {
        const data = await apiClientJson(`institution/${id}`, {
            method: 'GET',
        });
        return data;
    } catch (error) {
        throw error;
    }
};

export const getInstitutionsByStudentId = async (studentId) => {
    try {
        const data = await apiClientJson(withPageQuery('institution/filter'), {
            method: 'POST',
            body: JSON.stringify({ studentId }),
        });
        return pageItems(data);
    } catch (error) {
        return [];
    }
};

export const getExperienceById = async (id) => {
    try {
        const data = await apiClientJson(`experience/${id}`, {
            method: 'GET',
        });
        return data;
    } catch (error) {
        throw error;
    }
};

export const getExperienceByStudentId = async (studentId) => {
    try {
        const data = await apiClientJson(withPageQuery('experience/filter'), {
            method: 'POST',
            body: JSON.stringify({ studentId }),
        });
        return pageItems(data);
    } catch (error) {
        return [];
    }
};

const resolveCompanyMeta = async (experienceList) => {
    const companyIds = [
        ...new Set(
            experienceList
                .map((item) => item?.companyId)
                .filter((id) => id != null && id !== 0)
        ),
    ];

    const companyMetaById = new Map();

    await Promise.all(
        companyIds.map(async (companyId) => {
            try {
                const company = await getCompanyById(companyId);
                companyMetaById.set(companyId, {
                    name: (company?.name || '').toString().trim(),
                    webUrl: (company?.webUrl || company?.link || company?.url || '').toString().trim(),
                });
            } catch {
                companyMetaById.set(companyId, { name: '', webUrl: '' });
            }
        })
    );

    return companyMetaById;
};

export const getExperienceDetailsByStudentId = async (studentId) => {
    try {
        const experienceList = await getExperienceByStudentId(studentId);
        if (!Array.isArray(experienceList) || experienceList.length === 0) {
            return [];
        }

        const companyMetaById = await resolveCompanyMeta(experienceList);

        return experienceList
            .map((item) => {
                if (!item || typeof item !== 'object') {
                    return null;
                }

                const experience = item.experience || {};
                const companyId = item.companyId;
                const endDateRaw = experience.endDate ?? item.endDate ?? '';
                const endDate = endDateRaw
                    ? String(endDateRaw)
                    : (experience.current || item.current ? 'по настоящее время' : '');
                const companyMeta = companyId != null && companyId !== 0
                    ? (companyMetaById.get(companyId) || { name: '', webUrl: '' })
                    : { name: '', webUrl: '' };

                const rawId = item.id ?? experience.id ?? item.experienceId ?? null;
                const numericId = Number(rawId);
                const id = Number.isFinite(numericId) && numericId > 0
                    ? numericId
                    : (rawId != null && String(rawId).trim() && !String(rawId).startsWith('exp-')
                        ? rawId
                        : null);

                const packedInfo = unpackExperienceAdditionalInfo(
                    experience.additionalInfo || item.additionalInfo || '',
                );
                const webUrl = (
                    experience.webUrl
                    || item.webUrl
                    || experience.companyUrl
                    || item.companyUrl
                    || experience.link
                    || item.link
                    || packedInfo.webUrl
                    || companyMeta.webUrl
                    || ''
                ).toString().trim();

                const experienceTypeRaw = (
                    experience.experienceType
                    || item.experienceType
                    || experience.type
                    || item.type
                    || 'WORK'
                ).toString().toUpperCase();
                const experienceType = experienceTypeRaw === 'PROJECT' ? 'PROJECT' : 'WORK';

                return {
                    id,
                    companyId,
                    position: (experience.position || item.position || '').toString().trim(),
                    company: companyMeta.name,
                    description: packedInfo.description,
                    webUrl: webUrl || (item.companyWebsite || '').toString().trim(),
                    startDate: experience.startDate || item.startDate || '',
                    endDate,
                    current: Boolean(experience.current || item.current || !endDateRaw),
                    experienceType,
                    activityKind: experienceType === 'PROJECT' ? 'project' : 'work',
                };
            })
            .filter((item) => item !== null);
    } catch {
        return [];
    }
};

const toPageResponse = (resp, pageable) => {
    const page = typeof pageable?.page === 'number' ? pageable.page : 0;
    const size = typeof pageable?.size === 'number' ? pageable.size : 100;
    return {
        data: pageItems(resp),
        page: typeof resp?.page === 'number' ? resp.page : page,
        size: typeof resp?.size === 'number' ? resp.size : size,
        totalElements: typeof resp?.totalElements === 'number' ? resp.totalElements : 0,
        totalPages: typeof resp?.totalPages === 'number' ? resp.totalPages : 0,
    };
};

/** POST /education/filter — справочник вузов. Тело FilterEducationReq, pageable в query. */
export const filterEducation = async (filterReq = {}, pageable = { page: 0, size: 100 }) => {
    const resp = await apiClientJson(withPageQuery('education/filter', pageable), {
        method: 'POST',
        body: JSON.stringify(filterReq),
    });
    return toPageResponse(resp, pageable);
};

export const getAllEducation = async () => {
    const pageRes = await filterEducation({}, { page: 0, size: 1000 });
    return pageRes.data;
};

/** POST /education — справочник (institution, additionalInfo, webUrl). */
export const createEducation = (body) =>
    apiClientJson('education', {
        method: 'POST',
        body: JSON.stringify(body),
        skipSessionClearOn403: true,
    });

const normalizeEducationWebUrl = (raw) => {
    const value = String(raw || '').trim();
    if (!value) return 'https://example.com';
    if (/^https?:\/\//i.test(value)) return value.slice(0, 255);
    return `https://${value}`.slice(0, 255);
};

const pickEducationId = (items, name) => {
    const trimmed = name.trim().toLowerCase();
    if (!trimmed || !Array.isArray(items)) return null;
    const exact = items.find(
        (item) => (item?.institution || '').trim().toLowerCase() === trimmed,
    );
    if (exact?.id != null) {
        const id = Number(exact.id);
        return Number.isFinite(id) && id > 0 ? id : null;
    }
    const partial = items.find((item) => {
        const label = (item?.institution || '').trim().toLowerCase();
        return label.includes(trimmed) || trimmed.includes(label);
    });
    if (partial?.id != null) {
        const id = Number(partial.id);
        return Number.isFinite(id) && id > 0 ? id : null;
    }
    return null;
};

/** Найти id образовательной организации в справочнике. */
export const findEducationIdByName = async (name) => {
    const trimmed = name?.trim();
    if (!trimmed) return null;
    try {
        const pageRes = await filterEducation({ institution: trimmed }, { page: 0, size: 50 });
        const items = Array.isArray(pageRes?.data) ? pageRes.data : [];
        return pickEducationId(items, trimmed);
    } catch {
        return null;
    }
};

/**
 * Нужен educationId > 0 для POST /institution (иначе бэкенд ищет id 0 → NOT_FOUND).
 * Сначала ищем в справочнике /education, при отсутствии пробуем POST /education.
 * options: { webUrl, additionalInfo } — для AddEducationReq.
 */
export const resolveEducationId = async (institutionName, existingId, localCatalog = [], options = {}) => {
    const fromEntry = Number(existingId);
    if (Number.isFinite(fromEntry) && fromEntry > 0) return fromEntry;

    const trimmed = institutionName?.trim() || '';
    if (!trimmed) {
        const err = new Error('Укажите образовательную организацию');
        err.status = 400;
        throw err;
    }

    const fromLocal = pickEducationId(localCatalog, trimmed);
    if (fromLocal) return fromLocal;

    const found = await findEducationIdByName(trimmed);
    if (found) return found;

    const additionalInfo = String(options.additionalInfo || '').trim().slice(0, 2000)
        || trimmed.slice(0, 2000)
        || 'Учебное заведение';

    try {
        const created = await createEducation({
            institution: trimmed.slice(0, 255),
            additionalInfo,
            webUrl: normalizeEducationWebUrl(options.webUrl),
        });
        const id = Number(created?.id);
        if (Number.isFinite(id) && id > 0) return id;
    } catch (e) {
        if (e?.status === 403) {
            const err = new Error(
                'Организация не найдена в справочнике. Выберите её из подсказок или попросите администратора добавить.',
            );
            err.status = 403;
            throw err;
        }
        throw e;
    }

    const err = new Error(
        'Не удалось определить организацию. Выберите её из списка.',
    );
    err.status = 400;
    throw err;
};

export const getEducationById = async (id) => {
    try {
        const data = await apiClientJson(`education/${id}`, {
            method: 'GET',
        });
        return data;
    } catch (error) {
        throw error;
    }
};

/**
 * InstitutionDTO: { educationId, studentId, institution: InstitutionRes }.
 * Имя/сайт учреждения — из справочника GET /education/{educationId}.
 */
export const getEducationDetailsByStudentId = async (studentId) => {
    try {
        const educationList = await apiClientJson(withPageQuery('institution/filter'), {
            method: 'POST',
            body: JSON.stringify({ studentId }),
        });

        const educationArray = pageItems(educationList);

        const educationDetails = await Promise.all(
            educationArray.map(async (edu) => {
                if (!edu || typeof edu !== 'object') return null;
                try {
                    const institution = edu.institution && typeof edu.institution === 'object'
                        ? edu.institution
                        : {};
                    const educationIdRaw = edu.educationId ?? institution.educationId ?? null;
                    const educationIdNum = Number(educationIdRaw);
                    const educationId = Number.isFinite(educationIdNum) && educationIdNum > 0
                        ? educationIdNum
                        : null;
                    const recordIdRaw = institution.id ?? edu.id ?? null;
                    const recordIdNum = Number(recordIdRaw);
                    const recordId = Number.isFinite(recordIdNum) && recordIdNum > 0
                        ? recordIdNum
                        : null;

                    if (!educationId && !recordId) return null;

                    let details = null;
                    if (educationId) {
                        try {
                            details = await getEducationById(educationId);
                        } catch {
                            details = null;
                        }
                    }

                    const educationTypeRaw = (
                        institution.educationType
                        || edu.educationType
                        || 'STATE'
                    ).toString().toUpperCase();
                    const catalogInfo = String(details?.additionalInfo || '').trim();
                    const isPlaceholderInfo = !catalogInfo
                        || /^добавлено студентом$/i.test(catalogInfo)
                        || catalogInfo === String(details?.institution || '').trim();

                    return {
                        // id записи обучения студента (для PUT/DELETE /institution/{id})
                        id: recordId,
                        educationId,
                        institutionId: recordId,
                        institution: details?.institution || '',
                        webUrl: details?.webUrl || '',
                        startYear: institution.startYear ?? edu.startYear,
                        endYear: institution.endYear ?? edu.endYear,
                        educationType: educationTypeRaw === 'COURSE' ? 'COURSE' : 'STATE',
                        direction: institution.direction || edu.direction || '',
                        educationLevel: institution.educationLevel || edu.educationLevel || '',
                        additionalInfo: isPlaceholderInfo ? '' : catalogInfo,
                    };
                } catch {
                    return null;
                }
            }),
        );

        return educationDetails.filter((item) => item !== null);
    } catch {
        return [];
    }
};

export const getEducationByStudentId = async (studentId) => {
    try {
        const data = await apiClientJson(withPageQuery('institution/filter'), {
            method: 'POST',
            body: JSON.stringify({ studentId }),
        });
        return pageItems(data);
    } catch (error) {
        return [];
    }
};

export const getAllExperience = async () => {
    try {
        const data = await apiClientJson(withPageQuery('experience/filter', { page: 0, size: 1000 }), {
            method: 'POST',
            body: JSON.stringify({}),
        });
        return pageItems(data);
    } catch (error) {
        throw error;
    }
};

export const getSkillById = async (id) => {
    try {
        const data = await apiClientJson(`skill/${id}`, {
            method: 'GET',
        });
        return data;
    } catch (error) {
        throw error;
    }
};

export const getSkillsByStudentId = async (studentId) => {
    try {
        const data = await apiClientJson(`student/${studentId}`, { method: 'GET' });
        return Array.isArray(data?.skills) ? data.skills : [];
    } catch (error) {
        return [];
    }
};

export const sendStudentRequest = async () => {
    const err = new Error('Заявки временно недоступны');
    err.status = 0;
    throw err;
};

export const createRecruiterRequest = async (recruiterData) => {
    try {
        const data = await apiClientJson('recruiter', {
            method: 'POST',
            body: JSON.stringify(recruiterData)
        });
        return data;
    } catch (error) {
        throw error;
    }
};

/**
 * POST /student/filter
 * В API pageable обязателен в query: ?page=0&size=200
 * Ответ: PageResponseStudentDTO { data, page, size, totalElements, totalPages }
 */
export const filterStudentsPage = async (filterReq = {}, pageable = { page: 0, size: 100 }) => {
    try {
        const page = typeof pageable.page === 'number' ? pageable.page : 0;
        const size = typeof pageable.size === 'number' ? pageable.size : 100;

        const resp = await apiClientJson(`student/filter?page=${page}&size=${size}`, {
            method: 'POST',
            body: JSON.stringify(filterReq)
        });

        return {
            data: Array.isArray(resp?.data) ? resp.data : [],
            page: typeof resp?.page === 'number' ? resp.page : page,
            size: typeof resp?.size === 'number' ? resp.size : size,
            totalElements: typeof resp?.totalElements === 'number' ? resp.totalElements : 0,
            totalPages: typeof resp?.totalPages === 'number' ? resp.totalPages : 0,
        };
    } catch (error) {
        if (error.requiresAuth) {
            throw error;
        }
        throw error;
    }
};

/**
 * Back-compat: раньше filterStudents() возвращал просто массив.
 * Оставляем, но теперь использует правильный pageable в query.
 */
export const filterStudents = async (filterReq = {}) => {
    const pageRes = await filterStudentsPage(filterReq, { page: 0, size: 100 });
    return pageRes.data;
};

/**
 * POST /student/cardsFilter
 * Ответ: PageResponseStudentCardDTO { data, page, size, totalElements, totalPages }
 */
export const filterStudentCardsPage = async (
    filterReq = {},
    pageable = { page: 0, size: 100 },
    options = {},
) => {
    const page = typeof pageable.page === 'number' ? pageable.page : 0;
    const size = typeof pageable.size === 'number' ? pageable.size : 100;
    const resp = await apiClientJson(`student/cardsFilter?page=${page}&size=${size}`, {
        method: 'POST',
        body: JSON.stringify(filterReq),
        skipAuthRedirect: options.skipAuthRedirect === true,
    });

    return {
        data: Array.isArray(resp?.data) ? resp.data : [],
        page: typeof resp?.page === 'number' ? resp.page : page,
        size: typeof resp?.size === 'number' ? resp.size : size,
        totalElements: typeof resp?.totalElements === 'number' ? resp.totalElements : 0,
        totalPages: typeof resp?.totalPages === 'number' ? resp.totalPages : 0,
    };
};

/**
 * POST /public/students/cards — публичный каталог без JWT (permitAll).
 * Сервер всегда режет по publicProfileConsent=true и catalogVisible=true.
 * Нужен неодобренным студентам: /student/cardsFilter им отдаёт только себя.
 */
export const filterPublicStudentCardsPage = async (
    filterReq = {},
    pageable = { page: 0, size: 100 },
) => {
    const page = typeof pageable.page === 'number' ? pageable.page : 0;
    const size = typeof pageable.size === 'number' ? pageable.size : 100;
    const response = await fetch(
        `${API_BASE_URL}public/students/cards?page=${page}&size=${size}`,
        {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(filterReq ?? {}),
        },
    );
    if (!response.ok) {
        const err = new Error(`public/students/cards failed: ${response.status}`);
        err.status = response.status;
        throw err;
    }
    let resp = {};
    const contentType = response.headers.get('content-type');
    if (contentType?.includes('application/json')) {
        try {
            resp = await response.json();
        } catch {
            resp = {};
        }
    }
    return {
        data: Array.isArray(resp?.data) ? resp.data : pageItems(resp),
        page: typeof resp?.page === 'number' ? resp.page : page,
        size: typeof resp?.size === 'number' ? resp.size : size,
        totalElements: typeof resp?.totalElements === 'number' ? resp.totalElements : 0,
        totalPages: typeof resp?.totalPages === 'number' ? resp.totalPages : 0,
    };
};

/**
 * Получение всех специальностей с пагинацией.
 * Пробуем стандартный pageable endpoint, затем fallback без пагинации.
 */
export const getAllSpecialities = async () => {
    const pageSize = 200;
    const maxPages = 200;

    try {
        const byId = new Map();
        const first = await apiClientJson(`speciality/filter?page=0&size=${pageSize}`, {
            method: 'POST',
            body: JSON.stringify({})
        });

        const firstData = Array.isArray(first?.data) ? first.data : [];
        const totalPages = typeof first?.totalPages === 'number' ? first.totalPages : 1;
        const pagesToFetch = Math.min(totalPages, maxPages);

        for (const s of firstData) {
            if (s?.id != null) byId.set(String(s.id), s);
        }

        for (let page = 1; page < pagesToFetch; page += 1) {
            const res = await apiClientJson(`speciality/filter?page=${page}&size=${pageSize}`, {
                method: 'POST',
                body: JSON.stringify({})
            });
            const pageData = Array.isArray(res?.data) ? res.data : [];
            for (const s of pageData) {
                if (s?.id != null) byId.set(String(s.id), s);
            }
        }

        return Array.from(byId.values());
    } catch (_) {
        const fallback = await apiClientJson('speciality', { method: 'GET' });
        if (Array.isArray(fallback)) return fallback;
        if (Array.isArray(fallback?.data)) return fallback.data;
        return [];
    }
};

export const getPortfolioById = async (id) => {
    try {
        const data = await apiClientJson(`portfolio/${id}`, {
            method: 'GET',
        });
        return data;
    } catch (error) {
        throw error;
    }
};

/** POST /portfolio — студент только на свою карточку. */
export const createPortfolio = (body) =>
    apiClientJson('portfolio', {
        method: 'POST',
        body: JSON.stringify(body),
    });

export const updatePortfolio = (id, body) =>
    apiClientJson(`portfolio/${id}`, {
        method: 'PUT',
        body: JSON.stringify(body),
    });

export const deletePortfolio = (id) =>
    apiClientJson(`portfolio/${id}`, { method: 'DELETE' });

/** POST /skill/filter — справочник навыков. FilterSkillReq: { name }. */
export const filterSkills = async (filterReq = {}, pageable = { page: 0, size: 200 }) => {
    const resp = await apiClientJson(withPageQuery('skill/filter', pageable), {
        method: 'POST',
        body: JSON.stringify(filterReq ?? {}),
    });
    return toPageResponse(resp, pageable);
};

/** Весь справочник навыков (несколько страниц при необходимости). */
export const getAllSkills = async ({ throwOnError = false } = {}) => {
    const pageSize = 200;
    const maxPages = 20;
    const byId = new Map();

    try {
        const first = await filterSkills({}, { page: 0, size: pageSize });
        (Array.isArray(first?.data) ? first.data : []).forEach((skill) => {
            if (skill?.id == null) return;
            byId.set(String(skill.id), skill);
        });

        const totalPages = Math.min(
            typeof first?.totalPages === 'number' && first.totalPages > 0 ? first.totalPages : 1,
            maxPages,
        );

        for (let page = 1; page < totalPages; page += 1) {
            const next = await filterSkills({}, { page, size: pageSize });
            (Array.isArray(next?.data) ? next.data : []).forEach((skill) => {
                if (skill?.id == null) return;
                byId.set(String(skill.id), skill);
            });
        }
    } catch (error) {
        if (throwOnError) throw error;
    }

    return [...byId.values()];
};

export const createCompany = (body) =>
    apiClientJson('company', {
        method: 'POST',
        body: JSON.stringify(body),
        skipSessionClearOn403: true,
    });

/** POST /company/filter — поиск компаний по имени. */
export const filterCompanies = async (filterReq = {}, pageable = { page: 0, size: 20 }) => {
    const resp = await apiClientJson(withPageQuery('company/filter', pageable), {
        method: 'POST',
        body: JSON.stringify(filterReq),
        skipSessionClearOn403: true,
    });
    return pageItems(resp);
};

export const getAllCompanies = async () => {
    try {
        return await filterCompanies({}, { page: 0, size: 500 });
    } catch {
        return [];
    }
};

/** Найти id компании по точному имени (без учёта регистра). */
export const findCompanyIdByName = async (name) => {
    const trimmed = name?.trim();
    if (!trimmed) return null;
    try {
        const items = await filterCompanies({ name: trimmed }, { page: 0, size: 30 });
        const exact = items.find(
            (item) => (item?.name || '').trim().toLowerCase() === trimmed.toLowerCase(),
        );
        const id = exact?.id != null ? Number(exact.id) : NaN;
        return Number.isFinite(id) && id > 0 ? id : null;
    } catch {
        return null;
    }
};

/**
 * Нужен companyId > 0 (бэкенд: @Positive — «должно быть больше 0»).
 * Ищем в справочнике, иначе пробуем создать.
 */
export const resolveCompanyId = async (companyName, existingId) => {
    const fromEntry = Number(existingId);
    if (Number.isFinite(fromEntry) && fromEntry > 0) return fromEntry;

    const trimmed = companyName?.trim() || '';
    if (!trimmed) {
        const err = new Error('Укажите компанию');
        err.status = 400;
        throw err;
    }

    const found = await findCompanyIdByName(trimmed);
    if (found) return found;

    try {
        const created = await createCompany({ name: trimmed });
        const id = Number(created?.id);
        if (Number.isFinite(id) && id > 0) return id;
    } catch (e) {
        if (e?.status === 403) {
            const err = new Error(
                'Компания не найдена в справочнике. Выберите компанию из подсказок или попросите администратора добавить её.',
            );
            err.status = 403;
            throw err;
        }
        throw e;
    }

    const err = new Error('Не удалось определить компанию. Выберите её из списка.');
    err.status = 400;
    throw err;
};

/** POST /experience — AddExperienceReq → ExperienceDTO */
export const createExperience = (body) =>
    apiClientJson('experience', {
        method: 'POST',
        body: JSON.stringify(body),
    });

export const updateExperience = (id, body) =>
    apiClientJson(`experience/${id}`, {
        method: 'PUT',
        body: JSON.stringify(body),
    });

export const deleteExperience = (id) =>
    apiClientJson(`experience/${id}`, { method: 'DELETE' });

/** POST /institution — AddInstitutionReq (educationType: STATE|COURSE) → InstitutionDTO */
export const createInstitution = (body) =>
    apiClientJson('institution', {
        method: 'POST',
        body: JSON.stringify(body),
    });

export const updateInstitution = (id, body) =>
    apiClientJson(`institution/${id}`, {
        method: 'PUT',
        body: JSON.stringify(body),
    });

export const deleteInstitution = (id) =>
    apiClientJson(`institution/${id}`, { method: 'DELETE' });