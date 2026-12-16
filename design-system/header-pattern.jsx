import { useId, useRef, useState } from 'react';
import { Button, Choice, Panel } from './components.jsx';
import { Icon } from './icons/index.jsx';
import logo from '../src/assets/logos/NewResumeLogo.svg';
import './header-pattern.css';

const accounts = {
  student: {
    role: 'Студент', name: 'Михаил Степанов', avatar: 'profileStockIco',
    pages: ['Центр карьеры', 'Предложения', 'Проекты', 'Моё резюме'],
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
        <span className="ds-account-label">{account.name}<small>{account.role}</small></span>
        <Icon name={account.avatar} source="product" size={40} />
      </summary>
      <ul>
        {account.menu.map(item => (
          <li key={item}><button type="button" onClick={() => { onSelect(item); closeMenu(); }}>{item}</button></li>
        ))}
      </ul>
    </details>
  );
}

export function HeaderExample({ role, contrast = false, initialPage = '', showLabel = true }) {
  const account = accounts[role];
  const titleId = useId();
  const navId = useId();
  const burger = useRef(null);
  const [expanded, setExpanded] = useState(false);
  function closeNavigation() {
    setExpanded(false);
    if (burger.current?.offsetWidth) burger.current.focus();
  }
  const [page, setPage] = useState(initialPage);
  const otherPage = page && account && !account.pages.includes(page) && page !== 'Сообщения';

  return (
    <section className="ds-header-example" aria-labelledby={showLabel ? titleId : undefined} data-role={account ? role : undefined}>
      {showLabel && <h4 id={titleId}>{account?.role ?? 'Гость'}</h4>}
      <header className="ds-product-header" onKeyDown={event => {
        if (event.key === 'Escape' && expanded) closeNavigation();
      }} onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setExpanded(false);
      }}>
        <button className="ds-product-logo" type="button" aria-label="Сингулярити Резюме · Главная" onClick={() => setPage('')}>
          <img src={logo} width="95" height="31" alt="" />
          <span>сингулярити<br />резюме</span>
        </button>
        {account ? (
          <>
            <button ref={burger} type="button" className="ds-nav-burger" aria-controls={navId}
              aria-expanded={expanded} aria-label={expanded ? 'Закрыть навигацию' : 'Открыть навигацию'}
              onClick={() => setExpanded(!expanded)}><span /><span /><span /></button>
            <nav id={navId} data-open={expanded || undefined} className="ds-product-nav" aria-label={`Навигация · ${account.role}`} data-contrast={contrast || undefined}>
              {account.pages.map(item => (
                <button key={item} type="button" aria-current={page === item ? 'page' : undefined} onClick={() => { setPage(item); closeNavigation(); }}>{item}</button>
              ))}
            </nav>
            <div className="ds-product-tools">
              <button type="button" className="ds-product-messages" aria-label="Сообщения"
                aria-pressed={page === 'Сообщения'} onClick={() => setPage(page === 'Сообщения' ? '' : 'Сообщения')}>
                <Icon name="chatsIco" source="product" size={20} />
              </button>
              <AccountMenu account={account} onSelect={setPage} />
            </div>
          </>
        ) : (
          <div className="ds-product-auth">
            <Button onClick={() => setPage('Регистрация')}>Регистрация</Button>
            <Button variant="ghost" onClick={() => setPage('Войти')}>Войти</Button>
          </div>
        )}
      </header>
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
