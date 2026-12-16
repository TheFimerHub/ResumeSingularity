import { ListFilters, ListSort } from '../../../../design-system/list-patterns.jsx';
import { SortIcon } from './icons.jsx';

const RequestFilters = ({
    filters,
    active,
    onChange,
    ariaLabel,
    sortValue,
    sortOptions,
    onSortChange,
}) => (
    <div className="requestsList__toolbar">
        <ListFilters options={filters} value={active} onChange={onChange} label={ariaLabel} />
        <ListSort options={sortOptions} value={sortValue} onChange={onSortChange} icon={<SortIcon />} />
    </div>
);

export default RequestFilters;
