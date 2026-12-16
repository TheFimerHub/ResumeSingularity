import { Link } from 'react-router-dom';
import { Button, Status } from '../../../../design-system/components.jsx';
import { ChatIcon } from './icons.jsx';
import {
    avatarTone,
    formatResponseDate,
    parseDate,
    requestStatusMeta,
    responseDateValue,
    responseStatusMeta,
    studentInitials,
    studentName,
} from './requestUtils.js';

function ResponseRow({ response, stats, busy, decisionPending, onDecision }) {
    const name = studentName(response);
    const status = responseStatusMeta(response.status);
    const request = response.request;
    const requestStatus = requestStatusMeta(request?.status);
    const title = response.requestTitle || 'Заявка';
    const needed = Number(stats?.needed) || 0;
    const accepted = Number(stats?.accepted) || 0;
    const hasPlaces = needed <= 0 || accepted < needed;
    const canDecide = response.status === 'PENDING' && request?.status === 'OPEN';
    const date = responseDateValue(response);
    const dateText = formatResponseDate(date);
    const studentPath = response.studentId == null ? null : `/profile/${encodeURIComponent(String(response.studentId))}`;

    return (
        <li className="requestsList__responseRow">
            <div className="requestsList__student">
                <span className="requestsList__avatar" data-tone={avatarTone(response.studentId || name)} aria-hidden="true">
                    {studentInitials(response)}
                </span>
                <div>
                    {studentPath ? <Link className="requestsList__titleLink" to={studentPath}>{name}</Link> : <strong>{name}</strong>}
                    <p className="requestsList__muted">{response.speciality || 'Специальность не указана'}</p>
                </div>
            </div>

            <div className="requestsList__responseRequest">
                {request?.id != null ? (
                    <Link className="requestsList__requestLink" to={`/recruitment-requests/${encodeURIComponent(String(request.id))}`}>
                        {title}
                    </Link>
                ) : <span>{title}</span>}
                <p className="requestsList__muted">{requestStatus.label}</p>
            </div>

            <div className="requestsList__responseStatus">
                <Status tone={status.tone}>{status.label}</Status>
            </div>

            <div className="requestsList__responseDate">
                {dateText ? (
                    <time dateTime={parseDate(date)?.toISOString()}>{dateText}</time>
                ) : <span title="Дата отклика неизвестна">—</span>}
            </div>

            <div className="requestsList__rowActions">
                {studentPath ? (
                    <>
                        <Button as={Link} to={studentPath} variant="secondary">Открыть резюме</Button>
                        <Button variant="ghost" className="requestsList__message" disabled
                            aria-label={`Чат со студентом ${name} пока недоступен`}
                            title="Чаты ещё не реализованы в приложении">
                            <ChatIcon />
                        </Button>
                    </>
                ) : <span className="requestsList__muted">Резюме недоступно</span>}

                {canDecide && (
                    <div className="requestsList__decision">
                        <Button variant="outline" busy={busy} disabled={decisionPending || !hasPlaces}
                            title={!hasPlaces ? 'Все места заняты' : undefined}
                            onClick={() => onDecision(response, true)}>
                            Принять
                        </Button>
                        <Button variant="ghost" disabled={decisionPending} onClick={() => onDecision(response, false)}>
                            Отклонить
                        </Button>
                    </div>
                )}
            </div>
        </li>
    );
}

const ResponsesList = ({ responses, requestStats, busyResponse, onDecision }) => (
    <div>
        <div className="requestsList__responseHead" aria-hidden="true">
            <span>Студент</span>
            <span>Заявка</span>
            <span>Статус</span>
            <span>Дата отклика</span>
            <span />
        </div>

        <ul className="requestsList__responseList" aria-label="Отклики">
            {responses.map((response) => (
                <ResponseRow key={`${response.requestId}-${response.id ?? studentName(response)}`}
                    response={response} stats={requestStats[String(response.requestId)]}
                    busy={busyResponse?.id === response.id && busyResponse?.requestId === response.requestId}
                    decisionPending={Boolean(busyResponse)} onDecision={onDecision} />
            ))}
        </ul>
    </div>
);

export default ResponsesList;
