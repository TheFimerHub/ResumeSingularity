import { useEffect, useId, useRef, useState } from 'react';
import { Button, Card, CheckboxMark, Field, TagSearch } from './components.jsx';
import { Icon } from './icons/index.jsx';
import './list-patterns.css';

export function ListCard({ closed = false, className = '', children, ...props }) {
  return <Card className={`ds-list-card ${className}`} data-closed={closed || undefined} {...props}>{children}</Card>;
}

export function DirectorySearch({ className = '', label, placeholder, value, onChange, onSearch }) {
  return (
    <form className={`ds-directory-search ${className}`} role="search" onSubmit={event => {
      event.preventDefault();
      onSearch(value.trim());
    }}>
      <TagSearch aria-label={label} placeholder={placeholder} value={value}
        onChange={event => onChange(event.target.value)} enterKeyHint="search" />
      <Button type="submit">Найти</Button>
    </form>
  );
}

export function CountBadge({ children }) {
  return <span className="ds-count-badge">{children}</span>;
}

export function ListTabs({ id, label, items, value, onChange }) {
  function moveFocus(event, index) {
    const lastIndex = items.length - 1;
    const targets = {
      ArrowLeft: index === 0 ? lastIndex : index - 1,
      ArrowRight: index === lastIndex ? 0 : index + 1,
      Home: 0,
      End: lastIndex,
    };
    const nextItem = items[targets[event.key]];
    if (!nextItem) return;

    event.preventDefault();
    event.currentTarget.parentElement.children[targets[event.key]].focus();
    onChange(nextItem.id);
  }

  return (
    <div className="ds-list-tabs" role="tablist" aria-label={label}>
      {items.map((item, index) => (
        <button key={item.id} id={`${id}-tab-${item.id}`} type="button" role="tab"
          aria-controls={`${id}-panel-${item.id}`} aria-selected={item.id === value}
          tabIndex={item.id === value ? 0 : -1}
          onClick={() => onChange(item.id)} onKeyDown={(event) => moveFocus(event, index)}>
          {item.icon}
          {item.label}
          {item.count > 0 && <CountBadge>{item.countPrefix}{item.count}</CountBadge>}
        </button>
      ))}
    </div>
  );
}

export function ListFilters({ options, value, onChange, label }) {
  return (
    <div className="ds-list-filters" role="group" aria-label={label}>
      {options.map(({ id, label }) => (
        <Button key={id} variant="ghost" aria-pressed={id === value}
          data-filter-active={id === value && id !== options[0]?.id || undefined} onClick={() => onChange(id)}>
          {label}
        </Button>
      ))}
    </div>
  );
}

export function ListSort({ label = 'Сортировка', options, value, onChange, icon }) {
  return (
    <Field label={label} hideLabel variant="toolbar" prefix={icon} options={options.map(({ id, label }) => [id, label])}
      value={value} data-filter-active={value !== options[0]?.id || undefined}
      onChange={(event) => onChange(event.target.value)} />
  );
}

export function ViewSwitcher({ label, options, value, onChange }) {
  return (
    <div className="ds-view-switcher" role="group" aria-label={label}>
      {options.map(({ id, label: optionLabel, icon }) => (
        <button key={id} type="button" aria-label={optionLabel} title={optionLabel}
          aria-pressed={id === value} onClick={() => onChange(id)}>
          <Icon name={icon} size={18} />
        </button>
      ))}
    </div>
  );
}

export function FilterChoice({ children, ...props }) {
  return (
    <label className="ds-filter-choice">
      <input type="checkbox" {...props} />
      <span>{children}</span>
      <CheckboxMark />
    </label>
  );
}


export function DirectoryFilters({ className = '', bodyClassName = '', open, onToggle, active, count = 0, children }) {
  return (
    <aside className={`ds-directory-filters ${className}`}>
      <details open={open} onToggle={event => onToggle(event.currentTarget.open)}>
        <summary className="ds-directory-filter-title" data-active={active || undefined}>
          <span className="ds-directory-filter-icon" aria-hidden="true" />
          Фильтры{count > 0 && ` · ${count}`}
          <span className="ds-directory-filter-chevron" aria-hidden="true" />
        </summary>
        <div className={`ds-directory-filter-body ${bodyClassName}`}>{children}</div>
      </details>
    </aside>
  );
}

export function DirectoryFilterGroup({ title, options, selected, onChange, children }) {
    return (
        <fieldset className="ds-directory-filter-group">
            <legend>{title}</legend>
            {children}
            <div className="ds-directory-filter-options">
                {options.map(({ id, name }) => (
                    <FilterChoice key={id} checked={selected.includes(id)}
                        onChange={() => onChange(selected.includes(id) ? selected.filter(value => value !== id) : [...selected, id])}>
                        {name}
                    </FilterChoice>
                ))}
            </div>
        </fieldset>
    );
}

export function ActionMenu({ label, disabled, children }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef(null);
  const trigger = useRef(null);

  useEffect(() => {
    if (!open) return;

    function closeOutside(event) {
      if (!root.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  function close() {
    setOpen(false);
    trigger.current?.focus();
  }

  return (
    <div ref={root} className="ds-action-menu"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') {
          event.stopPropagation();
          close();
        }
      }}>
      <Button ref={trigger} className="ds-action-menu-trigger" variant="ghost"
        aria-label={label} aria-expanded={open} aria-controls={id} disabled={disabled}
        onClick={() => setOpen((current) => !current)}>
        <Icon name="request-menu" source="product" size={16} />
      </Button>
      <div id={id} className="ds-action-menu-panel" hidden={!open}>{open && children(close)}</div>
    </div>
  );
}

export function EmptyState({ title, description, action, icon }) {
  const id = useId();

  return (
    <section className="ds-empty-state" aria-labelledby={id}>
      {icon && <span className="ds-empty-state-icon" aria-hidden="true">{icon}</span>}
      <h2 id={id}>{title}</h2>
      {description && <p>{description}</p>}
      {action && <div className="ds-empty-state-action">{action}</div>}
    </section>
  );
}
