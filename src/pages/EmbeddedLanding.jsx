import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import AppHeader from '../components/header/Header.jsx';
import { useSession } from '../components/auth/sessionContext.js';
import './embeddedLanding.css';

/**
 * Новый маркетинговый лендинг из `public/landing`.
 *
 * Лендинг собран отдельным React-бандлом и рендерится в собственный root внутри
 * этой страницы, поэтому он не затрагивает React Router, авторизацию и остальные
 * экраны приложения. CSS подключается только на время жизни страницы, чтобы
 * классы лендинга (`.button`, `.site-header` и т.п.) не влияли на внутренние экраны.
 *
 * После входа студент и работодатель сохраняют навигацию своего кабинета.
 */
const LANDING_TITLE = 'Сингулярити Резюме — студент в вашу команду';
const LANDING_STYLE = 'landing/assets/index-DhqXWrnF.css';
const LANDING_SCRIPT = 'landing/assets/index-embed-4bcf872580.js';

const AUTH_DESTINATIONS = {
  'Войти': '/login',
  'Регистрация': '/registration',
  'Зарегистрироваться': '/registration',
  'Смотреть работу': '/registration',
  'Смотреть проект': '/registration',
  'Все студенты': '/registration',
  'Все проекты': '/registration',
  'Открыть резюме': '/registration',
  'Создать предложение': '/registration',
  'Отправить предложение': '/registration',
  'Выбрать дату собеседования': '/registration',
  'Стать партнером': '/registration',
};

const assetUrl = (path) => `${import.meta.env.BASE_URL}${path}`;

const EmbeddedLanding = () => {
  const hostRef = useRef(null);
  const navigate = useNavigate();
  const { status, role } = useSession();
  const showAppHeader = status === 'authenticated' && (role === 'STUDENT' || role === 'RECRUITER');

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    // Бандл лендинга монтируется в host из очереди. Флаг не даёт ему случайно
    // смонтироваться в #root приложения, если страница уже размонтирована.
    window.__resumeLandingEmbedded = true;
    if (!Array.isArray(window.__resumeLandingHosts)) {
      window.__resumeLandingHosts = [];
    }

    const mountNode = document.createElement('div');
    mountNode.className = 'embedded-landing__mount';
    host.appendChild(mountNode);
    window.__resumeLandingHosts.push(mountNode);

    const styleLink = document.createElement('link');
    styleLink.id = 'embedded-landing-styles';
    styleLink.rel = 'stylesheet';
    styleLink.href = assetUrl(LANDING_STYLE);
    document.head.appendChild(styleLink);

    const previousTitle = document.title;
    document.title = LANDING_TITLE;

    let disposed = false;
    let importStarted = false;

    const handleClick = (event) => {
      const target = event.target instanceof Element ? event.target.closest('button, a') : null;
      if (!target || !host.contains(target)) return;

      const label = (target.textContent || '').replace(/\s+/g, ' ').trim();
      const destination = AUTH_DESTINATIONS[label];
      if (!destination) return;
      if (target instanceof HTMLAnchorElement && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) {
        event.stopPropagation();
        return;
      }

      // Не даём бандлу открыть демонстрационный диалог «регистрация недоступна».
      event.preventDefault();
      event.stopPropagation();
      navigate(destination);
    };

    host.addEventListener('click', handleClick, true);

    const startImport = () => {
      if (disposed || importStarted) return;
      importStarted = true;
      import(/* @vite-ignore */ `${assetUrl(LANDING_SCRIPT)}?embed=${Date.now()}`).catch((error) => {
        console.error('Не удалось загрузить лендинг', error);
      });
    };

    if (styleLink.sheet) {
      startImport();
    } else {
      styleLink.addEventListener('load', startImport, { once: true });
      styleLink.addEventListener('error', startImport, { once: true });
      // Страховка на случай, если браузер не сообщит о загрузке стилей.
      const styleTimeout = window.setTimeout(startImport, 1500);
      styleLink.addEventListener('load', () => window.clearTimeout(styleTimeout), { once: true });
    }

    return () => {
      disposed = true;
      host.removeEventListener('click', handleClick, true);
      document.title = previousTitle;

      const queue = window.__resumeLandingHosts;
      const queuedIndex = Array.isArray(queue) ? queue.indexOf(mountNode) : -1;
      if (queuedIndex >= 0) queue.splice(queuedIndex, 1);

      const root = mountNode.__resumeLandingRoot;
      if (root) {
        delete mountNode.__resumeLandingRoot;
        // unmount нельзя вызывать синхронно из cleanup другого React-root.
        window.setTimeout(() => {
          try {
            root.unmount();
          } catch (error) {
            console.error('Не удалось размонтировать лендинг', error);
          }
        }, 0);
      }

      styleLink.remove();
      mountNode.remove();
    };
  }, [navigate]);

  return (
    <div className={`embedded-landing${showAppHeader ? ' embedded-landing--with-app-header' : ''}`}>
      {showAppHeader && <AppHeader />}
      <div className="embedded-landing__host" ref={hostRef} />
    </div>
  );
};

export default EmbeddedLanding;
