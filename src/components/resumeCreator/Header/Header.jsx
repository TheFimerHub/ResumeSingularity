import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ProductHeader } from '../../../../design-system/header-pattern.jsx';
import { getImageUrl } from '../../../config/api.js';
import { getRecruiterMe, getStudentMe } from '../../../services/getApi.js';
import { logoutServer } from '../../../services/authApi.js';
import { useSession } from '../../auth/sessionContext.js';
import { hasStudentProfilePhoto } from '../../../utils/hasStudentProfilePhoto.js';

const NAV_DEFS = [
    { id: 'resume', label: 'Моё резюме', path: '/profile' },
    { id: 'requests', label: 'Предложения', path: '/recruitment-requests', authOnly: true },
    { id: 'students', label: 'Студенты', path: '/students', recruiterOnly: true },
    { id: 'projects', label: 'Проекты', path: '/projects' },
];

const navIdFromLocation = (pathname, hash) => {
    // ЛК студента (/profile) и просмотр резюме (/profile/:id) — активен «Резюме»
    if (pathname === '/profile' || /^\/profile\/[^/]+/.test(pathname)) return 'resume';

    if (pathname === '/resume/create') return 'resume';

    if (pathname === '/students') return 'students';
    if (pathname === '/projects' || pathname.startsWith('/projects/')) return 'projects';
    if (pathname === '/recruitment-requests' || pathname.startsWith('/recruitment-requests/')) return 'requests';
    if (pathname === '/' && hash === '#projects') return 'projects';

    return null;
};

const Header = ({
    demoEmployer = false,
    navItems,
    activeNavId: activeNavIdProp,
    onNavChange,
    onAvatarClick,
    onLogoutRequest,
    avatarSrc,
}) => {
    const navigate = useNavigate();
    const location = useLocation();

    const { status, me, role } = useSession();
    const isAuthed = status === 'authenticated';
    const userId = me?.id;
    const isRecruiter = role === 'RECRUITER';
    const isDemo = import.meta.env.DEV && demoEmployer && !isAuthed;
    const showEmployerHeader = isRecruiter || isDemo;
    const viewingStudent = isRecruiter && location.pathname.startsWith('/profile/');
    const routeActiveId = viewingStudent ? 'students' : navIdFromLocation(location.pathname, location.hash);

    const [loadedAvatarSrc, setLoadedAvatarSrc] = useState(null);

    const [profileUser, setProfileUser] = useState({
        firstName: '',
        lastName: '',
    });

    // Активный пункт только из роута (или явного пропа). Без локального «залипания».
    const currentActive = activeNavIdProp !== undefined ? activeNavIdProp : routeActiveId;
    const displayAvatarSrc = avatarSrc || loadedAvatarSrc;

    useEffect(() => {

        if (!isAuthed) {
            setLoadedAvatarSrc(null);
            setProfileUser({ firstName: '', lastName: '' });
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
                    setProfileUser({ firstName: '', lastName: '' });
                }
            } catch {
                if (!cancelled) {
                    setLoadedAvatarSrc(null);
                    setProfileUser({ firstName: '', lastName: '' });
                }
            }
        };

        loadAvatar();
        window.addEventListener('resume:profile-updated', loadAvatar);

        return () => {
            cancelled = true;
            window.removeEventListener('resume:profile-updated', loadAvatar);
        };
    }, [avatarSrc, location.pathname, isAuthed, role, userId]);

    const items = useMemo(() => {
        const partnerOrder = ['requests', 'students', 'projects'];
        const source = navItems || (showEmployerHeader
            ? partnerOrder.map((id) => NAV_DEFS.find((item) => item.id === id))
            : NAV_DEFS);

        return source
            .filter((item) => {
                if (item.authOnly && !isAuthed && !isDemo) return false;
                // «Студенты» — раздел партнёра, остальным ролям не показываем
                if (item.recruiterOnly && !showEmployerHeader) return false;
                // Партнёру профиль доступен из меню аватара, а не из основной навигации
                if (item.id === 'resume' && showEmployerHeader) return false;
                return true;
            })
            .map((item) => {
                let label = item.label;
                if (showEmployerHeader && item.id === 'requests') label = 'Мои заявки';

                return {
                    ...item,
                    label,
                    active: item.id === currentActive,
                    disabled: Boolean(item.disabled),
                };
            });
    }, [navItems, currentActive, isAuthed, isDemo, showEmployerHeader]);

    const goAuthed = (path) => {
        if (isAuthed) {
            navigate(path);
            return;
        }

        navigate('/login', { state: { from: path } });
    };

    const defaultNavigate = (item) => {
        if (item.id === 'students') {
            goAuthed('/students');
            return;
        }

        if (item.id === 'projects') {
            if (demoEmployer) navigate('/projects?demo=1');
            else goAuthed('/projects');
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

    const handleAvatarMenu = async (actionId) => {
        if (actionId === 'login') {
            goAuthed('/profile');
            return;
        }

        if (actionId === 'profile') {
            goAuthed('/profile');
            return;
        }

        if (actionId === 'students') {
            goAuthed('/students');
            return;
        }

        if (actionId === 'account') {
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
            if (onLogoutRequest) {
                onLogoutRequest();
                return;
            }
            try {
                await logoutServer();
            } finally {
                navigate('/', { replace: true });
            }
        }
    };

    const name = [profileUser.firstName, profileUser.lastName].filter(Boolean).join(' ');
    const account = isAuthed || isDemo ? {
        name: isDemo ? 'Демо' : name || 'Профиль',
        role: showEmployerHeader ? 'Работодатель' : 'Студент',
        avatarSrc: displayAvatarSrc,
        avatar: showEmployerHeader ? 'partner-avatar' : 'profileStockIco',
        menu: isDemo ? [{ id: 'login', label: 'Войти' }] : [
            ...(showEmployerHeader ? [{ id: 'profile', label: 'Мой профиль' }] : []),
            { id: 'account', label: 'Настройки аккаунта' },
            ...(!showEmployerHeader ? [{ id: 'students', label: 'Другие студенты' }] : []),
            { id: 'bug', label: 'Нашли ошибку?' },
            { id: 'logout', label: 'Выйти' },
        ],
    } : undefined;

    return (
        <div className="ds-product-header-container" data-ds-theme data-role={showEmployerHeader ? 'employer' : 'student'}>
            <ProductHeader
                account={account}
                pages={items}
                onHome={() => navigate('/landing')}
                onNavigate={handleNavClick}
                onAccountAction={handleAvatarMenu}
                onRegister={() => navigate('/registration', { state: { from: location.pathname } })}
                onLogin={() => navigate('/login', { state: { from: location.pathname } })}
            />
        </div>
    );
};

export default Header;
