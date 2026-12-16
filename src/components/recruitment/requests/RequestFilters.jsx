import { ChevronsIcon, SortIcon } from './icons.jsx';

const RequestFilters = ({
    filters,
    active,
    onChange,
    ariaLabel,
    sortValue,
    sortOptions = [],
    onSortChange,
}) => (
    <div className="requestsPage__toolbar">
        <div className="requestsPage__filters" role="group" aria-label={ariaLabel}>
            {filters.map((item) => (
                <button
                    key={item.id || 'all'}
                    type="button"
                    className={`requestsPage__filter${active === item.id ? ' is-active' : ''}`}
                    aria-pressed={active === item.id}
                    onClick={() => onChange(item.id)}
                >
                    {item.label}
                </button>
            ))}
        </div>

        {sortOptions.length ? (
            <label className="requestsPage__sort">
                <SortIcon />
                <select
                    value={sortValue}
                    aria-label="Сортировка"
                    onChange={(event) => onSortChange(event.target.value)}
                >
                    {sortOptions.map((item) => (
                        <option key={item.id} value={item.id}>{item.label}</option>
                    ))}
                </select>
                <span className="requestsPage__sortChevrons" aria-hidden="true">
                    <ChevronsIcon />
                </span>
            </label>
        ) : null}
    </div>
);

export default RequestFilters;
