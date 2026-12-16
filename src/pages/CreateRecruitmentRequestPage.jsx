import { Link, Navigate, useNavigate } from 'react-router-dom';
import Header from '../components/header/Header.jsx';
import RecruitmentRequestWizard from '../components/recruitment/RecruitmentRequestWizard.jsx';
import { BackArrowIcon } from '../components/recruitment/requests/icons.jsx';
import { useSession } from '../components/auth/sessionContext.js';
import { createRecruitmentDraft, createRecruitmentRequest } from '../services/recruitmentApi.js';
import { draftPayloadFromForm, payloadFromForm } from '../utils/recruitmentForm.js';
import './requestsPage.css';

const CreateRecruitmentRequestPage = () => {
    const navigate = useNavigate();

    const { role } = useSession();

    if (role !== 'RECRUITER') {
        return <Navigate to="/recruitment-requests" replace />;
    }

    async function handleSave(form, mode) {
        const draft = mode === 'draft';
        if (draft) {
            await createRecruitmentDraft(draftPayloadFromForm(form));
        } else {
            await createRecruitmentRequest(payloadFromForm(form));
        }
        navigate('/recruitment-requests', { state: { notice: draft ? 'Черновик сохранён' : 'Заявка создана' } });
    }

    return (
        <div className="requestsPage requestsPage--wizard" data-ds-theme data-role="employer">
            <Header designSystem />
            <main className="requestsPage__main requestWizardPage">
                <Link className="requestsPage__back" to="/recruitment-requests">
                    <BackArrowIcon />
                    К заявкам
                </Link>
                <h1 className="requestWizardPage__title">Создать заявку</h1>
                <RecruitmentRequestWizard onSave={handleSave} />
            </main>
        </div>
    );
};

export default CreateRecruitmentRequestPage;
