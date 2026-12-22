import { useState, useEffect } from 'react';
import { AlertDialog } from '../../design-system/components.jsx';
import { useLocation, useNavigate } from 'react-router-dom';
import LoginModal from '../components/auth/LoginModal.jsx';
import RegisterModal from '../components/auth/RegisterModal.jsx';
import RegisterForm from '../components/auth/RegisterForm.jsx';
import ForgotPasswordModal from '../components/auth/ForgotPasswordModal.jsx';
import {
    EMAIL_CONFIRMATION_PENDING_KEY,
    EMAIL_CONFIRMATION_EMAIL_KEY,
    REGISTRATION_PENDING_ROLE_KEY,
    REGISTRATION_USERNAME_KEY,
} from '../services/authApi.js';
import { getRecruiterMe } from '../services/getApi.js';
import { resolveStudentOnboarding, STUDENT_STAGE } from '../services/studentOnboardingApi.js';
import { useSession } from '../components/auth/sessionContext.js';
import SessionFeedback from '../components/auth/SessionFeedback.jsx';

const recruiterRegistration = '/registration?role=recruiter';

const viewFromUrl = (pathname, search) => {
    if (pathname === '/forgot-password') return 'forgot-password';
    if (pathname !== '/registration') return 'login';

    const role = new URLSearchParams(search).get('role');
    if (role === 'student' || role === 'recruiter') return `register-${role}`;
    return 'register';
};

const fallbackPath = (from, defaultPath) => {
    if (typeof from !== 'string' || !/^\/(?![/\\])/.test(from)) return defaultPath;
    const pathname = from.split(/[?#]/, 1)[0];
    return ['/login', '/registration', '/forgot-password', '/onboarding'].includes(pathname)
        ? defaultPath
        : from;
};

const Auth = () => {
    const location = useLocation();
    const navigate = useNavigate();

    const { status, me, role } = useSession();
    const view = viewFromUrl(location.pathname, location.search);
    const [preparedRecruiter, setPreparedRecruiter] = useState(null);
    const [registrationMessage, setRegistrationMessage] = useState(null);
    const confirmationPending = sessionStorage.getItem(EMAIL_CONFIRMATION_PENDING_KEY) === '1';
    const pendingRole = sessionStorage.getItem(REGISTRATION_PENDING_ROLE_KEY);
    const pendingUsername = sessionStorage.getItem(REGISTRATION_USERNAME_KEY);
    const isRecruiterConfirmation = role === 'RECRUITER' && me?.emailVerified === false;
    const matchesDraft = pendingRole === role?.toLowerCase()
        && (!pendingUsername || !me?.username || pendingUsername === me.username);
    const stayForConfirmation = view === 'register-student' && confirmationPending && matchesDraft;
    const stayForRecruiter = view === 'register-recruiter'
        && ((confirmationPending && matchesDraft) || preparedRecruiter === me);
    const from = location.state?.from;

    useEffect(() => {
        if (status !== 'authenticated' || stayForConfirmation || stayForRecruiter || registrationMessage) return;
        let cancelled = false;

        const resolveDestination = async () => {
            if (isRecruiterConfirmation) {
                let email = String(me.email || '').trim();
                if (!email) {
                    const card = await getRecruiterMe().catch(() => null);
                    email = String(card?.email || '').trim();
                }
                if (cancelled) return;

                sessionStorage.setItem(EMAIL_CONFIRMATION_PENDING_KEY, '1');
                sessionStorage.setItem(EMAIL_CONFIRMATION_EMAIL_KEY, email);
                sessionStorage.setItem(REGISTRATION_PENDING_ROLE_KEY, 'recruiter');
                sessionStorage.setItem(REGISTRATION_USERNAME_KEY, me.username || '');

                if (view === 'register-recruiter') setPreparedRecruiter(me);
                else navigate(recruiterRegistration, { replace: true });
                return;
            }

            let destination = fallbackPath(from, role === 'STUDENT' ? '/profile' : '/students');
            if (role === 'STUDENT') {
                const onboarding = await resolveStudentOnboarding(me).catch(() => null);
                if (onboarding) destination = onboarding.path || '/resume/create';
                if (view === 'register-student' && onboarding?.stage === STUDENT_STAGE.QUESTIONNAIRE) {
                    destination = '/profile';
                }
            }
            if (role === 'RECRUITER') destination = '/recruitment-requests';
            if (!cancelled) navigate(destination, { replace: true });
        };

        void resolveDestination();
        return () => { cancelled = true; };
    }, [from, isRecruiterConfirmation, me, navigate, role, status, stayForConfirmation, stayForRecruiter, view, registrationMessage]);

    if (view === 'login' && (status === 'checking' || status === 'unavailable')) return <SessionFeedback />;
    if (status === 'authenticated' && !stayForConfirmation && !stayForRecruiter && !registrationMessage) return <SessionFeedback />;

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
        if (role === 'student' && meta.next === 'resume') {
            navigate('/profile', { replace: true });
            return;
        }
        if (role === 'recruiter') {
            navigate('/profile', { replace: true });
            return;
        }
        const loginLine = username ? ` Логин для входа: ${username}.` : '';
        setRegistrationMessage(`Профиль появится у рекрутеров после модерации администратором.${loginLine}`);
    };

    if (registrationMessage) {
        return <AlertDialog open theme="student" title="Аккаунт создан!" description={registrationMessage}
            onDismiss={() => { setRegistrationMessage(null); goToLogin(); }} />;
    }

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
                key="student"
                role="student"
                onBack={goToRegister}
                onSuccess={handleRegisterSuccess}
            />
        );
    }

    if (view === 'register-recruiter') {
        return (
            <RegisterForm
                key="recruiter"
                role="recruiter"
                onBack={goToRegister}
                onSuccess={handleRegisterSuccess}
            />
        );
    }

    return null;
};

export default Auth;
