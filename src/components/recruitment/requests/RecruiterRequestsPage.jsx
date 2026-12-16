import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Header from '../../header/Header.jsx';
import { Button } from '../../../../design-system/components.jsx';
import { EmptyState, ListTabs } from '../../../../design-system/list-patterns.jsx';
import { Icon } from '../../../../design-system/icons/index.jsx';
import RequestCard from './RequestCard.jsx';
import RequestFilters from './RequestFilters.jsx';
import ResponsesList from './ResponsesList.jsx';
import {
    parseDate,
    requestTitle,
    responseDateValue,
    sortResponseDate,
} from './requestUtils.js';
import { getAllSpecialities } from '../../../services/studentApi.js';
import {
    acceptRecruitmentResponse,
    archiveRecruitmentRequest,
    closeRecruitmentRequest,
    filterRecruitmentRequests,
    listCatalogCities,
    listRecruitmentResponses,
    rejectRecruitmentResponse,
} from '../../../services/recruitmentApi.js';
import './requestsList.css';

const PAGE_SIZE = 100;
const MAX_PAGES = 10;
const MAX_REQUESTS_WITH_RESPONSES = 200;

const REQUEST_FILTERS = [
    { id: '', label: 'Все' },
    { id: 'OPEN', label: 'Открытые' },
    { id: 'CLOSED', label: 'Закрытые' },
    { id: 'DRAFT', label: 'Черновики' },
    { id: 'ARCHIVED', label: 'Архив' },
];

const RESPONSE_FILTERS = [
    { id: '', label: 'Все' },
    { id: 'PENDING', label: 'Ждут решения' },
    { id: 'ACCEPTED', label: 'Приняты' },
    { id: 'REJECTED', label: 'Отклонены' },
];

async function loadAllRequests() {
    const rows = [];
    let page = 0;
    let totalPages = 1;

    do {
        const result = await filterRecruitmentRequests({ page, size: PAGE_SIZE });
        rows.push(...(result.data || []));
        totalPages = Math.max(1, Number(result.totalPages) || 1);
        page += 1;
    } while (page < totalPages && page < MAX_PAGES);

    const seen = new Set();
    return rows.filter((row) => {
        if (row?.id == null || row.id === '') return false;
        const key = String(row.id);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}

async function mapWithConcurrency(items, limit, worker) {
    const result = new Array(items.length);
    let cursor = 0;
    const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
        while (cursor < items.length) {
            const index = cursor;
            cursor += 1;
            result[index] = await worker(items[index], index);
        }
    });
    await Promise.all(workers);
    return result;
}

const RecruiterRequestsPage = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const generation = useRef(0);
    const responsesPanel = useRef(null);
    const focusResponsesPanel = useRef(false);

    const [tab, setTab] = useState('requests');
    const [statusFilter, setStatusFilter] = useState('');
    const [sortValue, setSortValue] = useState('newest');
    const [responseStatusFilter, setResponseStatusFilter] = useState('');
    const [responseSortValue, setResponseSortValue] = useState('request');
    const [responseRequestFilter, setResponseRequestFilter] = useState('');

    const [requests, setRequests] = useState([]);
    const [responses, setResponses] = useState([]);
    const [responseStates, setResponseStates] = useState({});
    const [specialities, setSpecialities] = useState([]);
    const [cities, setCities] = useState([]);

    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [actionError, setActionError] = useState('');
    const [notice, setNotice] = useState('');
    const [dictionaryWarning, setDictionaryWarning] = useState('');
    const [truncatedResponses, setTruncatedResponses] = useState(false);
    const [archivingId, setArchivingId] = useState(null);
    const [busyResponse, setBusyResponse] = useState(null);

    const load = useCallback(async () => {
        const token = generation.current + 1;
        generation.current = token;
        setLoading(true);
        setLoadError('');
        setActionError('');

        const [specialityResult, cityResult] = await Promise.allSettled([
            getAllSpecialities(),
            listCatalogCities(),
        ]);

        if (generation.current !== token) return;

        const specialityList = specialityResult.status === 'fulfilled'
            ? specialityResult.value || []
            : [];
        const cityList = cityResult.status === 'fulfilled'
            ? cityResult.value || []
            : [];

        setSpecialities(specialityList);
        setCities(cityList);
        setDictionaryWarning(
            [specialityResult, cityResult].some((item) => item.status === 'rejected')
                ? 'Справочники специальностей и городов временно недоступны — названия в карточках могут быть неполными.'
                : '',
        );

        try {
            const rows = await loadAllRequests();
            if (generation.current !== token) return;

            const withResponses = rows.slice(0, MAX_REQUESTS_WITH_RESPONSES);
            const nextStates = {};
            rows.forEach((row, index) => {
                nextStates[String(row.id)] = index < withResponses.length ? 'ok' : 'skipped';
            });

            const responseResults = await mapWithConcurrency(withResponses, 6, async (request) => {
                try {
                    const list = await listRecruitmentResponses(request.id, {
                        skipAuthRedirect: true,
                        skipSessionClearOn403: true,
                    });
                    return { ok: true, list };
                } catch (requestError) {
                    return { ok: false, error: requestError };
                }
            });

            if (generation.current !== token) return;

            const nextResponses = [];
            responseResults.forEach((entry, index) => {
                const request = withResponses[index];
                const key = String(request.id);
                if (!entry.ok) {
                    nextStates[key] = 'error';
                    return;
                }
                nextStates[key] = 'ok';
                (entry.list || []).forEach((response) => {
                    nextResponses.push({
                        ...response,
                        requestId: request.id,
                        request,
                        requestTitle: requestTitle(request, specialityList),
                    });
                });
            });

            setRequests(rows);
            setResponses(nextResponses);
            setResponseStates(nextStates);
            setTruncatedResponses(rows.length > withResponses.length);
        } catch (failure) {
            if (generation.current !== token) return;
            setRequests([]);
            setResponses([]);
            setResponseStates({});
            setTruncatedResponses(false);
            setLoadError(failure?.message || 'Не удалось загрузить заявки');
        } finally {
            if (generation.current === token) setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
        return () => {
            generation.current += 1;
        };
    }, [load]);

    useEffect(() => {
        const message = location.state?.notice;
        if (!message) return;
        setNotice(message);
        navigate(location.pathname, { replace: true, state: null });
    }, [location.pathname, location.state, navigate]);

    useEffect(() => {
        if (tab !== 'responses' || !focusResponsesPanel.current) return;
        focusResponsesPanel.current = false;
        responsesPanel.current?.focus();
    }, [tab]);

    const responseCounts = useMemo(() => {
        const counts = {};
        responses.forEach((response) => {
            const key = String(response.requestId);
            counts[key] = (counts[key] || 0) + 1;
        });
        return counts;
    }, [responses]);

    const requestStats = useMemo(() => {
        const stats = {};
        requests.forEach((request) => {
            stats[String(request.id)] = {
                needed: Number(request.studentCount) || 0,
                total: 0,
                accepted: 0,
            };
        });
        responses.forEach((response) => {
            const item = stats[String(response.requestId)];
            if (!item) return;
            item.total += 1;
            if (response.status === 'ACCEPTED') item.accepted += 1;
        });
        return stats;
    }, [requests, responses]);

    const hasUpdatedAt = useMemo(
        () => requests.some((request) => request.updatedAt || request.lastModified || request.modifiedAt),
        [requests],
    );

    const hasResponseDates = useMemo(
        () => responses.some((response) => responseDateValue(response)),
        [responses],
    );

    const requestSortOptions = useMemo(() => [
        { id: 'newest', label: 'По дате публикации' },
        { id: 'oldest', label: 'По дате публикации (старые)' },
        { id: 'responses', label: 'По количеству откликов' },
        ...(hasUpdatedAt ? [{ id: 'updated', label: 'По дате изменения' }] : []),
    ], [hasUpdatedAt]);

    const responseSortOptions = useMemo(() => [
        { id: 'request', label: 'По заявке' },
        { id: 'status', label: 'По статусу' },
        ...(hasResponseDates ? [{ id: 'newest', label: 'Сначала новые' }] : []),
    ], [hasResponseDates]);

    const filteredRequests = useMemo(() => {
        const rows = statusFilter
            ? requests.filter((request) => request.status === statusFilter)
            : [...requests];

        const requestTime = (request) => {
            if (sortValue === 'updated') {
                const updated = parseDate(
                    request.updatedAt || request.lastModified || request.modifiedAt,
                );
                if (updated) return updated.getTime();
            }
            const published = parseDate(request.publishedFrom);
            if (published) return published.getTime();
            const id = Number(request.id);
            return Number.isFinite(id) ? id : 0;
        };

        if (sortValue === 'responses') {
            rows.sort((first, second) => (
                (responseCounts[String(second.id)] || 0)
                - (responseCounts[String(first.id)] || 0)
            ));
        } else if (sortValue === 'oldest') {
            rows.sort((first, second) => requestTime(first) - requestTime(second));
        } else {
            rows.sort((first, second) => requestTime(second) - requestTime(first));
        }

        return rows;
    }, [requests, statusFilter, sortValue, responseCounts]);

    const filteredResponses = useMemo(() => {
        let rows = responseRequestFilter
            ? responses.filter((response) => String(response.requestId) === String(responseRequestFilter))
            : [...responses];

        if (responseStatusFilter) {
            rows = rows.filter((response) => response.status === responseStatusFilter);
        }

        if (responseSortValue === 'newest') {
            rows.sort((first, second) => sortResponseDate(second) - sortResponseDate(first));
        } else if (responseSortValue === 'status') {
            const order = { PENDING: 0, ACCEPTED: 1, REJECTED: 2 };
            rows.sort((first, second) => (
                (order[first.status] ?? 9) - (order[second.status] ?? 9)
            ));
        } else {
            rows.sort((first, second) => (
                String(first.requestTitle || '').localeCompare(String(second.requestTitle || ''), 'ru')
            ));
        }

        return rows;
    }, [responses, responseRequestFilter, responseStatusFilter, responseSortValue]);

    const activeResponseRequest = useMemo(
        () => requests.find((request) => String(request.id) === String(responseRequestFilter)) || null,
        [requests, responseRequestFilter],
    );

    const responseErrorCount = useMemo(
        () => Object.values(responseStates).filter((state) => state === 'error').length,
        [responseStates],
    );

    const handleTabChange = (nextTab) => {
        setTab(nextTab);
        setNotice('');
        setActionError('');
    };

    const handleOpenResponses = (request) => {
        focusResponsesPanel.current = true;
        setTab('responses');
        setResponseStatusFilter('');
        setResponseRequestFilter(request?.id == null ? '' : String(request.id));
        setNotice('');
        setActionError('');
    };

    const handleClearResponseRequest = () => {
        setResponseRequestFilter('');
    };

    async function handleClose(request) {
        if (!request?.id || request.status !== 'OPEN' || archivingId) return;
        if (!window.confirm('Закрыть набор по этой заявке?')) return;
        setArchivingId(String(request.id));
        setActionError('');
        setNotice('');
        try {
            await closeRecruitmentRequest(request.id);
            setRequests((current) => current.map((row) => (
                String(row.id) === String(request.id) ? { ...row, status: 'CLOSED' } : row
            )));
            setNotice('Заявка закрыта');
        } catch (failure) {
            setActionError(failure.message || 'Не удалось закрыть заявку');
        } finally {
            setArchivingId(null);
        }
    }

    async function handleArchive(request) {
        if (!request?.id) return;
        if (request.status !== 'OPEN' && request.status !== 'CLOSED') return;

        const confirmed = window.confirm(
            'Отправить заявку в архив?',
        );
        if (!confirmed) return;

        setArchivingId(String(request.id));
        setNotice('');
        setActionError('');
        try {
            await archiveRecruitmentRequest(request.id);
            setRequests((current) => current.map((row) => (
                String(row.id) === String(request.id) ? { ...row, status: 'ARCHIVED' } : row
            )));
            setNotice('Заявка отправлена в архив');
        } catch (archiveError) {
            setActionError(archiveError?.message || 'Не удалось отправить заявку в архив');
        } finally {
            setArchivingId(null);
        }
    }

    async function handleDecision(response, accept) {
        if (busyResponse || !response || response.id == null || response.requestId == null) return;
        if (response.status !== 'PENDING' || response.request?.status !== 'OPEN') return;

        const stats = requestStats[String(response.requestId)];
        if (accept && stats && stats.needed > 0 && stats.accepted >= stats.needed) {
            setActionError('Все места по заявке уже заняты');
            return;
        }

        setBusyResponse({ id: response.id, requestId: response.requestId });
        setNotice('');
        setActionError('');
        try {
            if (accept) {
                await acceptRecruitmentResponse(response.requestId, response.id);
            } else {
                await rejectRecruitmentResponse(response.requestId, response.id);
            }
            setResponses((current) => current.map((row) => (
                String(row.id) === String(response.id)
                    && String(row.requestId) === String(response.requestId)
                    ? { ...row, status: accept ? 'ACCEPTED' : 'REJECTED' }
                    : row
            )));
            setNotice(accept ? 'Отклик принят' : 'Отклик отклонён');
        } catch (decisionError) {
            setActionError(decisionError?.message || 'Не удалось обновить отклик');
        } finally {
            setBusyResponse(null);
        }
    }

    const inbox = <Icon name="request-inbox" source="product" size={24} />;
    const createButton = (
        <Button as={Link} to="/recruitment-requests/new">
            <Icon name="plus" />
            Создать заявку
        </Button>
    );

    return (
        <div className="requestsList ds" data-role="employer">
            <Header />
            <main className="requestsList__main">
                <header className="requestsList__heading">
                    <h1>Мои заявки</h1>
                    {createButton}
                </header>

                <ListTabs
                    id="recruiter-requests"
                    label="Раздел заявок"
                    value={tab}
                    onChange={handleTabChange}
                    items={[
                        { id: 'requests', label: 'Заявки' },
                        { id: 'responses', label: 'Все отклики', icon: inbox, count: responses.length },
                    ]}
                />

                {notice && <p className="requestsList__notice" role="status">{notice}</p>}
                {actionError && <p className="requestsList__error" role="alert">{actionError}</p>}
                {dictionaryWarning && <p className="requestsList__note">{dictionaryWarning}</p>}
                {loading && <p className="requestsList__note" role="status">Загрузка заявок…</p>}
                {!loading && loadError && (
                    <EmptyState
                        title="Не удалось загрузить заявки"
                        description={loadError}
                        icon={<Icon name="warning" size={24} />}
                        action={<Button variant="secondary" onClick={load}>Повторить</Button>}
                    />
                )}

                <div id="recruiter-requests-panel-requests" role="tabpanel" aria-labelledby="recruiter-requests-tab-requests"
                    className="requestsList__panel" hidden={tab !== 'requests'}>
                    {!loading && !loadError && tab === 'requests' && (
                        <>
                            <RequestFilters
                                filters={REQUEST_FILTERS}
                                active={statusFilter}
                                onChange={setStatusFilter}
                                ariaLabel="Фильтр заявок"
                                sortValue={sortValue}
                                sortOptions={requestSortOptions}
                                onSortChange={setSortValue}
                            />

                            {filteredRequests.length > 0 ? (
                                <div className="requestsList__grid">
                                    {filteredRequests.map((request) => (
                                        <RequestCard
                                            key={request.id}
                                            request={request}
                                            specialities={specialities}
                                            cities={cities}
                                            responsesCount={responseCounts[String(request.id)] || 0}
                                            responsesState={responseStates[String(request.id)]}
                                            onOpenResponses={handleOpenResponses}
                                            onArchive={handleArchive}
                                            onClose={handleClose}
                                            archiving={archivingId === String(request.id)}
                                        />
                                    ))}
                                </div>
                            ) : requests.length === 0 ? (
                                <EmptyState
                                    title="У вас пока нет заявок"
                                    description="Опубликуйте заявку, чтобы студенты могли откликнуться."
                                    icon={inbox}
                                    action={createButton}
                                />
                            ) : (
                                <EmptyState
                                    title="По выбранному фильтру заявок нет"
                                    icon={inbox}
                                    action={<Button variant="secondary" onClick={() => setStatusFilter('')}>Показать все</Button>}
                                />
                            )}
                        </>
                    )}
                </div>

                <div ref={responsesPanel} id="recruiter-requests-panel-responses" role="tabpanel"
                    aria-labelledby="recruiter-requests-tab-responses" tabIndex={-1}
                    className="requestsList__panel" hidden={tab !== 'responses'}>
                    {!loading && !loadError && tab === 'responses' && (
                        <>
                            <RequestFilters
                                filters={RESPONSE_FILTERS}
                                active={responseStatusFilter}
                                onChange={setResponseStatusFilter}
                                ariaLabel="Фильтр откликов"
                                sortValue={responseSortValue}
                                sortOptions={responseSortOptions}
                                onSortChange={setResponseSortValue}
                            />

                            {responseRequestFilter && (
                                <div className="requestsList__scope">
                                    <span>Отклики по заявке «<strong>{activeResponseRequest
                                        ? requestTitle(activeResponseRequest, specialities)
                                        : 'Выбранная заявка'}</strong>»</span>
                                    <Button variant="ghost" onClick={handleClearResponseRequest}>Отклики по всем заявкам</Button>
                                </div>
                            )}

                            {truncatedResponses && (
                                <p className="requestsList__note">Отклики загружены для первых {MAX_REQUESTS_WITH_RESPONSES} заявок.</p>
                            )}
                            {responseErrorCount > 0 && (
                                <p className="requestsList__note">
                                    Список может быть неполным. Не удалось загрузить отклики по заявкам ({responseErrorCount}).
                                </p>
                            )}

                            {filteredResponses.length > 0 ? (
                                <ResponsesList
                                    responses={filteredResponses}
                                    requestStats={requestStats}
                                    busyResponse={busyResponse}
                                    onDecision={handleDecision}
                                />
                            ) : responses.length === 0 ? (
                                <EmptyState
                                    title={responseRequestFilter ? 'По этой заявке пока нет откликов' : 'У вас пока нет откликов'}
                                    description="Здесь появятся отклики студентов."
                                    icon={inbox}
                                />
                            ) : (
                                <EmptyState
                                    title="Откликов с таким фильтром нет"
                                    icon={inbox}
                                    action={(
                                        <Button variant="secondary" onClick={() => {
                                            setResponseStatusFilter('');
                                            setResponseRequestFilter('');
                                        }}>
                                            Показать все отклики
                                        </Button>
                                    )}
                                />
                            )}
                        </>
                    )}
                </div>
            </main>
        </div>
    );
};

export default RecruiterRequestsPage;
