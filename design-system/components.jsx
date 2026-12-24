import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from './icons/index.jsx';
import searchIcon from '../src/assets/icons/searchIcon.svg';
import './tokens.css';
import './components.css';
import './tags.css';
import './tag-search.css';

export function Button({ as: Element = 'button', children, variant = 'primary', className = '', busy = false, disabled, ...props }) {
  const buttonProps = Element === 'button' ? { type: 'button', disabled: disabled || busy } : {};
  return (
    <Element className={`ds-button ds-button--${variant} ${className}`} aria-busy={busy || undefined} {...buttonProps} {...props}>
      {busy && <span className="ds-spinner" aria-hidden="true" />}
      {children}
    </Element>
  );
}

export function BackNavigation({ as: Element = 'button', children, className = '', ...props }) {
  const buttonProps = Element === 'button' ? { type: 'button' } : {};
  return (
    <Element className={`ds-back-navigation ${className}`} {...buttonProps} {...props}>
      <svg width="15" height="18" viewBox="0 0 16 19" fill="none" stroke="currentColor"
        strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <path d="M8 2 1.5 9.5 8 17M2 9.5h13" />
      </svg>
      {children}
    </Element>
  );
}

export function FieldHelp({ id, label = 'Подсказка к полю', compact = false, children }) {
  const generatedId = useId();
  const tooltipId = id ?? generatedId;
  const triggerRef = useRef(null);
  const tooltipRef = useRef(null);
  const [open, setOpen] = useState(false);

  useLayoutEffect(() => {
    if (!open) return;

    function positionTooltip() {
      const trigger = triggerRef.current.getBoundingClientRect();
      const tooltip = tooltipRef.current;
      const width = tooltip.offsetWidth;
      const centeredLeft = trigger.left + (trigger.width - width) / 2;
      const left = Math.max(12, Math.min(centeredLeft, window.innerWidth - width - 12));
      tooltip.style.setProperty('--ds-tooltip-shift', `${left - centeredLeft}px`);
    }

    positionTooltip();
    window.addEventListener('resize', positionTooltip);
    return () => window.removeEventListener('resize', positionTooltip);
  }, [open, children]);

  return (
    <span className="ds-field-help" data-compact={compact || undefined} data-open={open || undefined}
      onPointerEnter={(event) => { if (event.pointerType === 'mouse') setOpen(true); }}
      onPointerLeave={(event) => {
        if (!event.currentTarget.contains(document.activeElement)) setOpen(false);
      }}>
      <button ref={triggerRef} type="button" className="ds-field-help-button" aria-label={label} aria-describedby={tooltipId}
        onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onBlur={() => setOpen(false)}
        onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false); }}>
        <Icon name="info-hint" source="product" size={14} />
      </button>
      <span ref={tooltipRef} className="ds-field-tooltip" id={tooltipId} role="tooltip" hidden={!open}>{children}</span>
    </span>
  );
}

export function Chevron({ className }) {
  return (
    <svg className={`ds-chevron ${className || ''}`} width={18} height={9} viewBox="0 0 18 9"
      fill="none" stroke="currentColor" strokeLinecap="round" aria-hidden="true" focusable="false">
      <path d="M0.5 2L8.68999 7.46L16.88 2" />
    </svg>
  );
}

export function Field({ id, label, hideLabel = false, variant = 'default', hint, help, error, prefix, options, disabled, readOnly, required, rows, onStepValue, calendar = false, passwordToggle = false, action, ...props }) {
  const [passwordVisible, setPasswordVisible] = useState(false);
  const generatedId = useId();
  const inputRef = useRef(null);
  const fieldId = id ?? generatedId;
  const locked = disabled || readOnly;
  const hasCalendar = calendar && !locked && typeof HTMLInputElement !== 'undefined'
    && typeof HTMLInputElement.prototype.showPicker === 'function';
  const hasStepper = !options && !rows && props.type === 'number' && Boolean(onStepValue);
  const hasPasswordToggle = passwordToggle && props.type === 'password';
  const note = hint ?? (readOnly && !disabled ? 'Только для чтения' : undefined);
  const inputProps = {
    id: fieldId,
    disabled,
    required,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': [hint || (!error && note) ? `${fieldId}-note` : null, error ? `${fieldId}-error` : null, help ? `${fieldId}-help` : null].filter(Boolean).join(' ') || undefined,
    ...props,
  };
  function stepNumber(direction) {
    const input = inputRef.current;
    const candidate = input.cloneNode();
    candidate.value = input.value;
    if (direction === 1) candidate.stepUp();
    else candidate.stepDown();
    if (candidate.value !== input.value) onStepValue(candidate.value);
  }

  const control = (
    <div className="ds-control" data-variant={variant} data-locked={locked || undefined} data-stepper={hasStepper || undefined} data-calendar={hasCalendar || undefined} data-password-toggle={hasPasswordToggle || undefined}>
      {prefix && <span aria-hidden="true" className="ds-prefix">{prefix}</span>}
      {options ? (
        <select {...inputProps}>
          {options.map(([value, name]) => <option value={value} key={value}>{name}</option>)}
        </select>
      ) : rows ? (
        <textarea placeholder=" " {...inputProps} rows={rows} readOnly={readOnly} />
      ) : <input placeholder={disabled ? '—' : ' '} {...inputProps} type={hasPasswordToggle && passwordVisible ? 'text' : props.type} ref={hasStepper || hasCalendar ? inputRef : undefined} readOnly={readOnly} />}
      {disabled && !hasPasswordToggle
        ? <Icon name="lock" className="ds-field-icon" size={18} />
        : options && <Chevron className="ds-field-icon ds-select-arrow" />}
      {hasPasswordToggle && (
        <button type="button" className="ds-password-toggle" disabled={locked}
          aria-controls={fieldId} aria-label={`${passwordVisible ? 'Скрыть' : 'Показать'} пароль${typeof label === 'string' ? `: ${label}` : ''}`}
          onClick={() => setPasswordVisible((visible) => !visible)}>
          <Icon name={passwordVisible ? 'eye-off' : 'eye'} size={18} />
        </button>
      )}
      {hasCalendar && (
        <button type="button" className="ds-calendar-trigger" aria-label={`Открыть календарь: ${label}`}
          onClick={() => inputRef.current.showPicker()}>
          <Icon name="calendar" source="product" size={16} />
        </button>
      )}
      {hasStepper && !locked && (
        <span className="ds-number-buttons">
          <button type="button" aria-label={`Увеличить значение: ${label}`} onClick={() => stepNumber(1)} />
          <button type="button" aria-label={`Уменьшить значение: ${label}`} onClick={() => stepNumber(-1)} />
        </span>
      )}
    </div>
  );

  return (
    <div className="ds-field" data-disabled={disabled || undefined}>
      <div className="ds-field-heading">
        <label htmlFor={fieldId} className={hideLabel ? 'ds-field-label--hidden' : undefined}>{label}{required && <span className="ds-field-required" aria-hidden="true"> *</span>}</label>
        {help && <FieldHelp id={`${fieldId}-help`}>{help}</FieldHelp>}
      </div>
      {action ? <div className="ds-field-action-row">{control}{action}</div> : control}
      {note && (!error || hint) && <span id={`${fieldId}-note`} className="ds-field-note">{note}</span>}
      {error && <span id={`${fieldId}-error`} className="ds-field-error"><Icon name="warning" size={16} />{error}</span>}
    </div>
  );
}

export function TagSearch({ children, ref, ...inputProps }) {
  return (
    <div className="ds-tag-search" data-invalid={inputProps['aria-invalid'] || undefined}>
      <img src={searchIcon} width={16} height={16} alt="" />
      {children}
      <input {...inputProps} ref={ref} type="search" autoComplete="off" />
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
      <button type="button" className="ds-tag" aria-pressed={selected} onClick={onClick}>
        {selected && <Icon name="check" size={16} />}{children}
      </button>
    );
  }
  return <span className="ds-tag">{children}</span>;
}

const statusIcons = { neutral: 'draft', draft: 'draft', success: 'check', warning: 'clock', error: 'warning', info: 'info' };

export function Status({ tone = 'neutral', icon = statusIcons[tone], children }) {
  return (
    <span className={`ds-status ds-status--${tone}`}>
      {icon && <Icon name={icon} size={16} strokeWidth={1.5} />}{children}
    </span>
  );
}

export function CheckboxMark() {
  return <span className="ds-checkbox-mark" aria-hidden="true"><Icon name="check" size={14} /></span>;
}

export function Choice({ children, type = 'checkbox', switchStyle = false, ...props }) {
  const checkbox = type === 'checkbox' && !switchStyle;
  return (
    <label className={`ds-choice${switchStyle ? ' ds-choice--switch' : checkbox ? ' ds-choice--checkbox' : ''}`}>
      <input type={type} role={switchStyle ? 'switch' : undefined} {...props} />
      {checkbox && <CheckboxMark />}
      {switchStyle && (
        <span className="ds-switch-track" aria-hidden="true">
          <span className="ds-switch-thumb" />
        </span>
      )}
      {children}
    </label>
  );
}

export function RadioFields({ id, label, name, options, value, onChange, required, error, disabled = false }) {
  const generatedId = useId();
  const groupId = id ?? generatedId;
  const errorId = error ? `${groupId}-error` : undefined;
  return (
    <fieldset className="ds-radio-fields" disabled={disabled} aria-invalid={error ? true : undefined} aria-describedby={errorId}>
      <legend>{label}{required && <span className="ds-field-required" aria-hidden="true"> *</span>}</legend>
      <div className="ds-radio-fields-options">
        {options.map(([option, text], index) => (
          <Choice key={option} id={index === 0 ? groupId : undefined} type="radio" name={name} value={option} checked={value === option} required={required} disabled={disabled}
            onChange={() => onChange?.(option)}>{text}</Choice>
        ))}
      </div>
      {error && <p id={errorId} className="ds-field-error"><Icon name="warning" size={16} />{error}</p>}
    </fieldset>
  );
}

export function Stepper({ steps, current, onChange, maxReachable = steps.length - 1, disabled = false }) {
  return (
    <nav className="ds-stepper" aria-label="Шаги формы">
      <div>
        {steps.map((label, index) => (
          <button type="button" key={label} data-complete={index <= current} aria-current={index === current ? 'step' : undefined}
            aria-label={`Шаг ${index + 1}. ${label}`} disabled={disabled || index > maxReachable}
            onClick={() => { if (index !== current) onChange(index); }}>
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

export function Card({ as = 'article', variant = 'standard', className = '', children, ...props }) {
  const Element = as;
  return <Element className={`ds-card ds-card--${variant} ${className}`} {...props}>{children}</Element>;
}

export function Container({ variant = 'flat', children }) {
  return <div className={`ds-container ds-container--${variant}`}>{children}</div>;
}

export function MessageDialog({
  open, title, description, onDismiss, returnFocusRef, dismissLabel = 'Закрыть',
  dismissDisabled = false, content, children, theme,
}) {
  const ref = useRef(null);
  const id = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog ref={ref} className="ds-message-dialog" data-ds-theme={theme ? '' : undefined} data-role={theme}
      aria-labelledby={`${id}-title`} aria-describedby={description ? `${id}-description` : undefined}
      onClose={() => returnFocusRef?.current?.focus()}
      onCancel={(event) => {
        event.preventDefault();
        if (!dismissDisabled) onDismiss();
      }}>
      <h2 id={`${id}-title`}>{title}</h2>
      {description && <p id={`${id}-description`}>{description}</p>}
      {content}
      <div className="ds-message-dialog__actions">
        <Button variant={children ? 'secondary' : 'primary'} disabled={dismissDisabled} onClick={onDismiss}>{dismissLabel}</Button>
        {children}
      </div>
    </dialog>
  );
}

export function ConfirmDialog({
  onConfirm, confirmLabel = 'Подтвердить', dismissLabel = 'Отмена', danger = false,
  busy = false, confirmDisabled = false, ...props
}) {
  return (
    <MessageDialog {...props} dismissLabel={dismissLabel} dismissDisabled={busy}>
      <Button variant={danger ? 'danger' : 'primary'} busy={busy} disabled={confirmDisabled} onClick={onConfirm}>
        {confirmLabel}
      </Button>
    </MessageDialog>
  );
}

export function AlertDialog({ dismissLabel = 'Понятно', ...props }) {
  return <MessageDialog {...props} dismissLabel={dismissLabel} />;
}

export function PromptDialog({
  label, value, onChange, onConfirm, confirmLabel = 'Сохранить', readOnly = false,
  error, busy = false, ...props
}) {
  return (
    <ConfirmDialog {...props} busy={busy} confirmLabel={confirmLabel}
      onConfirm={() => onConfirm(value)}
      content={(
        <div className="ds-message-dialog__field">
          <Field label={label} value={value} readOnly={readOnly} disabled={busy}
            onChange={event => onChange?.(event.target.value)}
            onFocus={event => { if (readOnly) event.currentTarget.select(); }}
            onKeyDown={event => {
              if (event.key === 'Enter' && !busy) {
                event.preventDefault();
                onConfirm(value);
              }
            }} error={error} />
        </div>
      )} />
  );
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
