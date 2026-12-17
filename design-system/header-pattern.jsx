import { useId, useRef, useState } from 'react';
import { Button, Choice, Panel } from './components.jsx';
import { Icon } from './icons/index.jsx';
import logo from '../src/assets/logos/NewResumeLogo.svg';
import './header-pattern.css';

const accounts = {
  student: {
    role: 'Студент', name: 'Михаил Степанов', avatar: 'profileStockIco',
    pages: ['Моё резюме', 'Предложения', 'Проекты'],
    menu: ['Настройки аккаунта', 'Другие студенты', 'Нашли ошибку?', 'Выйти'],
  },
  employer: {
    role: 'Работодатель', name: 'Анна Павлова', avatar: 'partner-avatar',
    pages: ['Центр работодателя', 'Студенты', 'Проекты', 'Мои заявки'],
    menu: ['Мой профиль', 'Настройки аккаунта', 'Нашли ошибку?', 'Выйти'],
  },
};

function AccountMenu({ account, onSelect }) {
  const details = useRef(null);

  function closeMenu() {
    details.current.open = false;
    details.current.querySelector('summary').focus();
  }

  return (
    <details ref={details} className="ds-account"
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
      }}
      onKeyDown={event => {
        if (event.key === 'Escape' && event.currentTarget.open) {
          closeMenu();
          event.stopPropagation();
        }
      }}>
      <summary aria-label={`Меню профиля · ${account.name}`}>
        <span className="ds-account-label">
          <span className="ds-account-name">{account.name}</span>
          <small>{account.role}</small>
        </span>
        {account.avatarSrc ? <img src={account.avatarSrc} alt="" width="42" height="42" />
          : <Icon name={account.avatar} source="product" size={42} />}
      </summary>
      <ul>
        {account.menu.map(({ id, label }) => (
          <li key={id} data-action={id}><button type="button" onClick={() => { closeMenu(); onSelect(id); }}>{label}</button></li>
        ))}
      </ul>
    </details>
  );
}

export function ProductHeader({
  account, pages, contrast, messagesActive, onHome, onNavigate, onMessages,
  onAccountAction, onRegister, onLogin,
}) {
  const navId = useId();
  const burger = useRef(null);
  const [expanded, setExpanded] = useState(false);
  function closeNavigation() {
    setExpanded(false);
    if (burger.current?.offsetWidth) burger.current.focus();
  }
  return (
    <header className="ds-product-header" onKeyDown={event => {
      if (event.key === 'Escape' && expanded) closeNavigation();
    }} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setExpanded(false);
    }}>
      <button className="ds-product-logo" type="button" aria-label="Сингулярити Резюме · Главная" onClick={onHome}>
        <img src={logo} width="95" height="31" alt="" />
        <span>сингулярити<br />резюме</span>
      </button>
      {account ? (
        <>
          <button ref={burger} type="button" className="ds-nav-burger" aria-controls={navId}
            aria-expanded={expanded} aria-label={expanded ? 'Закрыть навигацию' : 'Открыть навигацию'}
            onClick={() => setExpanded(!expanded)}><span /><span /><span /></button>
          <nav id={navId} data-open={expanded || undefined} className="ds-product-nav" aria-label={`Навигация · ${account.role}`} data-contrast={contrast || undefined}>
            {pages.map(item => (
              <button key={item.id} type="button" disabled={item.disabled} aria-current={item.active ? 'page' : undefined} onClick={(event) => { onNavigate(event, item); closeNavigation(); }}>{item.label}</button>
            ))}
          </nav>
          <div className="ds-product-tools">
            {onMessages && <button type="button" className="ds-product-messages" aria-label="Чаты"
              aria-pressed={messagesActive} onClick={onMessages}>
              <Icon name="chatsIco" source="product" size={20} />
            </button>}
            <AccountMenu account={account} onSelect={onAccountAction} />
          </div>
        </>
      ) : (
        <div className="ds-product-auth">
          <Button onClick={onRegister}>Регистрация</Button>
          <Button variant="ghost" onClick={onLogin}>Войти</Button>
        </div>
      )}
    </header>
  );
}

export function HeaderExample({ role, contrast = false, initialPage = '', showLabel = true }) {
  const account = accounts[role];
  const titleId = useId();
  const [page, setPage] = useState(initialPage);
  const otherPage = page && account && !account.pages.includes(page) && page !== 'Сообщения';

  return (
    <section className="ds-header-example" aria-labelledby={showLabel ? titleId : undefined} data-role={account ? role : undefined}>
      {showLabel && <h4 id={titleId}>{account?.role ?? 'Гость'}</h4>}
      <ProductHeader
        account={account && { ...account, menu: account.menu.map(label => ({ id: label === 'Выйти' ? 'logout' : label, label })) }}
        pages={account?.pages.map(label => ({ id: label, label, active: page === label }))}
        contrast={contrast} messagesActive={page === 'Сообщения'}
        onHome={() => setPage('')} onNavigate={(_, item) => setPage(item.id)}
        onMessages={() => setPage(page === 'Сообщения' ? '' : 'Сообщения')}
        onAccountAction={id => setPage(id === 'logout' ? 'Выйти' : id)}
        onRegister={() => setPage('Регистрация')} onLogin={() => setPage('Войти')}
      />
      {otherPage ? (
        <nav className="ds-product-crumbs" aria-label="Хлебные крошки">
          <button type="button" onClick={() => setPage('')}>Главная</button>
          <span aria-hidden="true">/</span><span aria-current="page">{page}</span>
        </nav>
      ) : <output className="ds-product-output">{page === initialPage ? '' : page}</output>}
    </section>
  );
}

export function HeaderPatterns() {
  const [contrast, setContrast] = useState(false);
  return (
    <Panel title="Хэдер" id="header-pattern">
      <Choice switchStyle checked={contrast} onChange={event => setContrast(event.target.checked)}>Контрастная навигация</Choice>
      <HeaderExample role="guest" />
      <HeaderExample role="employer" contrast={contrast} />
      <HeaderExample role="student" contrast={contrast} />
    </Panel>
  );
}
