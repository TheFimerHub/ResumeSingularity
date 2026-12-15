import { useState, useEffect } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import LoginModal from '../components/auth/LoginModal.jsx';
import RegisterModal from '../components/auth/RegisterModal.jsx';
import RegisterForm from '../components/auth/RegisterForm.jsx';
import ForgotPasswordModal from '../components/auth/ForgotPasswordModal.jsx';
import {
    EMAIL_CONFIRMATION_PENDING_KEY,
    EMAIL_CONFIRMATION_EMAIL_KEY,
    REGISTRATION_PENDING_ROLE_KEY,
    REGISTRATION_USERNAME_KEY,
    fetchAuthMe,
    isAuthenticated,
} from '../services/authApi.js';
import { getRecruiterMe } from '../services/getApi.js';
import { resolveStudentOnboarding } from '../services/studentOnboardingApi.js';
import { errorTypeOf, logDebug109 } from '../utils/debug109.js';

const Auth = () => {
    const location = useLocation();
    const navigate = useNavigate();

    const getViewFromUrl = () => {
        if (location.pathname === '/forgot-password') {
            return 'forgot-password';
        }
        if (location.pathname === '/registration') {
            const role = new URLSearchParams(location.search).get('role');
            if (role === 'student') return 'register-student';
            if (role === 'recruiter') return 'register-recruiter';
            return 'register';
        }
        return 'login';
    };

    const [view, setView] = useState(getViewFromUrl);
    const [authRedirect, setAuthRedirect] = useState(null);

    useEffect(() => {
        setView(getViewFromUrl());
    }, [location.pathname, location.search]);

    const emailConfirmationPending = sessionStorage.getItem(EMAIL_CONFIRMATION_PENDING_KEY) === '1';
    const stayForEmailConfirmation = location.pathname === '/registration' && emailConfirmationPending;

    const resolvePostAuthPath = async (fallback = '/students') => {
        try {
            const me = await fetchAuthMe({ stage: 'auth.postLogin.me' });
            const role = String(me?.role || '').toUpperCase();
            logDebug109(() => ({
                scenario: 'authMe.load',
                stage: 'auth.postLogin.me',
                ok: true,
                flags: {
                    role,
                    emailVerified: me?.emailVerified === true,
                    emailVerifiedProvided: me?.emailVerified != null,
                    emailProvided: Boolean(String(me?.email || '').trim()),
                },
            }));

            if (role === 'STUDENT') {
                const { path } = await resolveStudentOnboarding();
                logDebug109(() => ({
                    scenario: 'auth.login',
                    stage: 'auth.postLogin.redirect',
                    ok: true,
                    flags: { destinationKind: path ? 'studentOnboarding' : 'studentResume' },
                }));
                return path || '/resume/create';
            }

            if (role === 'RECRUITER') {
                if (me?.emailVerified === false) {
                    sessionStorage.setItem(EMAIL_CONFIRMATION_PENDING_KEY, '1');
                    sessionStorage.setItem(REGISTRATION_PENDING_ROLE_KEY, 'recruiter');
                    if (me.username) {
                        sessionStorage.setItem(REGISTRATION_USERNAME_KEY, me.username);
                    }
                    let email = String(me.email || '').trim();
                    if (!email) {
                        let fallbackOk = false;
                        let fallbackErrorType = null;
                        try {
                            const card = await getRecruiterMe();
                            fallbackOk = true;
                            email = String(card?.email || '').trim();
                            logDebug109(() => ({
                                scenario: 'recruiterMe.load',
                                stage: 'auth.postLogin.emailFallback',
                                ok: true,
                                ids: { cardId: card?.id },
                                flags: { emailProvided: Boolean(email) },
                            }));
                        } catch (err) {
                            fallbackErrorType = errorTypeOf(err);
                            email = '';
                        } finally {
                            if (!fallbackOk || fallbackErrorType) {
                                logDebug109(() => ({
                                    scenario: 'recruiterMe.load',
                                    stage: 'auth.postLogin.emailFallback',
                                    ok: false,
                                    errorType: fallbackErrorType,
                                }));
                            }
                        }
                    }
                    if (email) sessionStorage.setItem(EMAIL_CONFIRMATION_EMAIL_KEY, email);
                    logDebug109(() => ({
                        scenario: 'auth.login',
                        stage: 'auth.postLogin.redirect',
                        ok: true,
                        flags: { destinationKind: 'registration' },
                    }));
                    return '/registration?role=recruiter';
                }
                logDebug109(() => ({
                    scenario: 'auth.login',
                    stage: 'auth.postLogin.redirect',
                    ok: true,
                    flags: { destinationKind: 'recruitmentRequests' },
                }));
                return '/recruitment-requests';
            }
        } catch (err) {
            logDebug109(() => ({
                scenario: 'authMe.load',
                stage: 'auth.postLogin.me',
                ok: false,
                errorType: errorTypeOf(err),
            }));
        }

        logDebug109(() => ({
            scenario: 'auth.login',
            stage: 'auth.postLogin.redirect',
            ok: true,
            flags: { destinationKind: 'fallback' },
        }));
        return fallback;
    };

    useEffect(() => {
        if (!isAuthenticated() || stayForEmailConfirmation) {
            setAuthRedirect(null);
            return undefined;
        }
        let cancelled = false;
        (async () => {
            const from = location.state?.from;
            const fallback = from && from !== '/login' && from !== '/registration' && from !== '/onboarding' && from !== '/plug'
                ? from
                : '/students';
            const dest = await resolvePostAuthPath(fallback);
            if (!cancelled) setAuthRedirect(dest);
        })();
        return () => { cancelled = true; };
    }, [location.pathname, location.state, stayForEmailConfirmation]);

    if (isAuthenticated() && !stayForEmailConfirmation) {
        if (authRedirect) {
            return <Navigate to={authRedirect} replace />;
        }
        return null;
    }

    const handleLoginSuccess = async () => {
        const from = location.state?.from;
        const fallback = from && from !== '/login' && from !== '/registration' && from !== '/onboarding' && from !== '/plug'
            ? from
            : '/students';
        const dest = await resolvePostAuthPath(fallback);
        navigate(dest, { replace: true });
    };

    const handleClose = () => {
        navigate('/');
    };

    const goToLogin = () => {
        navigate('/login', { replace: true });
    };

    const goToRegister = () => {
        navigate('/registration', { replace: true });
    };

    const goToStudentRegister = () => {
        navigate('/registration?role=student', { replace: true });
    };

    const goToRecruiterRegister = () => {
        navigate('/registration?role=recruiter', { replace: true });
    };

    const goToForgotPassword = () => {
        navigate('/forgot-password', { replace: true });
    };

    const handleRegisterSuccess = (role, username, meta = {}) => {
        if (role === 'student' && meta.next === 'questionnaire') {
            navigate('/resume/create', { replace: true });
            return;
        }
        if (role === 'recruiter') {
            navigate('/profile', { replace: true });
            return;
        }
        const loginLine = username ? ` Логин для входа: ${username}.` : '';
        alert(`Аккаунт создан! Профиль появится у рекрутеров после модерации администратором.${loginLine}`);
        goToLogin();
    };

    if (view === 'forgot-password') {
        return (
            <ForgotPasswordModal
                onBack={goToLogin}
                onClose={handleClose}
            />
        );
    }

    if (view === 'login') {
        return (
            <LoginModal
                onClose={handleClose}
                onSuccess={handleLoginSuccess}
                onRegisterClick={goToRegister}
                onForgotClick={goToForgotPassword}
            />
        );
    }

    if (view === 'register') {
        return (
            <RegisterModal
                onBack={goToLogin}
                onSelectRole={(role) => {
                    if (role === 'student') goToStudentRegister();
                    else goToRecruiterRegister();
                }}
            />
        );
    }

    if (view === 'register-student') {
        return (
            <RegisterForm
                role="student"
                onBack={goToRegister}
                onSuccess={handleRegisterSuccess}
            />
        );
    }

    if (view === 'register-recruiter') {
        return (
            <RegisterForm
                role="recruiter"
                onBack={goToRegister}
                onSuccess={handleRegisterSuccess}
            />
        );
    }

    return null;
};

export default Auth;
