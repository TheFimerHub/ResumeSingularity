import inboxIcon from '../../../assets/icons/request-inbox.svg';

const RequestsTabs = ({ active, onChange, responsesCount = 0 }) => (
    <nav className="requestsPage__tabs" aria-label="Раздел заявок">
        <button
            type="button"
            className={`requestsPage__tab${active === 'requests' ? ' is-active' : ''}`}
            aria-current={active === 'requests' ? 'page' : undefined}
            onClick={() => onChange('requests')}
        >
            Заявки
        </button>
        <button
            type="button"
            className={`requestsPage__tab${active === 'responses' ? ' is-active' : ''}`}
            aria-current={active === 'responses' ? 'page' : undefined}
            onClick={() => onChange('responses')}
        >
            <img src={inboxIcon} width={20} height={20} alt="" />
            Все отклики
            {responsesCount > 0 ? (
                <span className="requestsPage__tabCount">{responsesCount}</span>
            ) : null}
        </button>
    </nav>
);

export default RequestsTabs;
