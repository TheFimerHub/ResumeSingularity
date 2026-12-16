import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import Header from '../components/header/Header.jsx';
import { requestStatusMeta, responseStatusMeta } from '../components/recruitment/requests/requestUtils.js';
import { Button, Card, Status } from '../../design-system/components.jsx';
import { EmptyState } from '../../design-system/list-patterns.jsx';
import { Icon } from '../../design-system/icons/index.jsx';
import RequestSummary from '../components/recruitment/requests/RequestSummary.jsx';
import ResponsesList from '../components/recruitment/requests/ResponsesList.jsx';
import RecruitmentRequestWizard from '../components/recruitment/RecruitmentRequestWizard.jsx';
import { BackArrowIcon } from '../components/recruitment/requests/icons.jsx';
import { useSession } from '../components/auth/sessionContext.js';
import { getRecruiterMe, getStudentMe } from '../services/getApi.js';
import { getAllSkills, getAllSpecialities } from '../services/studentApi.js';
import {
    acceptRecruitmentResponse,
    closeRecruitmentRequest,
    getRecruitmentRequest,
    listCatalogCities,
    listRecruitmentResponses,
    publishRecruitmentDraft,
    rejectRecruitmentResponse,
    respondToRecruitment,
    updateRecruitmentRequest,
} from '../services/recruitmentApi.js';
import {
    REQUEST_STATUS,
    belongsToUser,
    draftPayloadFromForm,
    formFromRequest,
    formatWhen,
    labelOf,
    namesById,
    payloadFromForm,
} from './catalogFormat.js';
import { errorTypeOf, logDebug109 } from '../utils/debug109.js';
import { resolveOwnResponse } from '../utils/release109Logic.js';
import '../components/recruitment/requests/requestsList.css';
import './recruitmentRequestDetail.css';
import './requestsPage.css';

const readyLabel = (value) => {
    if (value === true) return 'Да';
    if (value === false) return 'Нет';
    return 'Не указано';
};

const RecruitmentRequestPage = () => {
    const { id } = useParams();
    const [searchParams, setSearchParams] = useSearchParams();
    const editMode = searchParams.get('edit');
    const { role } = useSession();
    const isRecruiter = role === 'RECRUITER';
    const isStudent = role === 'STUDENT';
    const [cardId, setCardId] = useState(null);
    const [cardReady, setCardReady] = useState(false);
    const [request, setRequest] = useState(null);
    const [responses, setResponses] = useState([]);
    const [responsesLoaded, setResponsesLoaded] = useState(false);
    const [specialities, setSpecialities] = useState([]);
    const [cities, setCities] = useState([]);
    const [skills, setSkills] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [responsesError, setResponsesError] = useState('');
    const [notice, setNotice] = useState('');
    const [saving, setSaving] = useState(false);
    const [busyId, setBusyId] = useState(null);
    const generation = useRef(0);

    const load = useCallback(async () => {
        const token = generation.current + 1;
        generation.current = token;
        setLoading(true);
        setError('');
        setResponsesError('');
        setResponsesLoaded(false);

        // Заявка — обязательный запрос, остальные данные не должны ломать страницу.
        const [requestResult, responseResult, specialityResult, cityResult, skillResult] = await Promise.allSettled([
            getRecruitmentRequest(id),
            listRecruitmentResponses(id, { skipAuthRedirect: true, skipSessionClearOn403: true }),
            getAllSpecialities(),
            listCatalogCities(),
            getAllSkills(),
        ]);

        if (generation.current !== token) return;

        if (requestResult.status !== 'fulfilled') {
            setRequest(null);
            setResponses([]);
            setResponsesLoaded(false);
            setError(requestResult.reason?.message || 'Заявка не найдена');
            setLoading(false);
            logDebug109(() => ({
                scenario: 'requestPage.open',
                stage: 'requestPage.request.result',
                endpoint: 'recruitment-requests/{id}',
                ok: false,
                errorType: errorTypeOf(requestResult.reason),
                ids: { requestId: id },
                flags: { loading: false },
            }));
            return;
        }

        const row = requestResult.value;
        const responsesOk = responseResult.status === 'fulfilled';
        setRequest(row);
        setResponses(responsesOk ? responseResult.value || [] : []);
        setResponsesLoaded(responsesOk);
        setResponsesError(
            responsesOk ? '' : 'Не удалось загрузить отклики. Обновите страницу, чтобы повторить.',
        );
        setSpecialities(specialityResult.status === 'fulfilled' ? specialityResult.value || [] : []);
        setCities(cityResult.status === 'fulfilled' ? cityResult.value || [] : []);
        setSkills(skillResult.status === 'fulfilled' ? skillResult.value || [] : []);
        setLoading(false);
        logDebug109(() => ({
            scenario: 'requestPage.open',
            stage: 'requestPage.request.result',
            endpoint: 'recruitment-requests/{id}',
            ok: true,
            ids: { requestId: id },
            flags: {
                loading: false,
                responsesLoaded: responsesOk,
                responsesCount: responsesOk ? (responseResult.value || []).length : 0,
                hasResponse: responsesOk && (responseResult.value || []).length > 0,
                status: row?.status || null,
            },
        }));
    }, [id]);

    useEffect(() => {
        load();
        return () => {
            generation.current += 1;
        };
    }, [load]);

    useEffect(() => {
        if (!isRecruiter && !isStudent) {
            setCardId(null);
            setCardReady(true);
            return undefined;
        }
        let cancelled = false;
        setCardReady(false);
        const loadCard = isRecruiter ? getRecruiterMe() : getStudentMe();
        loadCard
            .then((card) => {
                if (cancelled) return;
                const next = card?.id;
                setCardId(next == null || next === '' ? null : String(next));
                setCardReady(true);
                logDebug109(() => ({
                    scenario: isRecruiter ? 'recruiterMe.load' : 'studentMe.load',
                    stage: 'requestPage.card.load',
                    ok: true,
                    ids: { cardId: next },
                    flags: { cardReady: true, cardIdKnown: next != null && next !== '' },
                }));
            })
            .catch((err) => {
                if (cancelled) return;
                setCardId(null);
                setCardReady(true);
                logDebug109(() => ({
                    scenario: isRecruiter ? 'recruiterMe.load' : 'studentMe.load',
                    stage: 'requestPage.card.load',
                    ok: false,
                    errorType: errorTypeOf(err),
                    flags: { cardReady: true, cardIdKnown: false },
                }));
            });
        return () => {
            cancelled = true;
        };
    }, [isRecruiter, isStudent]);

    // Неизвестный владелец или неизвестная карточка не дают права управления.
    const canManage = isRecruiter && cardReady && belongsToUser(request, cardId);
    const draft = request?.status === 'DRAFT';
    const open = request?.status === 'OPEN';
    const canEdit = canManage && (draft || open);
    const needed = Number(request?.studentCount) || 0;
    const accepted = responses.filter((row) => row?.status === 'ACCEPTED').length;
    const hasPlaces = accepted < needed;

    // Неизвестное состояние карточки/откликов не превращается в «отклика нет».
    const ownResponseState = resolveOwnResponse({
        responses,
        responsesLoaded,
        cardReady,
        cardId: isStudent ? cardId : null,
    });
    const ownResponse = ownResponseState.response;
    const ownResponseKnown = ownResponseState.state !== 'unknown';

    useEffect(() => {
        if (!cardReady || !request) return;
        logDebug109(() => ({
            scenario: 'requestPage.ownerDecision',
            stage: 'requestPage.owner.check',
            ok: true,
            ids: {
                requestId: id,
                cardId,
                recruiterId: request?.recruiterId,
            },
            flags: {
                cardReady: true,
                cardIdKnown: Boolean(cardId),
                canManage,
                decision: canManage ? 'manage' : 'readonly',
            },
        }));
    }, [cardReady, cardId, canManage, request, id]);

    useEffect(() => {
        if (!isStudent || !cardReady) return;
        logDebug109(() => ({
            scenario: 'response.status',
            stage: 'requestPage.ownResponse.check',
            ok: true,
            ids: {
                cardId,
                responseId: ownResponse?.id,
                studentId: ownResponse?.studentId,
            },
            flags: {
                ownResponseFound: Boolean(ownResponse),
                responseStatus: ownResponse?.status || null,
                cardIdKnown: Boolean(cardId),
                responsesLoaded,
                state: ownResponseState.state,
            },
        }));
    }, [cardReady, cardId, ownResponse, responsesLoaded, ownResponseState.state, isStudent]);

    function setEditorMode(value, options) {
        const next = new URLSearchParams(searchParams);
        if (value) next.set('edit', value);
        else next.delete('edit');
        setSearchParams(next, options);
    }

    function openEditor(value = '1') {
        if (!canEdit || saving || loading) return;
        setNotice('');
        setEditorMode(value);
    }

    async function saveEdits(form, mode) {
        if (!canEdit || !editMode) throw new Error('Заявка недоступна для редактирования');
        const token = generation.current;
        setSaving(true);
        const publishing = draft && mode === 'publish';
        try {
            const payload = draft && !publishing ? draftPayloadFromForm(form) : payloadFromForm(form);
            await updateRecruitmentRequest(id, payload);
            if (publishing) await publishRecruitmentDraft(id);
            if (generation.current !== token) return;
            setEditorMode(null, { replace: true });
            await load();
            if (generation.current === token + 1) {
                setNotice(publishing ? 'Заявка опубликована' : draft ? 'Черновик сохранён' : 'Заявка сохранена');
            }
            if (publishing) logDebug109(() => ({
                scenario: 'request.manage',
                stage: 'request.publish.result',
                ok: true,
                ids: { requestId: id },
            }));
        } catch (err) {
            if (publishing) logDebug109(() => ({
                scenario: 'request.manage',
                stage: 'request.publish.result',
                ok: false,
                errorType: errorTypeOf(err),
                ids: { requestId: id },
            }));
            throw err;
        } finally {
            setSaving(false);
        }
    }

    function cancelEditing() {
        setEditorMode(null, { replace: true });
        void load();
    }

    async function handleClose() {
        setSaving(true);
        setNotice('');
        setError('');
        try {
            await closeRecruitmentRequest(id);
            setNotice('Заявка закрыта. Уже принятые отклики остаются.');
            await load();
            logDebug109(() => ({
                scenario: 'request.manage',
                stage: 'request.close.result',
                ok: true,
                ids: { requestId: id },
            }));
        } catch (err) {
            setError(err.message || 'Не удалось закрыть заявку');
            logDebug109(() => ({
                scenario: 'request.manage',
                stage: 'request.close.result',
                ok: false,
                errorType: errorTypeOf(err),
                ids: { requestId: id },
            }));
        } finally {
            setSaving(false);
        }
    }

    async function handleRespond() {
        if (!isStudent || !ownResponseKnown || ownResponse || !cardId || !open) return;
        setSaving(true);
        setNotice('');
        setError('');
        logDebug109(() => ({
            scenario: 'response.submit',
            stage: 'requestPage.response.submit',
            endpoint: 'recruitment-requests/{id}/responses',
            ok: true,
            ids: { requestId: id, cardId },
            flags: { loading: true, ownResponseBefore: Boolean(ownResponse) },
        }));
        try {
            await respondToRecruitment(id);
            setNotice('Отклик отправлен');
            await load();
            logDebug109(() => ({
                scenario: 'response.submit',
                stage: 'requestPage.response.result',
                ok: true,
                ids: { requestId: id },
                flags: { loading: false },
            }));
        } catch (err) {
            if (err?.status === 409) {
                setNotice('Отклик на эту заявку уже есть — статус обновлён');
                await load();
            } else {
                setError(err.message || 'Не удалось откликнуться');
            }
            logDebug109(() => ({
                scenario: 'response.submit',
                stage: 'requestPage.response.result',
                ok: false,
                errorType: errorTypeOf(err),
                note: err?.status === 409 ? 'duplicate response' : undefined,
                ids: { requestId: id },
                flags: { loading: false },
            }));
        } finally {
            setSaving(false);
        }
    }

    async function handleDecision(response, accept) {
        if (busyId != null || !canManage || !open || response?.status !== 'PENDING' || (accept && !hasPlaces)) return;
        setBusyId(response.id);
        setNotice('');
        setError('');
        logDebug109(() => ({
            scenario: 'response.decision',
            stage: accept ? 'response.accept.request' : 'response.reject.request',
            ok: true,
            ids: { requestId: id, responseId: response?.id },
            flags: { loading: true, decision: accept ? 'accept' : 'reject' },
        }));
        try {
            if (accept) {
                await acceptRecruitmentResponse(id, response.id);
            } else {
                await rejectRecruitmentResponse(id, response.id);
            }
            setNotice(accept ? 'Отклик принят' : 'Отклик отклонён');
            await load();
            logDebug109(() => ({
                scenario: 'response.decision',
                stage: accept ? 'response.accept.result' : 'response.reject.result',
                ok: true,
                ids: { requestId: id, responseId: response?.id },
                flags: { loading: false },
            }));
        } catch (err) {
            setError(err.message || 'Не удалось обновить отклик');
            logDebug109(() => ({
                scenario: 'response.decision',
                stage: accept ? 'response.accept.result' : 'response.reject.result',
                ok: false,
                errorType: errorTypeOf(err),
                ids: { requestId: id, responseId: response?.id },
                flags: { loading: false },
            }));
        } finally {
            setBusyId(null);
        }
    }

    if (canEdit && !loading && String(request?.id) === id && (editMode === '1' || editMode === 'publish')) {
        return (
            <div className="requestsPage requestsPage--wizard" data-ds-theme data-role="employer">
                <Header designSystem />
                <main className="requestsPage__main requestWizardPage">
                    <button type="button" className="requestsPage__back requestWizardPage__backButton"
                        onClick={cancelEditing} disabled={saving}>
                        <BackArrowIcon />К заявке
                    </button>
                    <h1 className="requestWizardPage__title">{draft ? 'Редактировать черновик' : 'Редактировать заявку'}</h1>
                    <RecruitmentRequestWizard key={id} mode={draft ? 'edit-draft' : 'edit-request'}
                        initialForm={formFromRequest(request)} initialStep={editMode === 'publish' && draft ? 3 : 0} onSave={saveEdits} onCancel={cancelEditing} />
                </main>
            </div>
        );
    }

    const status = requestStatusMeta(request?.status);
    const responseStatus = ownResponse && responseStatusMeta(ownResponse.status);
    const publication = !request?.publishedFrom && !request?.publishedTo
        ? 'Бессрочно'
        : [request.publishedFrom && `с ${formatWhen(request.publishedFrom)}`,
            request.publishedTo && `до ${formatWhen(request.publishedTo)}`].filter(Boolean).join(' ');
    const detailFacts = [
        ['Специальности', namesById(request?.specialityIds, specialities)],
        ['Публикация', publication],
        ['Готовы запросить студентов', readyLabel(request?.readyToRequestStudents)],
    ];
    if (responsesLoaded) detailFacts.push(['Принято откликов', accepted]);

    const actions = canEdit && (
        <div className="requestDetail__actions">
            <Button variant="ghost" disabled={saving || loading} onClick={() => openEditor()}>
                <Icon name="edit" source="product" size={16} />Редактировать
            </Button>
            {draft && <Button disabled={saving || loading} onClick={() => openEditor('publish')}>Опубликовать</Button>}
            {open && <Button variant="secondary" disabled={saving || loading} onClick={handleClose}>Закрыть</Button>}
        </div>
    );

    return (
        <div className="requestsList requestDetail ds" data-role={isRecruiter ? 'employer' : 'student'}>
            <Header designSystem />
            <main className="requestDetail__main">
                <Button as={Link} to="/recruitment-requests" className="requestDetail__back" variant="ghost">
                    <BackArrowIcon />К заявкам
                </Button>

                {error && (
                    <Card className="requestDetail__feedback">
                        <p className="requestDetail__error" role="alert">{error}</p>
                        <Button variant="outline" onClick={load}>Повторить</Button>
                    </Card>
                )}
                {notice && <p className="requestDetail__notice" role="status">{notice}</p>}
                {loading && <p className="requestsList__muted" role="status">Загрузка заявки…</p>}

                {request && (
                    <>
                        <RequestSummary form={{ ...formFromRequest(request), studentCount: needed }}
                            titleAs="h1" specialities={specialities} cities={cities} skills={skills}
                            extraFacts={detailFacts} actions={actions}
                            status={<Status tone={status.tone} icon={status.icon}>
                                {isRecruiter ? status.label : labelOf(REQUEST_STATUS, request.status)}
                            </Status>} />

                        {isStudent && (
                            <Card className="requestDetail__support">
                                <h2>Мой отклик</h2>
                                {!cardReady ? (
                                    <p className="requestsList__muted" role="status">Загрузка отклика…</p>
                                ) : !responsesLoaded ? (
                                    <div className="requestDetail__feedback">
                                        <p className="requestDetail__error" role="alert">Не удалось проверить, отправлен ли отклик.</p>
                                        <Button variant="outline" onClick={load}>Повторить</Button>
                                    </div>
                                ) : !cardId ? (
                                    <p className="requestsList__muted">Не удалось определить карточку студента. Обновите страницу.</p>
                                ) : responseStatus ? (
                                    <div className="requestDetail__responseStatus"><Status tone={responseStatus.tone}>{responseStatus.label}</Status></div>
                                ) : (
                                    <div className="requestDetail__feedback">
                                        <p className="requestsList__muted">
                                            {open ? 'Откликнитесь, если заявка вам подходит.' : 'Заявка недоступна для отклика.'}
                                        </p>
                                        <Button busy={saving} disabled={!open || loading} onClick={handleRespond}>
                                            {saving ? 'Отправка…' : 'Откликнуться'}
                                        </Button>
                                    </div>
                                )}
                            </Card>
                        )}

                        {canManage && (
                            <Card className="requestDetail__support">
                                <div className="requestDetail__sectionHeading">
                                    <h2>Отклики</h2>
                                    {responsesLoaded && <p>Принято {accepted} из {needed || '—'}</p>}
                                </div>
                                {!open && responses.length > 0 && <p>Решения по откликам недоступны.</p>}
                                {open && !hasPlaces && <p>Все места заняты.</p>}
                                {responsesError && <p className="requestDetail__error" role="alert">{responsesError}</p>}
                                {responses.length > 0 ? (
                                    <ResponsesList responses={responses.map((row) => ({ ...row, requestId: id, request }))}
                                        requestStats={{ [id]: { needed, accepted, hasPlaces } }}
                                        busyResponse={busyId == null ? null : { id: busyId, requestId: id }}
                                        onDecision={handleDecision} showRequest={false} />
                                ) : responsesLoaded && (
                                    <EmptyState title="Откликов пока нет" icon={<Icon name="request-inbox" source="product" size={24} />} />
                                )}
                            </Card>
                        )}
                    </>
                )}
            </main>
        </div>
    );
};

export default RecruitmentRequestPage;
