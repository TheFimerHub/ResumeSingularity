import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Header from '../components/header/Header.jsx';
import StudentProfileResume from '../components/studentProfileResume/StudentProfileResume.jsx';
import RecruiterProfile from '../components/recruiterProfile/RecruiterProfile.jsx';
import { getStudentMe, getRecruiterMe } from '../services/getApi.js';
import {
    getEducationDetailsByStudentId,
    getExperienceDetailsByStudentId,
    getPortfolioByStudentId,
} from '../services/studentApi.js';
import {
    fetchAuthMe,
    getStoredAccountStatus,
    logoutServer,
} from '../services/authApi.js';
import { getImageUrl } from '../config/api.js';
import { errorTypeOf, logDebug109 } from '../utils/debug109.js';
import './accountPage.css';

const specialtyLabel = (student) => {
    if (!student) return '';
    if (typeof student.speciality === 'string') return student.speciality;
    if (student.speciality?.name) return student.speciality.name;
    return student.profession || student.specialityName || '';
};

const SettingsPage = () => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [loggingOut, setLoggingOut] = useState(false);
    const [error, setError] = useState('');
    const [role, setRole] = useState(null);
    const [profile, setProfile] = useState(null);
    const [portfolio, setPortfolio] = useState([]);
    const [experiences, setExperiences] = useState([]);
    const [educations, setEducations] = useState([]);
    const [accountStatus, setAccountStatus] = useState(() => getStoredAccountStatus());

    const handleLogout = async () => {
        if (loggingOut) return;
        setLoggingOut(true);
        try {
            await logoutServer();
        } finally {
            navigate('/', { replace: true });
            setLoggingOut(false);
        }
    };

    const loadProfile = useCallback(async ({ soft = false } = {}) => {
        // soft — после сохранения секции: не размонтируем весь ЛК (белый экран / долгое «не грузит»)
        if (!soft) setLoading(true);
        setError('');
        try {
            try {
                const s = await getStudentMe();
                setRole('student');
                setProfile(s);
                logDebug109(() => ({
                    scenario: 'studentMe.load',
                    stage: 'account.student.card',
                    ok: true,
                    ids: { cardId: s?.id },
                    flags: { loaded: true, hasEmail: Boolean(String(s?.email || '').trim()) },
                }));
                logDebug109(() => ({
                    scenario: 'account.load',
                    stage: 'account.student.load',
                    ok: true,
                    ids: { cardId: s?.id },
                    flags: { loading: false, ready: true },
                }));

                try {
                    const authMe = await fetchAuthMe();
                    if (authMe?.accountStatus) {
                        setAccountStatus(String(authMe.accountStatus).toUpperCase());
                    }
                } catch {
                    setAccountStatus((prev) => prev || getStoredAccountStatus());
                }

                const [portfolioResult, educationResult, experienceResult] = await Promise.allSettled([
                    getPortfolioByStudentId(s.id),
                    getEducationDetailsByStudentId(s.id),
                    getExperienceDetailsByStudentId(s.id),
                ]);

                setPortfolio(
                    portfolioResult.status === 'fulfilled' && Array.isArray(portfolioResult.value)
                        ? portfolioResult.value
                        : [],
                );

                if (educationResult.status === 'fulfilled' && Array.isArray(educationResult.value)) {
                    setEducations(
                        educationResult.value
                            .filter((edu) => edu && typeof edu === 'object')
                            .map((edu, index) => ({
                                id: edu.id ?? `edu-${index}`,
                                educationId: edu.educationId ?? null,
                                institutionId: edu.institutionId ?? edu.id ?? null,
                                name: edu.institution || 'Образовательное учреждение',
                                speciality: edu.direction || edu.educationLevel || edu.additionalInfo || '',
                                startDate: edu.startYear ? String(edu.startYear) : '',
                                endDate: edu.endYear
                                    ? String(edu.endYear)
                                    : (edu.current ? 'по настоящее время' : ''),
                                webUrl: edu.webUrl || '',
                                additionalInfo: edu.additionalInfo || '',
                                educationType: edu.educationType === 'COURSE' ? 'COURSE' : 'STATE',
                                direction: edu.direction || '',
                                educationLevel: edu.educationLevel || '',
                            })),
                    );
                } else {
                    setEducations([]);
                }

                setExperiences(
                    experienceResult.status === 'fulfilled' && Array.isArray(experienceResult.value)
                        ? experienceResult.value
                        : [],
                );
                return;
            } catch (e) {
                if (e.status !== 404 && e.status !== 403) throw e;
            }
            try {
                const r = await getRecruiterMe();
                setRole('recruiter');
                setProfile(r);
                logDebug109(() => ({
                    scenario: 'recruiterMe.load',
                    stage: 'account.recruiter.card',
                    ok: true,
                    ids: { cardId: r?.id },
                    flags: { loaded: true, hasEmail: Boolean(String(r?.email || '').trim()) },
                }));
                logDebug109(() => ({
                    scenario: 'account.load',
                    stage: 'account.recruiter.load',
                    ok: true,
                    ids: { cardId: r?.id },
                    flags: { loading: false, ready: true },
                }));
            } catch (e2) {
                if (e2.status === 404) {
                    setRole('recruiter_pending');
                    setProfile(null);
                    setError('');
                    return;
                }
                throw e2;
            }
        } catch (err) {
            setRole(null);
            setProfile(null);
            setError(err.message || 'Не удалось загрузить профиль');
            logDebug109(() => ({
                scenario: 'account.load',
                stage: 'account.profile.load',
                ok: false,
                errorType: errorTypeOf(err),
                flags: { loading: false, ready: false },
            }));
        } finally {
            if (!soft) setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadProfile();
    }, [loadProfile]);

    const avatarUrl = profile?.imagePath ? getImageUrl(profile.imagePath) : null;
    const isStudentProfile = role === 'student' && profile;
    const isRecruiterProfile = role === 'recruiter' && profile;
    const showProfileShell = loading || isStudentProfile || isRecruiterProfile;

    return (
        <div className={isRecruiterProfile ? 'partnerAccountShell' : undefined}>
            <Header />
            <main className={`accountPage${showProfileShell ? ' accountPage--profile' : ''}${isRecruiterProfile ? ' accountPage--partner' : ''}`}>
                <div className={`accountPage__inner${showProfileShell ? ' accountPage__inner--wide' : ''}`}>
                    {loading ? (
                        <div className="accountPage__muted">Загрузка…</div>
                    ) : null}

                    {!loading && role === 'recruiter_pending' && (
                        <section className="accountPage__card">
                            <h2 className="accountPage__cardTitle">Профиль рекрутера</h2>
                            <p className="accountPage__text">
                                Профиль ещё не привязан. Оставьте заявку на сайте — после одобрения администратором
                                данные появятся здесь.
                            </p>
                            <p className="accountPage__settingsNav">
                                <Link to="/chats" className="accountPage__settingsNavLink">
                                    Перейти к чатам
                                </Link>
                                <button
                                    type="button"
                                    className="accountPage__settingsNavLink accountPage__settingsNavLink--btn"
                                    onClick={handleLogout}
                                    disabled={loggingOut}
                                >
                                    {loggingOut ? 'Выходим…' : 'Выйти'}
                                </button>
                            </p>
                        </section>
                    )}

                    {!loading && error && !role && (
                        <div className="accountPage__error" role="alert">
                            {error}
                        </div>
                    )}

                    {!loading && isStudentProfile ? (
                        <>
                            {profile.course === 'NEW' && (
                                <div className="accountPage__banner" role="status">
                                    Профиль с курсом NEW не показывается рекрутерам до модерации и заполнения.
                                </div>
                            )}

                            <StudentProfileResume
                                variant="owner"
                                student={{
                                    ...profile,
                                    speciality: specialtyLabel(profile),
                                }}
                                skills={Array.isArray(profile.skills) ? profile.skills : []}
                                experiences={experiences}
                                educations={educations}
                                portfolios={portfolio}
                                avatarSrc={avatarUrl}
                                verified={Boolean(profile.publicProfileConsent)}
                                accountStatus={accountStatus}
                                onEmployerView={() => navigate(`/profile/${profile.id}`)}
                                onRefresh={() => loadProfile({ soft: true })}
                            />
                        </>
                    ) : null}

                    {!loading && isRecruiterProfile ? (
                        <>
                            <RecruiterProfile
                                profile={profile}
                                onSaved={() => loadProfile({ soft: true })}
                            />
                        </>
                    ) : null}
                </div>
            </main>
        </div>
    );
};

export default SettingsPage;
