import { createRoot } from 'react-dom/client';
import App from './showcase.jsx';
import { ResumePreview } from './resume-preview.jsx';

const params = new URLSearchParams(location.search);
createRoot(document.getElementById('root')).render(
  params.get('preview') === 'resume' ? <ResumePreview mobile={params.get('viewport') === 'mobile'} /> : <App />,
);
