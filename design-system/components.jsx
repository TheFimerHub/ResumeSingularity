import { useId, useRef } from 'react';
import selectArrow from '../src/assets/icons/resume-select-arrow.svg';

export function Button({ children, variant = 'primary', busy = false, disabled, ...props }) {
  return (
    <button type="button" className={`ds-button ds-button--${variant}`} disabled={disabled || busy} aria-busy={busy || undefined} {...props}>
      {busy && <span className="ds-spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function Field({ label, hint, error, prefix, options, disabled, readOnly, ...props }) {
  const id = useId();
  const inputProps = {
    id, disabled, 'aria-invalid': error ? true : undefined,
    'aria-describedby': hint || error ? `${id}-note` : undefined,
    ...props,
  };
  return (
    <div className="ds-field">
      <label htmlFor={id}>{label}</label>
      <div className="ds-control">
        {prefix && <span aria-hidden="true" className="ds-prefix">{prefix}</span>}
        {options ? (
          <>
            <select {...inputProps}>
              {options.map(([value, name]) => <option value={value} key={value}>{name}</option>)}
            </select>
            <img className="ds-select-arrow" src={selectArrow} alt="" />
          </>
        ) : <input {...inputProps} readOnly={readOnly} />}
      </div>
      {(error || hint) && <span id={`${id}-note`} className={error ? 'ds-field-error' : ''}>{error || hint}</span>}
    </div>
  );
}

export function Tag({ children, selected, onClick, onRemove }) {
  if (onRemove) {
    return <button type="button" className="ds-tag ds-tag--selected" onClick={onRemove} aria-label={`Убрать «${children}»`}>{children}<span aria-hidden="true">×</span></button>;
  }
  if (onClick) {
    return <button type="button" className="ds-tag" aria-pressed={selected} onClick={onClick}>{children}</button>;
  }
  return <span className="ds-tag">{children}</span>;
}

export function Status({ tone, children }) {
  return <span className={`ds-status ds-status--${tone}`}>{children}</span>;
}

export function Choice({ children, type = 'checkbox', switchStyle = false, ...props }) {
  return (
    <label className={`ds-choice${switchStyle ? ' ds-choice--switch' : ''}`}>
      <input type={type} role={switchStyle ? 'switch' : undefined} {...props} />
      {switchStyle && <span className="ds-switch-track" aria-hidden="true" />}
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

export function DialogExample() {
  const ref = useRef(null);
  const id = useId();
  return (
    <>
      <Button variant="secondary" onClick={() => ref.current.showModal()}>Изменить почту</Button>
      <dialog ref={ref} className="ds-dialog" aria-labelledby={id}>
        <form method="dialog">
          <h3 id={id}>Изменить почту</h3>
          <Field label="Новая электронная почта" type="email" placeholder="name@example.com" autoComplete="off" />
          <div className="ds-actions">
            <Button type="submit" variant="secondary" formNoValidate>Отмена</Button>
            <Button type="submit">Готово</Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
