import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Header from '../../header/Header.jsx';
import { useSession } from '../../auth/sessionContext.js';
import { Button, Chevron, ConfirmDialog } from '../../../../design-system/components.jsx';
import { EmptyState, ListTabs } from '../../../../design-system/list-patterns.jsx';
import { Toast } from '../../../../design-system/toast.jsx';
import { Icon } from '../../../../design-system/icons/index.jsx';
import RequestCard from './RequestCard.jsx';
import RequestFilters from './RequestFilters.jsx';
import ResponsesList from './ResponsesList.jsx';
import {
    parseDate,
    requestDisplayStatus,
    requestTitle,
    responseDateValue,
    sortResponseDate,
} from './requestUtils.js';
import { getAllSpecialities } from '../../../services/studentApi.js';
import { readRequestActivity, recordRequestActivity } from '../../../utils/requestActivity.js';
import { parseApiTimestamp } from '../../../utils/apiTimestamp.js';
import { canDecideRecruitmentResponses } from '../../../utils/release109Logic.js';
import {
    acceptRecruitmentResponse,
    closeRecruitmentRequest,
    deleteRecruitmentRequest,
    filterRecruitmentRequests,
    listCatalogCities,
    listRecruitmentResponses,
    rejectRecruitmentResponse,
} from '../../../services/recruitmentApi.js';
import './requestsList.css';

const PAGE_SIZE = 100;
const MAX_PAGES = 10;
const MAX_REQUESTS_WITH_RESPONSES = 200;

const REQUEST_SORT_OPTIONS = [
    { id: 'newest', label: 'Сначала новые' },
    { id: 'responses', label: 'По количеству откликов' },
];

const REQUEST_FILTERS = [
    { id: '', label: 'Все' },
    { id: 'OPEN', label: 'Открытые' },
    { id: 'CLOSED', label: 'Закрытые' },
    { id: 'DRAFT', label: 'Черновики' },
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
    let totalElements = 0;

    do {
        const result = await filterRecruitmentRequests({ page, size: PAGE_SIZE });
        rows.push(...(result.data || []));
        totalPages = Math.max(1, Number(result.totalPages) || 1);
        totalElements = result.totalElements;
        page += 1;
    } while (page < totalPages && page < MAX_PAGES);

    const seen = new Set();
    const requests = rows.filter((row) => {
        if (row?.id == null || row.id === '') return false;
        const key = String(row.id);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
    return { requests, total: Math.max(totalElements, requests.length) };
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
    const { me } = useSession();
    const location = useLocation();
    const navigate = useNavigate();
    const generation = useRef(0);
    const heading = useRef(null);
    const deleteInFlight = useRef(false);
    const responsesPanel = useRef(null);
    const focusResponsesPanel = useRef(false);

    const [tab, setTab] = useState('requests');
    const [statusFilter, setStatusFilter] = useState('');
    const [sortValue, setSortValue] = useState('newest');
    const [responseStatusFilter, setResponseStatusFilter] = useState('');
    const [responseSortValue, setResponseSortValue] = useState('request');
    const [responseRequestFilter, setResponseRequestFilter] = useState('');

    const [requests, setRequests] = useState([]);
    const [requestTotal, setRequestTotal] = useState(0);
    const [responses, setResponses] = useState([]);
    const [responseStates, setResponseStates] = useState({});
    const [specialities, setSpecialities] = useState([]);
    const [cities, setCities] = useState([]);

    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [notification, setNotification] = useState(null);
    const dismissToast = useCallback(() => setNotification(null), []);
    const notify = (message, tone = 'success') => setNotification({ message, tone });
    const [dictionaryWarning, setDictionaryWarning] = useState('');
    const [truncatedResponses, setTruncatedResponses] = useState(false);
    const [closingId, setClosingId] = useState(null);
    const [closeTarget, setCloseTarget] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState('');
    const [busyResponse, setBusyResponse] = useState(null);

    const load = useCallback(async () => {
        const token = generation.current + 1;
        generation.current = token;
        setLoading(true);
        setLoadError('');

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
            const { requests: rows, total } = await loadAllRequests();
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
            setRequestTotal(total);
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
        setNotification({ message, tone: 'success' });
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
                pendingDecision: 0,
            };
        });
        responses.forEach((response) => {
            const item = stats[String(response.requestId)];
            if (!item) return;
            item.total += 1;
            if (response.status === 'ACCEPTED') item.accepted += 1;
            if (response.status === 'PENDING' && canDecideRecruitmentResponses(response.request?.status)) item.pendingDecision += 1;
        });
        return stats;
    }, [requests, responses]);

    const hasResponseDates = useMemo(
        () => responses.some((response) => responseDateValue(response)),
        [responses],
    );

    const responseSortOptions = useMemo(() => [
        { id: 'request', label: 'По заявке' },
        { id: 'status', label: 'По статусу' },
        ...(hasResponseDates ? [{ id: 'newest', label: 'Сначала новые' }] : []),
    ], [hasResponseDates]);

    const filteredRequests = useMemo(() => {
        const rows = statusFilter
            ? requests.filter((request) => requestDisplayStatus(request.status) === statusFilter)
            : [...requests];

        if (sortValue === 'responses') {
            rows.sort((first, second) => (
                (responseCounts[String(second.id)] || 0)
                - (responseCounts[String(first.id)] || 0)
            ));
        } else {
            const responseActivity = new Map();
            for (const response of responses) {
                const key = String(response.requestId);
                const latest = Math.max(responseActivity.get(key) ?? 0, sortResponseDate(response),
                    parseApiTimestamp(response.updatedAt)?.getTime() ?? 0);
                responseActivity.set(key, latest);
            }
            const now = Date.now();
            const activityById = new Map(rows.map((request) => {
                const published = parseDate(request.publishedFrom)?.getTime() ?? 0;
                return [request.id, Math.max(
                    readRequestActivity(me?.id, request.id),
                    responseActivity.get(String(request.id)) ?? 0,
                    parseApiTimestamp(request.updatedAt)?.getTime() ?? 0,
                    parseApiTimestamp(request.createdAt)?.getTime() ?? 0,
                    parseApiTimestamp(request.closedAt)?.getTime() ?? 0,
                    request.status !== 'DRAFT' && published <= now ? published : 0,
                )];
            }));
            rows.sort((first, second) => activityById.get(second.id) - activityById.get(first.id));
        }

        return rows;
    }, [requests, statusFilter, sortValue, responseCounts, responses, me?.id]);

    const closedRequests = statusFilter ? [] : filteredRequests.filter(
        (request) => requestDisplayStatus(request.status) === 'CLOSED',
    );
    const visibleRequests = closedRequests.length ? filteredRequests.filter(
        (request) => requestDisplayStatus(request.status) !== 'CLOSED',
    ) : filteredRequests;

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
    };

    const handleOpenResponses = (request) => {
        focusResponsesPanel.current = true;
        setTab('responses');
        setResponseStatusFilter('');
        setResponseRequestFilter(request?.id == null ? '' : String(request.id));
    };

    const handleClearResponseRequest = () => {
        setResponseRequestFilter('');
    };

    function confirmClose(request) {
        if (!request?.id || request.status !== 'OPEN' || closingId) return;
        setCloseTarget(request);
    }

    async function handleClose() {
        const request = closeTarget;
        if (!request?.id || request.status !== 'OPEN' || closingId) return;
        setCloseTarget(null);
        setClosingId(String(request.id));
        try {
            await closeRecruitmentRequest(request.id);
            recordRequestActivity(me?.id, request.id);
            setRequests((current) => current.map((row) => (
                String(row.id) === String(request.id) ? { ...row, status: 'CLOSED' } : row
            )));
            setResponses((current) => current.map((response) => (
                String(response.requestId) === String(request.id)
                    ? { ...response, request: { ...response.request, status: 'CLOSED' } }
                    : response
            )));
            notify('Заявка закрыта');
        } catch (failure) {
            notify(failure.message || 'Не удалось закрыть заявку', 'error');
        } finally {
            setClosingId(null);
        }
    }

    function confirmDelete(request) {
        setDeleteError('');
        setDeleteTarget(request);
    }

    async function handleDelete() {
        if (!deleteTarget || deleteInFlight.current) return;
        const id = String(deleteTarget.id);
        deleteInFlight.current = true;
        setDeleting(true);
        setDeleteError('');
        try {
            await deleteRecruitmentRequest(id);
            setRequests(current => current.filter(request => String(request.id) !== id));
            setResponses(current => current.filter(response => String(response.requestId) !== id));
            setResponseStates(current => {
                const next = { ...current };
                delete next[id];
                return next;
            });
            setRequestTotal(total => Math.max(0, total - 1));
            setResponseRequestFilter(current => String(current) === id ? '' : current);
            setDeleteTarget(null);
            notify('Заявка удалена');
            requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
        } catch (failure) {
            setDeleteError(failure?.responseBody?.message || 'Не удалось удалить заявку. Попробуйте ещё раз.');
        } finally {
            deleteInFlight.current = false;
            setDeleting(false);
        }
    }

    async function handleDecision(response, accept) {
        if (busyResponse || !response || response.id == null || response.requestId == null) return;
        if (response.status !== 'PENDING' || !canDecideRecruitmentResponses(response.request?.status)) return;

        const stats = requestStats[String(response.requestId)];
        if (accept && stats && stats.needed > 0 && stats.accepted >= stats.needed) {
            notify('Все места по заявке уже заняты', 'error');
            return;
        }

        setBusyResponse({ id: response.id, requestId: response.requestId });
        try {
            if (accept) {
                await acceptRecruitmentResponse(response.requestId, response.id);
            } else {
                await rejectRecruitmentResponse(response.requestId, response.id);
            }
            recordRequestActivity(me?.id, response.requestId);
            setResponses((current) => current.map((row) => (
                String(row.id) === String(response.id)
                    && String(row.requestId) === String(response.requestId)
                    ? { ...row, status: accept ? 'ACCEPTED' : 'REJECTED' }
                    : row
            )));
            notify(accept ? 'Отклик принят' : 'Отклик отклонён');
        } catch (decisionError) {
            notify(decisionError?.message || 'Не удалось обновить отклик', 'error');
        } finally {
            setBusyResponse(null);
        }
    }

    function renderRequestCards(rows) {
        return (
            <div className="requestsList__grid">
                {rows.map((request) => (
                    <RequestCard
                        key={request.id}
                        request={request}
                        specialities={specialities}
                        cities={cities}
                        responsesCount={responseCounts[String(request.id)] || 0}
                        newResponsesCount={requestStats[String(request.id)]?.pendingDecision}
                        responsesState={responseStates[String(request.id)]}
                        onOpenResponses={handleOpenResponses}
                        onClose={confirmClose}
                        onDelete={confirmDelete}
                        closing={closingId === String(request.id)}
                    />
                ))}
            </div>
        );
    }

    const inbox = <Icon name="request-inbox" source="product" size={24} />;
    const newResponseCount = Object.values(requestStats).reduce((sum, stats) => sum + stats.pendingDecision, 0);
    const requestsCountLabel = loading || loadError || requestTotal === 0 ? 'Заявки' : `Заявки (${requestTotal})`;
    const responsesCountLabel = loading || loadError || responses.length === 0
        ? 'Все отклики'
        : `Все отклики (${truncatedResponses || responseErrorCount > 0 ? '≥ ' : ''}${responses.length})`;

    return (
        <div className="requestsList ds" data-role="employer">
            <Header />
            <main className="requestsList__main">
                <header className="requestsList__heading">
                    <h1 ref={heading} tabIndex={-1}>Мои заявки</h1>
                </header>

                <ListTabs
                    id="recruiter-requests"
                    label="Раздел заявок"
                    value={tab}
                    onChange={handleTabChange}
                    items={[
                        { id: 'requests', label: requestsCountLabel },
                        { id: 'responses', label: responsesCountLabel, icon: <Icon name="users" size={24} />, count: newResponseCount, countPrefix: '+' },
                    ]}
                />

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
                                sortOptions={REQUEST_SORT_OPTIONS}
                                onSortChange={setSortValue}
                            />

                            {filteredRequests.length > 0 ? (
                                <>
                                    {visibleRequests.length > 0 && renderRequestCards(visibleRequests)}
                                    {closedRequests.length > 0 && (
                                        <details className="requestsList__closed" open>
                                            <summary>
                                                Закрытые ({closedRequests.length})
                                                <Chevron className="requestsList__closedChevron" />
                                            </summary>
                                            {renderRequestCards(closedRequests)}
                                        </details>
                                    )}
                                </>
                            ) : requests.length === 0 ? (
                                <EmptyState
                                    title="У вас пока нет заявок"
                                    description="Опубликуйте заявку, чтобы студенты могли откликнуться."
                                    icon={inbox}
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
            <Button as={Link} to="/recruitment-requests/new" className="requestsList__createFloating">
                <Icon name="plus" />
                Создать заявку
            </Button>
            <Toast notification={notification} onDismiss={dismissToast} />
            <ConfirmDialog open={Boolean(closeTarget)} title="Закрыть заявку?"
                description={closeTarget && `Закрыть набор по заявке «${requestTitle(closeTarget, specialities)}»? Новые отклики принимать не будем, уже полученные можно обработать.`}
                onDismiss={() => setCloseTarget(null)} onConfirm={handleClose} confirmLabel="Закрыть заявку" />
            <ConfirmDialog open={Boolean(deleteTarget)} title="Удалить заявку?"
                description={deleteTarget && `Заявка «${requestTitle(deleteTarget, specialities)}» исчезнет из списка. Восстановить её из кабинета нельзя.`}
                onDismiss={() => setDeleteTarget(null)} onConfirm={handleDelete} danger busy={deleting}
                confirmLabel={deleting ? 'Удаляем…' : 'Удалить заявку'}
                content={deleteError && <p className="ds-message-dialog__error" role="alert">{deleteError}</p>} />
        </div>
    );
};

export default RecruiterRequestsPage;
