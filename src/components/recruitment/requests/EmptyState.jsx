import { InboxIcon } from './icons.jsx';

const EmptyState = ({ title, description, action = null }) => (
    <section className="requestsPage__empty" aria-live="polite">
        <span className="requestsPage__emptyIcon">
            <InboxIcon />
        </span>
        <h2 className="requestsPage__emptyTitle">{title}</h2>
        {description ? <p className="requestsPage__emptyText">{description}</p> : null}
        {action}
    </section>
);

export default EmptyState;
