import React, { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import {
    EMAIL_CONFIRMATION_EMAIL_KEY,
    EMAIL_CONFIRMATION_PENDING_KEY,
    REGISTRATION_PENDING_ROLE_KEY,
    fetchAuthMe,
    isAuthenticated,
} from '../../services/authApi.js';
import { getRecruiterMe } from '../../services/getApi.js';
import { errorTypeOf, logDebug109 } from '../../utils/debug109.js';
import { isAuthCheckPending } from '../../utils/release109Logic.js';

const ProtectedRoute = ({ children }) => {
    const location = useLocation();
    const [auth, setAuth] = useState(() => {
        const authenticated = isAuthenticated();
        return {
            authenticated,
            checkComplete: !authenticated,
            needsEmailConfirm: false,
        };
    });

    useEffect(() => {
        const onAuthRequired = () => setAuth((prev) => ({
            ...prev,
            authenticated: false,
            checkComplete: true,
            needsEmailConfirm: false,
        }));
        window.addEventListener('resume:auth-required', onAuthRequired);
        return () => window.removeEventListener('resume:auth-required', onAuthRequired);
    }, []);

    useEffect(() => {
        const authStatus = isAuthenticated();
        setAuth((prev) => ({
            ...prev,
            authenticated: authStatus,
            checkComplete: !authStatus,
            needsEmailConfirm: false,
        }));
        if (!authStatus) return undefined;

        let cancelled = false;
        fetchAuthMe({ stage: 'protectedRoute.guard' })
            .then(async (me) => {
                if (cancelled) return;
                const role = String(me?.role || '').toUpperCase();
                const unverified = role === 'RECRUITER' && me?.emailVerified === false;
                let emailFallbackOk = false;
                let emailFallbackErrorType = null;

                if (unverified && !String(me?.email || '').trim()) {
                    try {
                        const card = await getRecruiterMe();
                        emailFallbackOk = true;
                        logDebug109(() => ({
                            scenario: 'recruiterMe.load',
                            stage: 'protectedRoute.emailFallback',
                            ok: true,
                            ids: { cardId: card?.id },
                            flags: { emailProvided: Boolean(String(card?.email || '').trim()) },
                        }));
                        if (card?.email) {
                            sessionStorage.setItem(EMAIL_CONFIRMATION_EMAIL_KEY, String(card.email));
                        }
                    } catch (err) {
                        emailFallbackErrorType = errorTypeOf(err);
                    } finally {
                        if (!emailFallbackOk || emailFallbackErrorType) {
                            logDebug109(() => ({
                                scenario: 'recruiterMe.load',
                                stage: 'protectedRoute.emailFallback',
                                ok: false,
                                errorType: emailFallbackErrorType,
                            }));
                        }
                    }
                }

                if (cancelled) return;
                if (unverified) {
                    sessionStorage.setItem(EMAIL_CONFIRMATION_PENDING_KEY, '1');
                    sessionStorage.setItem(REGISTRATION_PENDING_ROLE_KEY, 'recruiter');
                    let email = String(me?.email || '').trim();
                    if (!email) {
                        try {
                            const card = await getRecruiterMe();
                            email = String(card?.email || '').trim();
                        } catch {
                            email = '';
                        }
                    }
                    if (email) {
                        sessionStorage.setItem(EMAIL_CONFIRMATION_EMAIL_KEY, email);
                    }
                }
                setAuth((prev) => ({
                    ...prev,
                    checkComplete: true,
                    needsEmailConfirm: unverified,
                }));
                logDebug109(() => ({
                    scenario: 'authMe.load',
                    stage: 'protectedRoute.decision',
                    ok: true,
                    flags: {
                        role,
                        emailVerified: me?.emailVerified === true,
                        emailVerifiedProvided: me?.emailVerified != null,
                        emailProvided: Boolean(String(me?.email || '').trim()),
                        needsEmailConfirm: unverified,
                    },
                }));
            })
            .catch((err) => {
                if (cancelled) return;
                // При ошибке проверки не используем localStorage как единственный источник истины.
                setAuth((prev) => ({
                    ...prev,
                    checkComplete: true,
                    needsEmailConfirm: false,
                }));
                logDebug109(() => ({
                    scenario: 'authMe.load',
                    stage: 'protectedRoute.decision',
                    ok: false,
                    errorType: errorTypeOf(err),
                }));
            });

        if (authStatus && sessionStorage.getItem('showLoginAfter403') === 'true') {
            sessionStorage.removeItem('showLoginAfter403');
        }

        const handleStorageChange = (e) => {
            if (e.key === 'showLoginAfter403' || e.key === 'isAuthenticated') {
                const next = isAuthenticated();
                setAuth((prev) => ({
                    ...prev,
                    authenticated: next,
                    checkComplete: next ? prev.checkComplete : true,
                    needsEmailConfirm: next ? prev.needsEmailConfirm : false,
                }));
            }
        };

        window.addEventListener('storage', handleStorageChange);
        return () => {
            cancelled = true;
            window.removeEventListener('storage', handleStorageChange);
        };
    }, [location.pathname]);

    if (!auth.authenticated) {
        return <Navigate to="/login" replace state={{ from: location.pathname }} />;
    }

    if (isAuthCheckPending(auth)) {
        return null;
    }

    if (auth.needsEmailConfirm) {
        return <Navigate to="/registration?role=recruiter" replace />;
    }

    return children;
};

export default ProtectedRoute;
