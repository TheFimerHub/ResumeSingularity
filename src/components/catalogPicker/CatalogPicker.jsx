import { useRef, useState } from 'react';
import { Button, Choice, FieldHelp, Tag, TagSearch } from '../../../design-system/components.jsx';
import './catalogPicker.css';

const INITIAL_OPTIONS = 5;

export default function CatalogPicker({ id, label, required, placeholder, help, catalog, selected, error, onChange, anyLabel, className = '' }) {
    const [query, setQuery] = useState('');
    const [limit, setLimit] = useState(INITIAL_OPTIONS);
    const { items, status, retry } = catalog;
    const searchInput = useRef(null);
    const search = query.trim().toLocaleLowerCase('ru');
    const results = items.filter(({ id: itemId, name }) =>
        !selected.includes(itemId) && name.toLocaleLowerCase('ru').includes(search),
    );
    const allSelected = Boolean(anyLabel) && items.length > 0 && items.every(({ id: itemId }) => selected.includes(itemId));
    const selectedItems = allSelected ? [] : items.filter(({ id: itemId }) => selected.includes(itemId));

    function toggleAll() {
        onChange(allSelected ? [] : items.map(({ id }) => id));
        setQuery('');
        setLimit(INITIAL_OPTIONS);
    }

    function toggle(itemId) {
        const removing = selected.includes(itemId);
        onChange(removing ? selected.filter((value) => value !== itemId) : [...selected, itemId]);
        if (!removing) {
            setQuery('');
            setLimit(INITIAL_OPTIONS);
        }
        searchInput.current?.focus();
    }

    return (
        <div className={`ds-catalog-picker ${className}`}>
            <div className="ds-field-heading">
                <label className="ds-catalog-picker__label" id={`${id}-label`} htmlFor={id}>
                    {label}{required && <span className="ds-catalog-picker__required" aria-hidden="true"> *</span>}
                </label>
                {help && <FieldHelp id={`${id}-help`} label={`Подсказка к полю «${label}»`}>{help}</FieldHelp>}
            </div>
            <TagSearch
                ref={searchInput}
                id={id}
                value={query}
                placeholder={placeholder}
                disabled={status !== 'ready' || items.length === 0}
                aria-invalid={Boolean(error)}
                aria-describedby={[help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(' ') || undefined}
                onChange={(event) => {
                    setQuery(event.target.value);
                    setLimit(INITIAL_OPTIONS);
                }}
                onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.preventDefault();
                }}
            >
                {selectedItems.map((item) => (
                    <Tag key={item.id} onRemove={() => toggle(item.id)}>{item.name}</Tag>
                ))}
            </TagSearch>
            {error && <p className="ds-catalog-picker__error" id={`${id}-error`}>{error}</p>}
            {status === 'loading' && <p className="ds-catalog-picker__hint" role="status">Загружаем варианты…</p>}
            {status !== 'loading' && items.length === 0 && (
                <div className="ds-catalog-picker__message" role="status">
                    <p className="ds-catalog-picker__hint">
                        {status === 'error' ? 'Не удалось загрузить варианты.' : 'В справочнике пока нет вариантов.'}
                    </p>
                    <Button variant="ghost" data-catalog-retry onClick={retry}
                        aria-describedby={error ? `${id}-error` : undefined}>Повторить</Button>
                </div>
            )}
            {items.length > 0 && results.length === 0 && search && (
                <p className="ds-catalog-picker__hint" role="status">Ничего не найдено. Попробуйте другой запрос.</p>
            )}
            {anyLabel && status === 'ready' && items.length > 0 && (
                <Choice checked={allSelected} onChange={toggleAll}>{anyLabel}</Choice>
            )}
            {results.length > 0 && (
                <div className="ds-catalog-picker__chips" role="group" aria-labelledby={`${id}-label`}>
                    {results.slice(0, limit).map((item) => (
                        <Tag key={item.id} onClick={() => toggle(item.id)}>{item.name}</Tag>
                    ))}
                </div>
            )}
            {limit < results.length && (
                <Button variant="ghost" className="ds-catalog-picker__more" onClick={() => setLimit(limit + 15)}>
                    Показать ещё
                </Button>
            )}
        </div>
    );
}
