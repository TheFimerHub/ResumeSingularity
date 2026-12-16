import { useId, useRef } from 'react';
import selectArrow from '../src/assets/icons/resume-select-arrow.svg';
import { Icon } from './icons/index.jsx';
import './tokens.css';
import './components.css';

export function Button({ as: Element = 'button', children, variant = 'primary', className = '', busy = false, disabled, ...props }) {
  const buttonProps = Element === 'button' ? { type: 'button', disabled: disabled || busy } : {};
  return (
    <Element className={`ds-button ds-button--${variant} ${className}`} aria-busy={busy || undefined} {...buttonProps} {...props}>
      {busy && <span className="ds-spinner" aria-hidden="true" />}
      {children}
    </Element>
  );
}

export function Field({ label, hideLabel = false, variant = 'default', hint, error, prefix, options, disabled, readOnly, ...props }) {
  const id = useId();
  const locked = disabled || readOnly;
  const note = error || hint || (disabled ? 'Недоступно' : readOnly ? 'Только для чтения' : undefined);
  const inputProps = {
    id, disabled, 'aria-invalid': error ? true : undefined,
    'aria-describedby': note ? `${id}-note` : undefined,
    ...props,
  };
  return (
    <div className="ds-field" data-disabled={disabled || undefined}>
      <label htmlFor={id} className={hideLabel ? "ds-field-label--hidden" : undefined}>{label}</label>
      <div className="ds-control" data-variant={variant} data-locked={locked || undefined}>
        {prefix && <span aria-hidden="true" className="ds-prefix">{prefix}</span>}
        {options ? (
          <select {...inputProps}>
            {options.map(([value, name]) => <option value={value} key={value}>{name}</option>)}
          </select>
        ) : <input placeholder={disabled ? '—' : ' '} {...inputProps} readOnly={readOnly} />}
        {locked
          ? <Icon name={disabled ? 'lock' : 'eye'} className="ds-field-icon" size={18} />
          : options && <img className="ds-field-icon ds-select-arrow" src={selectArrow} alt="" />}
      </div>
      {note && (
        <span id={`${id}-note`} className={error ? 'ds-field-error' : 'ds-field-note'}>
          {error && <Icon name="warning" size={16} />}{note}
        </span>
      )}
    </div>
  );
}

export function Tag({ children, selected, onClick, onRemove }) {
  if (onRemove) {
    return (
      <button type="button" className="ds-tag ds-tag--selected" onClick={onRemove} aria-label={`Убрать «${children}»`}>
        {children}<Icon name="close" size={16} />
      </button>
    );
  }
  if (onClick) {
    return (
      <button type="button" className="ds-tag" aria-pressed={Boolean(selected)} onClick={onClick}>
        {selected && <Icon name="check" size={16} />}{children}
      </button>
    );
  }
  return <span className="ds-tag">{children}</span>;
}

const statusIcons = { neutral: 'draft', success: 'check', warning: 'clock', error: 'warning', info: 'info' };

export function Status({ tone = 'neutral', variant = 'badge', icon = statusIcons[tone], children }) {
  return (
    <span className={`ds-status ds-status--${tone} ds-status--${variant}`}>
      {icon && <Icon name={icon} size={16} />}{children}
    </span>
  );
}

export function Choice({ children, type = 'checkbox', switchStyle = false, ...props }) {
  return (
    <label className={`ds-choice${switchStyle ? ' ds-choice--switch' : ''}`}>
      <input type={type} role={switchStyle ? 'switch' : undefined} {...props} />
      {switchStyle && (
        <span className="ds-switch-track" aria-hidden="true">
          <span className="ds-switch-thumb" />
        </span>
      )}
      {children}
    </label>
  );
}

export function Stepper({ steps, current, onChange }) {
  return (
    <nav className="ds-stepper" aria-label="Шаги формы">
      <div>
        {steps.map((label, index) => (
          <button type="button" key={label} data-complete={index <= current} aria-current={index === current ? 'step' : undefined}
            aria-label={`Шаг ${index + 1}. ${label}`} onClick={() => onChange(index)}>
            <span className="ds-step-tooltip" aria-hidden="true">{`${index + 1}. ${label}`}</span>
          </button>
        ))}
      </div>
      <p aria-live="polite">Шаг {current + 1} из {steps.length} · {steps[current]}</p>
    </nav>
  );
}

export function Panel({ title, id, children }) {
  return <section className="ds-panel" id={id}><h3>{title}</h3>{children}</section>;
}

export function Card({ variant = 'standard', className = '', children, ...props }) {
  return <article className={`ds-card ds-card--${variant} ${className}`} {...props}>{children}</article>;
}

export function Container({ variant = 'flat', children }) {
  return <div className={`ds-container ds-container--${variant}`}>{children}</div>;
}

export function DialogExample() {
  const ref = useRef(null);
  const id = useId();
  return (
    <>
      <Button variant="secondary" onClick={() => ref.current.showModal()}>Изменить почту</Button>
      <dialog ref={ref} className="ds-dialog" aria-labelledby={id}>
        <form method="dialog">
          <h3 id={id}>Изменить почту</h3>
          <Field label="Новая электронная почта" type="email" hint="Например, name@example.com" autoComplete="email" />
          <div className="ds-actions">
            <Button type="submit" variant="secondary" formNoValidate>Отмена</Button>
            <Button type="submit">Готово</Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
