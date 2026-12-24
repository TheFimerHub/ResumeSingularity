import { Link } from 'react-router-dom';
import { formatResponseDate, parseApiTimestamp } from '../../../utils/apiTimestamp.js';
import { canDecideRecruitmentResponses } from '../../../utils/release109Logic.js';
import { Button, Status } from '../../../../design-system/components.jsx';
import { Icon } from '../../../../design-system/icons/index.jsx';
import {
    requestStatusMeta,
    responseDateValue,
    responseStatusMeta,
    studentInitials,
    studentName,
} from './requestUtils.js';

function ResponseRow({ response, stats, busy, decisionPending, onDecision, showRequest }) {
    const name = studentName(response);
    const status = responseStatusMeta(response.status);
    const request = response.request;
    const requestStatus = requestStatusMeta(request?.status);
    const title = response.requestTitle || 'Заявка';
    const needed = Number(stats?.needed) || 0;
    const accepted = Number(stats?.accepted) || 0;
    const hasPlaces = stats?.hasPlaces ?? (needed <= 0 || accepted < needed);
    const canDecide = response.status === 'PENDING' && canDecideRecruitmentResponses(request?.status);
    const date = responseDateValue(response);
    const dateText = formatResponseDate(date);
    const studentPath = response.studentId == null ? null : `/profile/${encodeURIComponent(String(response.studentId))}`;

    return (
        <tr className="requestsList__responseRow" role="row">
            <td role="cell" className="requestsList__studentCell">
                <div className="requestsList__student">
                    <span className="requestsList__avatar" aria-hidden="true">
                        {studentInitials(response)}
                    </span>
                    <div>
                        {studentPath ? <Link className="requestsList__titleLink" to={studentPath}>{name}</Link> : <strong>{name}</strong>}
                        <p className="requestsList__muted">{response.speciality || 'Специальность не указана'}</p>
                    </div>
                </div>
            </td>

            {showRequest && (
                <td role="cell" className="requestsList__responseRequest">
                    {request?.id != null ? (
                        <Link className="requestsList__requestLink" to={`/recruitment-requests/${encodeURIComponent(String(request.id))}`}>
                            {title}
                        </Link>
                    ) : <span>{title}</span>}
                    <p className="requestsList__muted">{requestStatus.label}</p>
                </td>
            )}

            <td role="cell" className="requestsList__responseStatus">
                <Status tone={status.tone}>{status.label}</Status>
            </td>

            <td role="cell" className="requestsList__responseDate">
                {dateText ? (
                    <time dateTime={parseApiTimestamp(date)?.toISOString()}>{dateText}</time>
                ) : <span title="Дата отклика неизвестна">—</span>}
            </td>

            <td role="cell" className="requestsList__actionsCell">
                <div className="requestsList__rowActions">
                    {studentPath ? (
                        <Button as={Link} to={studentPath} variant="ghost">Открыть резюме</Button>
                    ) : <span className="requestsList__muted">Резюме недоступно</span>}
                    {canDecide && (
                        <div className="requestsList__decision">
                            <Button variant="secondary" className="requestsList__decisionButton"
                                aria-label="Принять" title={hasPlaces ? 'Принять' : 'Все места заняты'}
                                busy={busy} disabled={decisionPending || !hasPlaces}
                                onClick={() => onDecision(response, true)}>
                                {!busy && <Icon name="check" />}
                            </Button>
                            <Button variant="ghost" className="requestsList__decisionButton"
                                aria-label="Отклонить" title="Отклонить" disabled={decisionPending}
                                onClick={() => onDecision(response, false)}>
                                <Icon name="close" />
                            </Button>
                        </div>
                    )}
                </div>
            </td>
        </tr>
    );
}

const ResponsesList = ({ responses, requestStats, busyResponse, onDecision, showRequest = true }) => (
    <table className="requestsList__responseTable" data-single-request={!showRequest || undefined} role="table" aria-label="Отклики">
        <thead className="requestsList__responseHead" role="rowgroup">
            <tr role="row">
                <th scope="col" role="columnheader">Студент</th>
                {showRequest && <th scope="col" role="columnheader">Заявка</th>}
                <th scope="col" role="columnheader">Статус</th>
                <th scope="col" role="columnheader">Дата отклика</th>
                <th scope="col" role="columnheader">Действия</th>
            </tr>
        </thead>
        <tbody role="rowgroup">
            {responses.map((response) => (
                <ResponseRow key={`${response.requestId}-${response.id ?? studentName(response)}`}
                    response={response} stats={requestStats[String(response.requestId)]}
                    busy={busyResponse?.id === response.id && busyResponse?.requestId === response.requestId}
                    decisionPending={Boolean(busyResponse)} onDecision={onDecision} showRequest={showRequest} />
            ))}
        </tbody>
    </table>
);

export default ResponsesList;
