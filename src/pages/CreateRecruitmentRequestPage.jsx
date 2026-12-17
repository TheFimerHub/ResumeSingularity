import { Link, Navigate, useNavigate } from 'react-router-dom';
import Header from '../components/header/Header.jsx';
import RecruitmentRequestWizard from '../components/recruitment/RecruitmentRequestWizard.jsx';
import { BackNavigation } from '../../design-system/components.jsx';
import { useSession } from '../components/auth/sessionContext.js';
import { createRecruitmentDraft, createRecruitmentRequest } from '../services/recruitmentApi.js';
import { draftPayloadFromForm, payloadFromForm } from '../utils/recruitmentForm.js';
import { recordRequestActivity } from '../utils/requestActivity.js';
import './requestsPage.css';

const CreateRecruitmentRequestPage = () => {
    const navigate = useNavigate();

    const { role, me } = useSession();

    if (role !== 'RECRUITER') {
        return <Navigate to="/recruitment-requests" replace />;
    }

    async function handleSave(form, mode) {
        const draft = mode === 'draft';
        const request = draft
            ? await createRecruitmentDraft(draftPayloadFromForm(form))
            : await createRecruitmentRequest(payloadFromForm(form));
        recordRequestActivity(me?.id, request?.id ?? request?.data?.id);
        navigate('/recruitment-requests', { state: { notice: draft ? 'Черновик сохранён' : 'Заявка создана' } });
    }

    return (
        <div className="requestsPage requestsPage--wizard" data-ds-theme data-role="employer">
            <Header />
            <main className="requestsPage__main requestWizardPage">
                <BackNavigation as={Link} to="/recruitment-requests">К заявкам</BackNavigation>
                <h1 className="requestWizardPage__title">Создать заявку</h1>
                <RecruitmentRequestWizard onSave={handleSave} />
            </main>
        </div>
    );
};

export default CreateRecruitmentRequestPage;
