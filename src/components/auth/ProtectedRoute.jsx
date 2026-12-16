import { Navigate, useLocation } from 'react-router-dom';
import { useSession } from './sessionContext.js';
import SessionFeedback from './SessionFeedback.jsx';

export default function ProtectedRoute({ children }) {
    const { status, me, role, emailChangePending } = useSession();
    const { pathname, search, hash } = useLocation();

    if (status === 'anonymous') {
        return <Navigate to="/login" replace state={{ from: pathname + search + hash }} />;
    }
    if (status !== 'authenticated') return <SessionFeedback />;

    const confirmingChangedEmail = emailChangePending && ['/account', '/profile'].includes(pathname);
    if (role === 'RECRUITER' && me.emailVerified === false && !confirmingChangedEmail) {
        return <Navigate to="/registration?role=recruiter" replace />;
    }

    return children;
}
