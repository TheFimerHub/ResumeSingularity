import { Link } from 'react-router-dom';
import { ChatIcon } from './icons.jsx';
import {
    avatarTone,
    formatResponseDate,
    requestStatusMeta,
    responseDateValue,
    responseStatusMeta,
    studentInitials,
    studentName,
} from './requestUtils.js';

const ResponsesList = ({
    responses,
    requestStats = {},
    busyId = null,
    onDecision,
}) => (
    <div className="requestsPage__responseTable">
        <div className="requestsPage__tableHead" aria-hidden="true">
            <span>Студент</span>
            <span>Заявка</span>
            <span>Статус</span>
            <span>Дата отклика</span>
            <span />
        </div>

        {responses.map((response) => {
            const name = studentName(response);
            const status = responseStatusMeta(response?.status);
            const request = response?.request;
            const requestStatus = requestStatusMeta(request?.status);
            const requestTitle = response?.requestTitle || 'Заявка';
            const stats = requestStats[String(response?.requestId)] || {};
            const needed = Number(stats.needed) || 0;
            const accepted = Number(stats.accepted) || 0;
            const hasPlaces = needed <= 0 || accepted < needed;
            const canDecide = response?.status === 'PENDING' && request?.status === 'OPEN';
            const dateText = formatResponseDate(responseDateValue(response));
            const studentId = response?.studentId;
            const studentIdText = studentId == null ? '' : encodeURIComponent(String(studentId));
            const busy = busyId === response?.id;
            const acceptDisabled = busy || !canDecide || !hasPlaces;
            const rejectDisabled = busy || !canDecide;

            return (
                <article key={response?.id || `${response?.requestId}-${name}`} className="requestsPage__responseRow" data-status={response?.status || ''}>
                    <div className="requestsPage__student">
                        <span className={`requestsPage__avatar requestsPage__avatar--${avatarTone(studentId || name)}`}>
                            {studentInitials(response)}
                        </span>
                        <span className="requestsPage__studentInfo">
                            {studentIdText ? (
                                <Link className="requestsPage__studentName" to={`/profile/${studentIdText}`}>
                                    {name}
                                </Link>
                            ) : (
                                <span className="requestsPage__studentName">{name}</span>
                            )}
                            <span className="requestsPage__studentRole">{response?.speciality || 'Специальность не указана'}</span>
                        </span>
                    </div>

                    <div className="requestsPage__responseRequestCell">
                        {request?.id != null ? (
                            <Link
                                className="requestsPage__responseRequest"
                                to={`/recruitment-requests/${encodeURIComponent(String(request.id))}`}
                            >
                                {requestTitle}
                            </Link>
                        ) : (
                            <span className="requestsPage__responseRequest">{requestTitle}</span>
                        )}
                        <span className="requestsPage__responseRequestState">{requestStatus.label}</span>
                    </div>

                    <div className="requestsPage__responseStatusCell">
                        <span className={`requestsPage__status requestsPage__status--${status.tone}`}>
                            <span className="requestsPage__statusDot" aria-hidden="true" />
                            {status.label}
                        </span>
                    </div>

                    <time
                        className="requestsPage__responseDate"
                        title={dateText ? undefined : 'API не возвращает дату отклика'}
                    >
                        {dateText || '—'}
                    </time>

                    <div className="requestsPage__rowActions">
                        {studentIdText ? (
                            <Link className="requestsPage__resumeBtn" to={`/profile/${studentIdText}`}>
                                Открыть резюме
                            </Link>
                        ) : (
                            <span className="requestsPage__resumeBtn is-disabled" title="API не вернул studentId">
                                Резюме недоступно
                            </span>
                        )}
                        {studentIdText ? (
                            <button
                                type="button"
                                className="requestsPage__messageBtn"
                                disabled
                                aria-label={`Чат со студентом ${name} пока недоступен`}
                                title="Чаты ещё не реализованы в приложении"
                            >
                                <ChatIcon />
                            </button>
                        ) : null}

                        {canDecide ? (
                            <div className="requestsPage__decision">
                                <button
                                    type="button"
                                    className="requestsPage__decisionBtn requestsPage__decisionBtn--accept"
                                    disabled={acceptDisabled}
                                    title={!hasPlaces ? 'Все места заняты' : undefined}
                                    onClick={() => onDecision?.(response, true)}
                                >
                                    {busy ? '…' : 'Принять'}
                                </button>
                                <button
                                    type="button"
                                    className="requestsPage__decisionBtn requestsPage__decisionBtn--reject"
                                    disabled={rejectDisabled}
                                    onClick={() => onDecision?.(response, false)}
                                >
                                    Отклонить
                                </button>
                            </div>
                        ) : null}
                    </div>
                </article>
            );
        })}
    </div>
);

export default ResponsesList;
