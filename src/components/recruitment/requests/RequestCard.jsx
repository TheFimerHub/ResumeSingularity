import { Link } from 'react-router-dom';
import { Button, Card, Status } from '../../../../design-system/components.jsx';
import { CountBadge, ActionMenu } from '../../../../design-system/list-patterns.jsx';
import { Icon } from '../../../../design-system/icons/index.jsx';
import { LocationIcon, UsersIcon } from './icons.jsx';
import {
    deadlineText,
    requestCity,
    requestKind,
    requestStatusMeta,
    requestTitle,
    studentsText,
} from './requestUtils.js';

const responsesMessages = {
    loading: 'Загружаем отклики…',
    skipped: 'Отклики не загружены',
    error: 'Отклики недоступны',
    ok: 'Нет откликов',
};

const RequestCard = ({
    request,
    specialities,
    cities,
    responsesCount,
    responsesState = 'loading',
    onOpenResponses,
    onArchive,
    onClose,
    archiving,
}) => {
    const { id, status: requestStatus } = request;
    const status = requestStatusMeta(requestStatus);
    const title = requestTitle(request, specialities);
    const requestPath = `/recruitment-requests/${encodeURIComponent(String(id))}`;
    const isDraft = requestStatus === 'DRAFT';
    const canArchive = requestStatus === 'OPEN' || requestStatus === 'CLOSED';
    const hasResponses = responsesState === 'ok' && responsesCount > 0;

    return (
        <Card className="requestsList__card">
            <div className="requestsList__cardHead">
                <span className="requestsList__muted">{requestKind(request)}</span>
                <Status tone={status.tone} icon={status.icon}>{status.label}</Status>
            </div>

            <div className="requestsList__cardBody">
                <h2><Link className="requestsList__titleLink" to={requestPath}>{title}</Link></h2>
                <ul className="requestsList__meta">
                    <li><LocationIcon />{requestCity(request, cities)}</li>
                    <li><UsersIcon />{studentsText(request)}</li>
                    {!isDraft && <li>{deadlineText(request)}</li>}
                </ul>
            </div>

            <div className="requestsList__cardFooter">
                {!isDraft && (hasResponses ? (
                    <Button variant="ghost" className="requestsList__responsesButton" onClick={() => onOpenResponses(request)}>
                        <Icon name="request-inbox" source="product" />
                        Смотреть отклики
                        <CountBadge>{responsesCount}</CountBadge>
                    </Button>
                ) : (
                    <span className="requestsList__responseMessage">{responsesMessages[responsesState]}</span>
                ))}

                <ActionMenu label={`Действия с заявкой «${title}»`} disabled={archiving}>
                    {(closeMenu) => (
                        <>
                            <Link to={requestPath}>{requestStatus === 'ARCHIVED' ? 'Открыть заявку' : 'Редактировать'}</Link>
                            {requestStatus === 'OPEN' && (
                                <button type="button" onClick={() => { closeMenu(); onClose(request); }}>
                                    Закрыть заявку
                                </button>
                            )}
                            <button type="button" disabled title="Удаление пока не поддерживается API">Удалить навсегда</button>
                            {canArchive && (
                                <button type="button" onClick={() => { closeMenu(); onArchive(request); }}>В архив</button>
                            )}
                        </>
                    )}
                </ActionMenu>
            </div>
        </Card>
    );
};

export default RequestCard;
