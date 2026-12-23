import { Icon } from './icons/index.jsx';
import { ListCard } from './list-patterns.jsx';
import './offer-card.css';

export function OfferCard({ title, company, format, formatTone, salary, description, specialities, location, workload, places, ...linkProps }) {
  const subtitle = specialities?.trim();
  return (
    <ListCard className="ds-offer-card" {...linkProps}>
      <div className="ds-offer-card__top">
        {format && <span className="ds-tag ds-offer-card__format" data-tone={formatTone}>{format}</span>}
        {salary && <span className="ds-offer-card__salary">{salary}</span>}
      </div>
      <h3>{title}</h3>
      {company && <p className="ds-offer-card__company">{company}</p>}
      {description && <p className="ds-offer-card__description">{description}</p>}
      {subtitle && subtitle !== title.trim() && <p className="ds-offer-card__specialities">{subtitle}</p>}
      <div className="ds-offer-card__footer">
        <ul>
          {location && <li><Icon name="location" size={16} />{location}</li>}
          {workload && <li><Icon name="clock" size={16} />{workload}</li>}
          {places && <li><Icon name="users" size={16} />{places}</li>}
        </ul>
        {linkProps.as && <span>Подробнее <Icon name="arrow-right" size={16} /></span>}
      </div>
    </ListCard>
  );
}
