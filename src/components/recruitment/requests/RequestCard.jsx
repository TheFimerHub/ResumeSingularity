import { Link } from 'react-router-dom';
import { Button, Status } from '../../../../design-system/components.jsx';
import { CountBadge, ActionMenu, ListCard } from '../../../../design-system/list-patterns.jsx';
import { Icon } from '../../../../design-system/icons/index.jsx';
import {
    deadlineText,
    requestCity,
    requestDisplayStatus,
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
    newResponsesCount,
    responsesState = 'loading',
    onOpenResponses,
    onClose,
    onDelete,
    closing,
}) => {
    const { id, status: requestStatus } = request;
    const status = requestStatusMeta(requestStatus);
    const title = requestTitle(request, specialities);
    const requestPath = `/recruitment-requests/${encodeURIComponent(String(id))}`;
    const isDraft = requestStatus === 'DRAFT';
    const canEdit = isDraft || requestStatus === 'OPEN';
    const hasResponses = responsesState === 'ok' && responsesCount > 0;

    return (
        <ListCard variant="raised" className="requestsList__card" closed={requestDisplayStatus(requestStatus) === 'CLOSED'}>
            <div className="requestsList__cardHead">
                <span className="requestsList__muted">{requestKind(request)}</span>
                <Status tone={status.tone} icon={status.icon}>{status.label}</Status>
            </div>

            <div className="requestsList__cardBody">
                <h2><Link className="requestsList__titleLink" to={requestPath}>{title}</Link></h2>
                <ul className="requestsList__meta">
                    <li><Icon name="location" size={16} strokeWidth={1.5} />{requestCity(request, cities)}</li>
                    <li><Icon name="users" size={16} />{studentsText(request)}</li>
                    {!isDraft && <li>{deadlineText(request)}</li>}
                </ul>
            </div>

            <div className="requestsList__cardFooter">
                {isDraft && (
                    <Button as={Link} to={`${requestPath}?edit=1`} variant="ghost" className="requestsList__responsesButton">
                        <Icon name="edit" source="product" size={16} />
                        Редактировать
                    </Button>
                )}
                {!isDraft && (hasResponses ? (
                    <Button variant="ghost" className="requestsList__responsesButton" onClick={() => onOpenResponses(request)}>
                        <Icon name="users" size={16} />
                        <span>Смотреть отклики ({responsesCount})</span>
                        {newResponsesCount > 0 && <CountBadge>+{newResponsesCount}</CountBadge>}
                    </Button>
                ) : (
                    <span className="requestsList__responseMessage">{responsesMessages[responsesState]}</span>
                ))}

                <ActionMenu label={`Действия с заявкой «${title}»`} disabled={closing}>
                    {(closeMenu) => (
                        <>
                            <Link to={canEdit ? `${requestPath}?edit=1` : requestPath}>
                                {canEdit ? 'Редактировать' : 'Открыть заявку'}
                            </Link>
                            {requestStatus === 'OPEN' && (
                                <button type="button" onClick={() => { closeMenu(); onClose(request); }}>
                                    Закрыть заявку
                                </button>
                            )}
                            <button type="button" aria-haspopup="dialog" onClick={() => { closeMenu(); onDelete(request); }}>
                                Удалить заявку
                            </button>
                        </>
                    )}
                </ActionMenu>
            </div>
        </ListCard>
    );
};

export default RequestCard;
