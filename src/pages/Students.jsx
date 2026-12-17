import { useSearchParams } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import Header from '../components/header/Header.jsx';
import StudentDirectory from '../components/studentDirectory/StudentDirectory.jsx';

const StudentsList = lazy(() => import('../components/studentsList/StudentsList.jsx'));

export default function Students() {
    const [params] = useSearchParams();
    const legacy = params.get('view') === 'legacy';
    return (
        <div className={legacy ? undefined : 'studentsDirectoryPage'}
            data-ds-theme={legacy ? undefined : ''} data-role={legacy ? undefined : 'employer'}>
            <Header />
            {legacy ? <Suspense fallback={<p role="status">Загрузка каталога…</p>}><StudentsList /></Suspense> : <StudentDirectory />}
        </div>
    );
}
