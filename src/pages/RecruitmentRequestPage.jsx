import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import Header from '../components/header/Header.jsx';
import { requestStatusMeta, responseResumePrompt, responseStatusMeta } from '../components/recruitment/requests/requestUtils.js';
import { BackNavigation, Button, Card, MessageDialog, Status } from '../../design-system/components.jsx';
import { EmptyState } from '../../design-system/list-patterns.jsx';
import { Toast } from '../../design-system/toast.jsx';
import { Icon } from '../../design-system/icons/index.jsx';
import RequestSummary from '../components/recruitment/requests/RequestSummary.jsx';
import ResponsesList from '../components/recruitment/requests/ResponsesList.jsx';
import RecruitmentRequestWizard from '../components/recruitment/RecruitmentRequestWizard.jsx';
import { useSession } from '../components/auth/sessionContext.js';
import { getRecruiterMe, getStudentMe } from '../services/getApi.js';
import { getCommunicationReadiness } from '../services/accountApi.js';
import { fetchAuthMe } from '../services/authApi.js';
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
import { canDecideRecruitmentResponses, resolveOwnResponse } from '../utils/release109Logic.js';
import { recordRequestActivity } from '../utils/requestActivity.js';
import { loadExperienceDraft, loadProfileDraft, loadResumeCreatorStep } from './resumeCreatorStepStorage.js';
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
    const { role, me } = useSession();
    const isRecruiter = role === 'RECRUITER';
    const isStudent = role === 'STUDENT';
    const [card, setCard] = useState(null);
    const cardId = card?.id == null || card.id === '' ? null : String(card.id);
    const [cardReady, setCardReady] = useState(false);
    const [cardMissing, setCardMissing] = useState(false);
    const [cardAttempt, setCardAttempt] = useState(0);
    const [request, setRequest] = useState(null);
    const [responses, setResponses] = useState([]);
    const [responsesLoaded, setResponsesLoaded] = useState(false);
    const [specialities, setSpecialities] = useState([]);
    const [cities, setCities] = useState([]);
    const [skills, setSkills] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [requestMissing, setRequestMissing] = useState(false);
    const [responsesError, setResponsesError] = useState('');
    const [notification, setNotification] = useState(null);
    const dismissToast = useCallback(() => setNotification(null), []);
    const [saving, setSaving] = useState(false);
    const [busyId, setBusyId] = useState(null);
    const [responseDialog, setResponseDialog] = useState(null);
    const responseTrigger = useRef(null);
    const generation = useRef(0);

    const load = useCallback(async () => {
        const token = generation.current + 1;
        generation.current = token;
        setLoading(true);
        setError('');
        setRequestMissing(false);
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
            setRequestMissing(requestResult.reason?.status === 404);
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
        setResponseDialog(null);
        load();
        return () => {
            generation.current += 1;
        };
    }, [load]);

    useEffect(() => {
        if (!isRecruiter && !isStudent) {
            setCard(null);
            setCardReady(true);
            return undefined;
        }
        let cancelled = false;
        setCardReady(false);
        setCardMissing(false);
        const loadCard = isRecruiter ? getRecruiterMe() : getStudentMe();
        loadCard
            .then((card) => {
                if (cancelled) return;
                const next = card?.id;
                setCard(card);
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
                setCard(null);
                setCardMissing(err?.status === 404);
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
    }, [cardAttempt, isRecruiter, isStudent, me?.id]);

    // Неизвестный владелец или неизвестная карточка не дают права управления.
    const canManage = isRecruiter && cardReady && belongsToUser(request, cardId);
    const draft = request?.status === 'DRAFT';
    const open = request?.status === 'OPEN';
    const canDecide = canManage && canDecideRecruitmentResponses(request?.status);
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
    const activeResponseDialog = isStudent && responseDialog?.requestId === id ? responseDialog : null;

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
        dismissToast();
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
            recordRequestActivity(me?.id, id);
            if (publishing) await publishRecruitmentDraft(id);
            if (generation.current !== token) return;
            setEditorMode(null, { replace: true });
            await load();
            if (generation.current === token + 1) {
                setNotification({ message: publishing ? 'Заявка опубликована' : draft ? 'Черновик сохранён' : 'Заявка сохранена' });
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
        dismissToast();
        try {
            await closeRecruitmentRequest(id);
            recordRequestActivity(me?.id, id);
            setNotification({ message: 'Заявка закрыта. Полученные отклики можно обработать.' });
            await load();
            logDebug109(() => ({
                scenario: 'request.manage',
                stage: 'request.close.result',
                ok: true,
                ids: { requestId: id },
            }));
        } catch (err) {
            setNotification({ message: err.message || 'Не удалось закрыть заявку', tone: 'error' });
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

    function showResponseDialog(description, options = {}) {
        setResponseDialog({ requestId: id, description, ...options });
    }

    async function getResumePrompt(account) {
        const readiness = account?.accountStatus === 'PENDING_APPROVAL' && cardId
            ? await getCommunicationReadiness({ skipAuthRedirect: true }).catch(() => null)
            : null;
        return responseResumePrompt(account, card, {
            readiness,
            cardMissing,
            hasLocalDraft: Boolean(loadResumeCreatorStep(cardId) || loadProfileDraft(cardId) || loadExperienceDraft(cardId)),
        });
    }

    async function handleRespond(event) {
        if (!isStudent || ownResponse || saving || loading || !cardReady) return;
        responseTrigger.current = event.currentTarget;
        if (!open) {
            showResponseDialog(request?.status === 'CLOSED'
                ? 'Заявка закрыта. Работодатель больше не принимает отклики.'
                : 'Сейчас заявка недоступна для отклика.');
            return;
        }

        const token = generation.current;
        setSaving(true);
        dismissToast();
        try {
            const account = me?.accountStatus === 'APPROVED' && me.emailVerified !== false
                ? me
                : await fetchAuthMe({ reload: true }).catch(() => me);
            const resume = await getResumePrompt(account);
            if (generation.current !== token) return;
            if (resume) {
                showResponseDialog(resume.description, resume);
                return;
            }
            if (!cardId || ownResponseState.state === 'unknown') {
                showResponseDialog(!cardId
                    ? 'Не удалось загрузить карточку студента. Попробуйте ещё раз.'
                    : 'Не удалось проверить, отправляли ли вы отклик. Попробуйте ещё раз.',
                { retry: true });
                return;
            }

            logDebug109(() => ({
                scenario: 'response.submit',
                stage: 'requestPage.response.submit',
                endpoint: 'recruitment-requests/{id}/responses',
                ok: true,
                ids: { requestId: id, cardId },
                flags: { loading: true, ownResponseBefore: false },
            }));
            await respondToRecruitment(id);
            if (generation.current !== token) return;
            setNotification({ message: 'Отклик отправлен' });
            await load();
            logDebug109(() => ({
                scenario: 'response.submit',
                stage: 'requestPage.response.result',
                ok: true,
                ids: { requestId: id },
                flags: { loading: false },
            }));
        } catch (err) {
            if (generation.current !== token) return;
            const resume = err?.status === 403
                ? await getResumePrompt(await fetchAuthMe({ reload: true }).catch(() => me))
                : null;
            if (generation.current !== token) return;
            const fallback = err?.status === 404
                ? 'Заявка больше не доступна для отклика.'
                : 'Не удалось отправить отклик. Попробуйте ещё раз.';
            showResponseDialog(resume?.description || err?.responseBody?.message || fallback, resume ?? {});
            if (err?.status === 409) await load();
            logDebug109(() => ({
                scenario: 'response.submit',
                stage: 'requestPage.response.result',
                ok: false,
                errorType: errorTypeOf(err),
                ids: { requestId: id },
                flags: { loading: false },
            }));
        } finally {
            setSaving(false);
        }
    }

    function retryResponseCheck() {
        setResponseDialog(null);
        if (!cardId) setCardAttempt((attempt) => attempt + 1);
        void load();
    }

    async function handleDecision(response, accept) {
        if (busyId != null || !canDecide || response?.status !== 'PENDING' || (accept && !hasPlaces)) return;
        setBusyId(response.id);
        dismissToast();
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
            recordRequestActivity(me?.id, id);
            setNotification({ message: accept ? 'Отклик принят' : 'Отклик отклонён' });
            await load();
            logDebug109(() => ({
                scenario: 'response.decision',
                stage: accept ? 'response.accept.result' : 'response.reject.result',
                ok: true,
                ids: { requestId: id, responseId: response?.id },
                flags: { loading: false },
            }));
        } catch (err) {
            setNotification({ message: err.message || 'Не удалось обновить отклик', tone: 'error' });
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
                <Header />
                <main className="requestsPage__main requestWizardPage">
                    <BackNavigation onClick={cancelEditing} disabled={saving}>К заявке</BackNavigation>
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
        ...(isStudent && request?.recruiterCompanyName?.trim() ? [['Компания', request.recruiterCompanyName.trim()]] : []),
        ['Специальности', namesById(request?.specialityIds, specialities)],
        ['Публикация', publication],
        ['Готовы запросить студентов', readyLabel(request?.readyToRequestStudents)],
    ];
    if (responsesLoaded) detailFacts.push(['Принято откликов', accepted]);

    const actions = canEdit && (
        <div className="requestDetail__actions">
            <Button variant={draft ? 'secondary' : 'primary'} disabled={saving || loading} onClick={() => openEditor()}>
                <Icon name="edit" source="product" size={16} inheritColor />Редактировать
            </Button>
            {draft && <Button disabled={saving || loading} onClick={() => openEditor('publish')}>Опубликовать</Button>}
            {open && <Button variant="danger" disabled={saving || loading} onClick={handleClose}>Закрыть заявку</Button>}
        </div>
    );

    return (
        <div className="requestsList requestDetail ds" data-role={isRecruiter ? 'employer' : 'student'}>
            <Header />
            <main className="requestDetail__main">
                <BackNavigation as={Link} to="/recruitment-requests">{isStudent ? 'К предложениям' : 'К заявкам'}</BackNavigation>

                {error && isStudent && requestMissing ? (
                    <Card className="requestDetail__feedback">
                        <h2>Заявка недоступна</h2>
                        <Button variant="outline" aria-haspopup="dialog" onClick={(event) => {
                            responseTrigger.current = event.currentTarget;
                            showResponseDialog('Заявка больше не доступна для просмотра и отклика.');
                        }}>Почему нельзя откликнуться</Button>
                    </Card>
                ) : error && (
                    <Card className="requestDetail__feedback">
                        <p className="requestDetail__error" role="alert">{error}</p>
                        <Button variant="outline" onClick={load}>Повторить</Button>
                    </Card>
                )}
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
                                ) : ownResponse ? (
                                    <div className="requestDetail__responseStatus">
                                        <Status tone={responseStatus?.tone}>{responseStatus?.label || 'Отклик отправлен'}</Status>
                                    </div>
                                ) : (
                                    <div className="requestDetail__feedback">
                                        <Button busy={saving} disabled={loading} variant={open ? 'primary' : 'outline'}
                                            onClick={handleRespond} aria-haspopup={!open ? 'dialog' : undefined}>
                                            {saving ? 'Проверяем…' : open ? 'Откликнуться' : 'Почему нельзя откликнуться'}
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
                                {request?.status === 'CLOSED' && responses.some((response) => response.status === 'PENDING') && <p>Новые отклики не принимаются. Полученные можно обработать.</p>}
                                {!canDecide && responses.length > 0 && <p>Решения по откликам недоступны.</p>}
                                {canDecide && !hasPlaces && <p>Все места заняты.</p>}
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
            <MessageDialog open={Boolean(activeResponseDialog)} title="Отклик недоступен"
                description={activeResponseDialog?.description} onDismiss={() => setResponseDialog(null)}
                returnFocusRef={responseTrigger}>
                {activeResponseDialog?.to ? (
                    <Button as={Link} to={activeResponseDialog.to} onClick={() => setResponseDialog(null)}>
                        {activeResponseDialog.action}
                    </Button>
                ) : activeResponseDialog?.retry && <Button onClick={retryResponseCheck}>Повторить</Button>}
            </MessageDialog>
            <Toast notification={notification} onDismiss={dismissToast} />
        </div>
    );
};

export default RecruitmentRequestPage;
