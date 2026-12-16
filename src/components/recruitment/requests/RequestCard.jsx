import { useEffect, useRef, useState } from 'react';
import menuIcon from '../../../assets/icons/request-menu.svg';
import { Link } from 'react-router-dom';
import {
    LocationIcon,
    UsersIcon,
} from './icons.jsx';
import {
    deadlineText,
    requestCity,
    requestKind,
    requestStatusMeta,
    requestTitle,
    studentsText,
} from './requestUtils.js';

const RequestCard = ({
    request,
    specialities = [],
    cities = [],
    responsesCount = 0,
    responsesState,
    onOpenResponses,
    onArchive,
    onClose,
    archiving = false,
}) => {
    const [menuOpen, setMenuOpen] = useState(false);
    const menuRoot = useRef(null);
    const menuButton = useRef(null);
    useEffect(() => {
        if (!menuOpen) return;
        function closeOutside(event) {
            if (!menuRoot.current?.contains(event.target)) setMenuOpen(false);
        }
        function escape(event) {
            if (event.key === 'Escape') {
                setMenuOpen(false);
                menuButton.current?.focus();
            }
        }
        document.addEventListener('pointerdown', closeOutside);
        document.addEventListener('keydown', escape);
        return () => {
            document.removeEventListener('pointerdown', closeOutside);
            document.removeEventListener('keydown', escape);
        };
    }, [menuOpen]);
    const status = requestStatusMeta(request?.status);
    const canArchive = request?.status === 'OPEN' || request?.status === 'CLOSED';
    const title = requestTitle(request, specialities);
    const responsesKnown = responsesState === 'ok';
    const responsesFailed = responsesState === 'error';
    const responsesSkipped = responsesState === 'skipped';

    return (
        <article className="requestsPage__card" data-status={request?.status || ''}>
            <div className="requestsPage__cardTop">
                <span className="requestsPage__kind">{requestKind(request)}</span>
                <span className={`requestsPage__status requestsPage__status--${status.tone}`}>
                    {status.label}
                </span>
            </div>

            <div className="requestsPage__cardBody">
                <h2 className="requestsPage__cardTitle">
                    <Link to={`/recruitment-requests/${encodeURIComponent(String(request.id))}`}>{title}</Link>
                </h2>
                <div className="requestsPage__meta">
                    <span>
                        <LocationIcon />
                        {requestCity(request, cities)}
                    </span>
                    <span>
                        <UsersIcon />
                        {studentsText(request)}
                    </span>
                    {request?.status !== 'DRAFT' && <span>{deadlineText(request)}</span>}
                </div>
            </div>

            <div className="requestsPage__cardBottom">
                {request?.status === 'DRAFT' ? <span /> : responsesSkipped ? (
                    <span className="requestsPage__responsesLink is-muted">
                        <span className="requestsPage__inboxIcon" aria-hidden="true" />
                        Отклики не загружены
                    </span>
                ) : responsesFailed ? (
                    <span className="requestsPage__responsesLink is-muted" title="Не удалось загрузить отклики по заявке">
                        <span className="requestsPage__inboxIcon" aria-hidden="true" />
                        Отклики недоступны
                    </span>
                ) : responsesKnown && responsesCount === 0 ? (
                    <span className="requestsPage__responsesLink is-muted">
                        <span className="requestsPage__inboxIcon" aria-hidden="true" />
                        Нет откликов
                    </span>
                ) : !responsesKnown ? (
                    <span className="requestsPage__responsesLink is-muted">Загружаем отклики…</span>
                ) : (
                    <button
                        type="button"
                        className="requestsPage__responsesLink"
                        onClick={() => onOpenResponses?.(request)}
                    >
                        <span className="requestsPage__inboxIcon" aria-hidden="true" />
                        Смотреть отклики
                        <span className="requestsPage__pillCount">{responsesCount}</span>
                    </button>
                )}

                <div className="requestsPage__cardActions" ref={menuRoot}
                    onBlur={(event) => {
                        if (!event.currentTarget.contains(event.relatedTarget)) setMenuOpen(false);
                    }}>
                    <button type="button" className="requestsPage__mini" ref={menuButton}
                        aria-label={`Действия с заявкой «${title}»`} aria-expanded={menuOpen}
                        disabled={archiving} onClick={() => setMenuOpen(!menuOpen)}>
                        <img src={menuIcon} width={20} height={20} alt="" />
                    </button>
                    {menuOpen && <div className="requestsPage__cardMenu">
                        <Link to={`/recruitment-requests/${encodeURIComponent(String(request.id))}${request.status === 'ARCHIVED' ? '' : '?edit=1'}`}>
                            {request.status === 'ARCHIVED' ? 'Открыть заявку' : 'Редактировать'}
                        </Link>
                        {request.status === 'OPEN' && <button type="button" disabled={archiving}
                            onClick={() => { setMenuOpen(false); onClose?.(request); }}>
                            Закрыть заявку
                        </button>}
                        <button type="button" disabled title="Удаление пока не поддерживается API">Удалить навсегда</button>
                        {canArchive && <button type="button" disabled={archiving}
                            onClick={() => { setMenuOpen(false); onArchive?.(request); }}>
                            В архив
                        </button>}
                    </div>}
                </div>
            </div>
        </article>
    );
};

export default RequestCard;
