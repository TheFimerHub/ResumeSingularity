import { createBrowserRouter, RouterProvider, Routes, Route, useLocation, useNavigationType, useParams, Navigate } from 'react-router-dom';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import EmbeddedLanding from './pages/EmbeddedLanding.jsx';
import SessionProvider from './components/auth/SessionProvider.jsx';
import SessionFeedback from './components/auth/SessionFeedback.jsx';
import { useSession } from './components/auth/sessionContext.js';
import Students from "./pages/Students.jsx";
import Resume from "./pages/Resume.jsx";
import Settings from "./pages/Settings.jsx";
import Chats from "./pages/Chats.jsx";
import ProtectedRoute from './components/auth/ProtectedRoute.jsx';
import Auth from './pages/Auth.jsx';
import StatusError from './pages/StatusError.jsx';
import ResumeCreator from './pages/ResumeCreator.jsx';
import ProjectsPage from './pages/ProjectsPage.jsx';
import ProjectPage from './pages/ProjectPage.jsx';
import { isProjectsDemo } from './pages/demoProjects.js';
import RecruitmentRequestsPage from './pages/RecruitmentRequestsPage.jsx';
import CreateRecruitmentRequestPage from './pages/CreateRecruitmentRequestPage.jsx';
import RecruitmentRequestPage from './pages/RecruitmentRequestPage.jsx';
import Account from './pages/Account.jsx';
import { routerBasename } from './utils/appBase.js';
import AnalyticsPageViews from './components/analytics/AnalyticsPageViews.jsx';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Старые URL → уникальная ссылка /profile/:id (только UUID, не /resume/create). */
const ProfileIdRedirect = () => {
  const { id } = useParams();
  if (!id || !UUID_RE.test(id)) {
    return <Navigate to="/resume/create" replace />;
  }
  return <Navigate to={`/profile/${id}`} replace />;
};

/**
 * Гость видит лендинг, работодатель — заявки, студент — своё резюме.
 * Старая ссылка `/#projects` открывает каталог после входа.
 */
const RoleHome = () => {
  const { hash } = useLocation();
  const { status, role } = useSession();
  if (status === 'checking') return <SessionFeedback />;
  if (status === 'authenticated') {
    if (hash === '#projects') return <Navigate to="/projects" replace />;
    if (role === 'STUDENT') return <Navigate to="/profile" replace />;
    if (role === 'RECRUITER') return <Navigate to="/recruitment-requests" replace />;
  }
  return <EmbeddedLanding />;
};

/** Якоря и «Назад»/«Вперёд» браузера не трогаем: там своя позиция прокрутки. */
const ScrollToTop = () => {
  const { pathname, hash } = useLocation();
  const navigationType = useNavigationType();

  useLayoutEffect(() => {
    if (hash || navigationType === 'POP') return;
    window.scrollTo(0, 0);
  }, [pathname, hash, navigationType]);

  return null;
};

const AppRoutes = () => {
  const location = useLocation();
  const projectsDemo = isProjectsDemo(location.search);
  const [isRouteLoading, setIsRouteLoading] = useState(false);
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    setIsRouteLoading(true);
    const timeoutId = window.setTimeout(() => {
      setIsRouteLoading(false);
    }, 450);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [location.pathname]);

  return (
      <>
        <AnalyticsPageViews />
        <ScrollToTop />
        <Routes>
          <Route path='/' element={<RoleHome />} />
          <Route path='/landing' element={<EmbeddedLanding />} />
          <Route path='/login' element={<Auth />} />
          <Route path='/registration' element={<Auth />} />
          <Route path='/forgot-password' element={<Auth />} />
          <Route path='/projects' element={projectsDemo ? <ProjectsPage demo /> :
            <ProtectedRoute>
              <ProjectsPage />
            </ProtectedRoute>
          } />
          <Route path='/projects/:id' element={projectsDemo ? <ProjectPage demo /> :
            <ProtectedRoute>
              <ProjectPage />
            </ProtectedRoute>
          } />
          <Route path='/recruitment-requests' element={
            <ProtectedRoute>
              <RecruitmentRequestsPage />
            </ProtectedRoute>
          } />
          <Route path='/recruitment-requests/new' element={
            <ProtectedRoute>
              <CreateRecruitmentRequestPage />
            </ProtectedRoute>
          } />
          <Route path='/recruitment-requests/:id' element={
            <ProtectedRoute>
              <RecruitmentRequestPage />
            </ProtectedRoute>
          } />
          <Route path='/students' element={
            <ProtectedRoute>
              <Students />
            </ProtectedRoute>
          } />
          {/* Свой профиль / настройки */}
          <Route path='/profile' element={
            <ProtectedRoute>
              <Settings />
            </ProtectedRoute>
          } />
          {/* Уникальная ссылка на студента: /profile/{uuid} */}
          {/* Статичный путь выше /resume/:id, иначе «create» уходит в GET student/create */}
          <Route path='/resume/create' element={
            <ProtectedRoute>
              <ResumeCreator />
            </ProtectedRoute>
          } />
          <Route path='/profile/:id' element={
            <ProtectedRoute>
              <Resume />
            </ProtectedRoute>
          } />
          <Route path='/resume/:id' element={<ProfileIdRedirect />} />
          <Route path='/studentsResume/:id' element={<ProfileIdRedirect />} />
          <Route path='/settings' element={<Navigate to="/profile" replace />} />
          <Route path='/account' element={
            <ProtectedRoute>
              <Account />
            </ProtectedRoute>
          } />
          <Route path='/chats' element={
            <ProtectedRoute>
              <Chats />
            </ProtectedRoute>
          } />
          <Route path='/plug' element={<Navigate to="/resume/create" replace />} />
          <Route path='/onboarding' element={<Navigate to="/resume/create" replace />} />
          <Route path='/error/:code' element={<StatusError />} />
          <Route path='*' element={<StatusError code="404" />} />
        </Routes>

        {isRouteLoading && (
            <div className="appRouteLoader" aria-label="Загрузка страницы">
              <div className="appRouteLoader__spinner"></div>
            </div>
        )}
      </>
  );
};

const router = createBrowserRouter([{
  path: '*',
  element: <SessionProvider><AppRoutes /></SessionProvider>,
}], { basename: routerBasename });

function App() {
  return <RouterProvider router={router} />;
}

export default App;
