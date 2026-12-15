import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import './header.css';
import Logo from './Logo/Logo.jsx';
import NavButton from './NavButton/NavButton.jsx';
import IconButton from './IconButton/IconButton.jsx';
import Avatar from './Avatar/Avatar.jsx';
import partnerAvatar from '../../../assets/icons/partner-avatar.svg';
import chatsIco from '../../../assets/icons/chatsIco.svg';
import { getImageUrl } from '../../../config/api.js';
import { getRecruiterMe, getStudentMe } from '../../../services/getApi.js';
import {
    AUTH_CHANGE_EVENT,
    fetchAuthMe,
    fetchAuthMeRole,
    getStoredRole,
    isAuthenticated,
    logoutServer,
} from '../../../services/authApi.js';
import { hasStudentProfilePhoto } from '../../../utils/hasStudentProfilePhoto.js';

const NAV_DEFS = [
    { id: 'career', label: 'Центр карьеры', path: '/' },
    { id: 'students', label: 'Студенты', path: '/students', recruiterOnly: true },
    { id: 'projects', label: 'Проекты', path: '/projects' },
    { id: 'requests', label: 'Заявки', path: '/recruitment-requests', authOnly: true },
    { id: 'resume', label: 'Резюме', path: '/profile' },
    { id: 'vacancies', label: 'Вакансии', path: null, studentOnly: true },
];

const navIdFromLocation = (pathname, hash) => {
    // ЛК студента (/profile) и просмотр резюме (/profile/:id) — активен «Резюме»
    if (pathname === '/profile' || /^\/profile\/[^/]+/.test(pathname)) return 'resume';

    // Создание / редактирование — ни один пункт не активен
    if (pathname.startsWith('/resume/create') || pathname.startsWith('/plug')) return null;

    if (pathname === '/students') return 'students';
    if (pathname === '/projects' || pathname.startsWith('/projects/')) return 'projects';
    if (pathname === '/recruitment-requests' || pathname.startsWith('/recruitment-requests/')) return 'requests';
    if (pathname === '/' && hash === '#projects') return 'projects';
    if (pathname === '/') return 'career';

    return null;
};

const Header = ({
    navItems,
    activeNavId: activeNavIdProp,
    onNavChange,
    /** Вакансии доступны только когда резюме заполнено до конца */
    resumeComplete = false,
    onMessagesClick,
    onAvatarClick,
    avatarSrc,
}) => {
    const navigate = useNavigate();
    const location = useLocation();

    const isAuthed = isAuthenticated();
    // localStorage — только кэш; источник роли — серверный GET /auth/me.
    const [role, setRole] = useState(() => (isAuthenticated() ? getStoredRole() : null));
    const isRecruiter = role === 'RECRUITER';

    const routeActiveId = navIdFromLocation(location.pathname, location.hash);

    const roleRequest = useRef(0);

    useEffect(() => {
        let cancelled = false;

        const isCurrent = (token) => !cancelled && roleRequest.current === token && isAuthenticated();

        // Старый ответ не должен вернуть роль после логаута или входа другого пользователя.
        const refreshRole = async () => {
            const token = ++roleRequest.current;
            if (!isAuthenticated()) {
                if (!cancelled && roleRequest.current === token) setRole(null);
                return;
            }
            try {
                const serverRole = await fetchAuthMeRole();
                if (isCurrent(token)) setRole(serverRole || getStoredRole());
            } catch {
                // Сервер недоступен — используем кэш, но не делаем вид, что роль подтверждена.
                if (isCurrent(token)) setRole(getStoredRole());
            }
        };

        const loadRole = async () => {
            const token = ++roleRequest.current;
            if (!isAuthenticated()) {
                if (!cancelled && roleRequest.current === token) setRole(null);
                return;
            }
            try {
                // Источник роли — серверный GET /auth/me через fetchAuthMe; кэш обновляется
                // без повторного AUTH_CHANGE_EVENT, чтобы не зациклить слушатель.
                await fetchAuthMe({ notify: false });
                if (isCurrent(token)) setRole(getStoredRole());
            } catch {
                if (isCurrent(token)) setRole(getStoredRole());
            }
        };

        loadRole();
        window.addEventListener(AUTH_CHANGE_EVENT, refreshRole);
        window.addEventListener('storage', refreshRole);
        return () => {
            cancelled = true;
            window.removeEventListener(AUTH_CHANGE_EVENT, refreshRole);
            window.removeEventListener('storage', refreshRole);
        };
    }, []);

    const [loadedAvatarSrc, setLoadedAvatarSrc] = useState(null);
    const [avatarExpanded, setAvatarExpanded] = useState(false);

    const [profileUser, setProfileUser] = useState({
        firstName: '',
        lastName: '',
        roleLabel: '',
    });

    // Активный пункт только из роута (или явного пропа). Без локального «залипания».
    const currentActive = activeNavIdProp !== undefined ? activeNavIdProp : routeActiveId;
    const displayAvatarSrc = avatarSrc || loadedAvatarSrc;

    useEffect(() => {
        setAvatarExpanded(false);

        if (!isAuthenticated()) {
            setLoadedAvatarSrc(null);
            setProfileUser({ firstName: '', lastName: '', roleLabel: '' });
            return undefined;
        }

        let cancelled = false;

        const loadAvatar = async () => {
            const tryStudent = async () => {
                const me = await getStudentMe();

                if (cancelled) return true;

                setProfileUser({
                    firstName: me.firstName || '',
                    lastName: me.lastName || '',
                    roleLabel: 'Студент',
                });

                if (!avatarSrc && hasStudentProfilePhoto(me)) {
                    setLoadedAvatarSrc(
                        getImageUrl(me.imagePath || me.image || me.photo || me.avatar)
                    );
                } else if (!avatarSrc) {
                    setLoadedAvatarSrc(null);
                }

                return true;
            };

            const tryRecruiter = async () => {
                const me = await getRecruiterMe();

                if (cancelled) return true;

                setProfileUser({
                    firstName: me.firstName || '',
                    lastName: me.lastName || '',
                    roleLabel: 'Партнер',
                });

                if (!avatarSrc) {
                    const path = me?.imagePath || me?.image || me?.photo || me?.avatar;
                    setLoadedAvatarSrc(path ? getImageUrl(path) : null);
                }

                return true;
            };

            try {
                // Сначала свой /me по роли — меньше «чужих» 401, которые раньше выбивали сессию
                if (role === 'RECRUITER') {
                    try {
                        await tryRecruiter();
                        return;
                    } catch {
                        /* fallback ниже */
                    }

                    try {
                        await tryStudent();
                        return;
                    } catch {
                        /* empty */
                    }
                } else {
                    try {
                        await tryStudent();
                        return;
                    } catch {
                        /* fallback ниже */
                    }

                    try {
                        await tryRecruiter();
                        return;
                    } catch {
                        /* empty */
                    }
                }

                if (!cancelled) {
                    setLoadedAvatarSrc(null);
                    setProfileUser({ firstName: '', lastName: '', roleLabel: '' });
                }
            } catch {
                if (!cancelled) {
                    setLoadedAvatarSrc(null);
                    setProfileUser({ firstName: '', lastName: '', roleLabel: '' });
                }
            }
        };

        loadAvatar();
        window.addEventListener('resume:profile-updated', loadAvatar);

        return () => {
            cancelled = true;
            window.removeEventListener('resume:profile-updated', loadAvatar);
        };
    }, [avatarSrc, location.pathname, role]);

    const items = useMemo(() => {
        const partnerOrder = ['requests', 'students', 'projects'];
        const source = navItems || (isRecruiter
            ? partnerOrder.map((id) => NAV_DEFS.find((item) => item.id === id))
            : NAV_DEFS);

        return source
            .filter((item) => {
                if (item.authOnly && !isAuthed) return false;
                // «Студенты» — раздел партнёра, остальным ролям не показываем
                if (item.recruiterOnly && !isRecruiter) return false;
                // «Вакансии» — студенческий раздел: партнёру не показываем
                if (item.studentOnly && isRecruiter) return false;
                // Партнёру профиль доступен из меню аватара, а не из основной навигации
                if (item.id === 'resume' && isRecruiter) return false;
                return true;
            })
            .map((item) => {
                const isVacancies = item.id === 'vacancies';

                const disabled = isVacancies
                    ? !resumeComplete
                    : Boolean(item.disabled);

                let label = item.label;
                if (isRecruiter && item.id === 'requests') label = 'Мои заявки';

                return {
                    ...item,
                    label,
                    active: item.id === currentActive,
                    disabled,
                };
            });
    }, [navItems, currentActive, resumeComplete, isAuthed, isRecruiter]);

    const goAuthed = (path) => {
        if (isAuthenticated()) {
            navigate(path);
            return;
        }

        navigate('/login', { state: { from: path } });
    };

    const defaultNavigate = (item) => {
        if (item.id === 'career') {
            navigate('/');
            return;
        }

        if (item.id === 'students') {
            goAuthed('/students');
            return;
        }

        if (item.id === 'projects') {
            goAuthed('/projects');
            return;
        }

        if (item.id === 'requests') {
            goAuthed('/recruitment-requests');
            return;
        }

        if (item.id === 'resume') {
            goAuthed('/profile');
        }
    };

    const handleNavClick = (event, item) => {
        if (item.disabled) {
            event.preventDefault();
            return;
        }

        onNavChange?.(item.id);

        if (item.onClick) {
            item.onClick(event);
            return;
        }

        defaultNavigate(item);
    };

    const handleMessages = () => {
        if (onMessagesClick) {
            onMessagesClick();
            return;
        }

        goAuthed('/chats');
    };

    const handleAvatar = (action) => {
        if (action?.type === 'collapse') {
            setAvatarExpanded(false);
            return;
        }

        if (action?.type === 'expand') {
            setAvatarExpanded(true);
        }
    };

    const handleAvatarMenu = async (actionId) => {
        setAvatarExpanded(false);

        if (actionId === 'account') {
            // У партнёра «Профиль» убран из основной навигации — ведём в тот же
            // существующий раздел профиля через меню аватара.
            if (isRecruiter) {
                goAuthed('/profile');
                return;
            }

            if (onAvatarClick) {
                onAvatarClick();
                return;
            }

            goAuthed('/account');
            return;
        }

        if (actionId === 'bug') {
            window.location.href = 'mailto:support@resumesingularity.ru?subject=Нашли%20ошибку';
            return;
        }

        if (actionId === 'logout') {
            try {
                await logoutServer();
            } finally {
                navigate('/', { replace: true });
            }
        }
    };

    return (
        <header className={`studentCreatorHeader${isRecruiter ? ' studentCreatorHeader--partner' : ''}`}>
            <div className="studentCreatorHeader__inner">
                <Logo />

                <nav className="studentCreatorHeader__nav">
                    {items.map((item) => (
                        <NavButton
                            key={item.id}
                            active={item.active}
                            disabled={item.disabled}
                            variant={item.id === 'career' ? 'career' : ''}
                            onClick={(event) => handleNavClick(event, item)}
                        >
                            {item.label}
                        </NavButton>
                    ))}
                </nav>

                <div className="studentCreatorHeader__actions">
                    {isAuthenticated() ? (
                        <>
                            <IconButton ariaLabel="Чаты" onClick={handleMessages}>
                                <img
                                    src={chatsIco}
                                    alt=""
                                    className="studentCreatorHeader__chatsIco"
                                    width={20}
                                    height={18}
                                />
                            </IconButton>

                            <Avatar
                                src={displayAvatarSrc || (role === 'RECRUITER' ? partnerAvatar : undefined)}
                                onClick={handleAvatar}
                                onMenuAction={handleAvatarMenu}
                                alt="Профиль"
                                expanded={avatarExpanded}
                                firstName={profileUser.firstName}
                                lastName={profileUser.lastName}
                                roleLabel={profileUser.roleLabel}
                            />
                        </>
                    ) : (
                        <div className="studentCreatorHeader__authBtns">
                            <button
                                type="button"
                                className="studentCreatorHeader__loginBtn studentCreatorHeader__loginBtn--register"
                                onClick={() => navigate('/registration', { state: { from: location.pathname } })}
                            >
                                Регистрация
                            </button>

                            <button
                                type="button"
                                className="studentCreatorHeader__loginBtn studentCreatorHeader__loginBtn--login"
                                onClick={() => navigate('/login', { state: { from: location.pathname } })}
                            >
                                Войти
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </header>
    );
};

export default Header;
