import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button, Card, Tag } from '../../design-system/components.jsx';
import { InvitationPreview } from '../../design-system/invitation-preview.jsx';
import backIcon from '../assets/project-catalog/detail-back.png';
import studentsIcon from '../assets/project-catalog/students.png';
import { getProject } from '../services/projectsApi.js';
import { getImageUrl } from '../config/api.js';
import { courseUiLabel } from '../components/resumeCreator/StepForm/StepForm.jsx';
import { projectCityLabel, projectImageSrc, projectSkillLabels, projectTagLabels, sortedImages, studentCountLabel } from './catalogFormat.js';
import { demoProjects } from './demoProjects.js';
import { ProjectCategory } from './projectPresentation.jsx';
import Header from '../components/header/Header.jsx';
import { useSession } from '../components/auth/sessionContext.js';
import './catalog.css';
import './projects.css';
import './projectDetail.css';

const personPhoto = (person) => person.photoUrl || person.imageUrl
    || (person.imagePath ? getImageUrl(person.imagePath) : null);

function personProfilePath(person) {
    const id = String(person.id ?? '').trim();
    return id && id !== '0' && id !== 'NaN' ? `/profile/${encodeURIComponent(id)}` : null;
}

function CarouselArrow({ direction, label, disabled, onClick }) {
    return (
        <Button className="project-detail__arrow" variant="ghost" data-direction={direction}
            aria-label={label} disabled={disabled} onClick={onClick}>
            <span aria-hidden="true" />
        </Button>
    );
}

function ProjectGallery({ images }) {
    const [active, setActive] = useState(0);
    const [broken, setBroken] = useState([]);
    const available = images.filter((src) => !broken.includes(src));
    const selected = Math.min(active, available.length - 1);
    if (!available.length) return null;

    return (
        <section className="project-detail__gallery" aria-label="Галерея проекта">
            <img className="project-detail__image" key={available[selected]} src={available[selected]}
                alt={`Изображение проекта ${selected + 1} из ${available.length}`}
                onError={() => {
                    setBroken((previous) => [...previous, available[selected]]);
                    setActive(Math.min(selected, Math.max(0, available.length - 2)));
                }} />
            {available.length > 1 && (
                <div className="project-detail__galleryBar">
                    <div className="project-detail__thumbnails">
                        {available.map((src, index) => (
                            <button type="button" key={src} aria-label={`Показать изображение ${index + 1}`}
                                aria-pressed={index === selected} onClick={() => setActive(index)}>
                                <img src={src} alt="" loading="lazy" />
                            </button>
                        ))}
                    </div>
                    <span className="project-detail__counter" aria-live="polite">{selected + 1} из {available.length}</span>
                    <div className="project-detail__galleryArrows">
                        <CarouselArrow direction="prev" label="Предыдущее изображение" disabled={selected === 0}
                            onClick={() => setActive(selected - 1)} />
                        <CarouselArrow direction="next" label="Следующее изображение" disabled={selected === available.length - 1}
                            onClick={() => setActive(selected + 1)} />
                    </div>
                </div>
            )}
        </section>
    );
}

function ParticipantCard({ person }) {
    const [broken, setBroken] = useState(false);
    const photo = personPhoto(person);
    const name = [person.firstName, person.lastName].filter(Boolean).join(' ').trim() || 'Студент';
    const course = courseUiLabel(person.course);
    const education = person.education?.name || person.institutionName
        || (typeof person.education === 'string' ? person.education : '');

    return (
        <Card className="project-detail__studentCard">
            <div className="project-detail__portrait">
                {photo && !broken
                    ? <img className="project-detail__photo" src={photo} alt="" onError={() => setBroken(true)} />
                    : <span className="project-detail__initial" aria-hidden="true">{name[0].toUpperCase()}</span>}
                <div className="project-detail__portraitBadges">
                    {person.specialityIcon && <img src={person.specialityIcon} alt="" width="38" height="38" />}
                    {course && <span className="project-detail__course" aria-label={`${course === '★' ? '5' : course} курс`}>{course}</span>}
                </div>
            </div>
            <div className="project-detail__studentText">
                <h2>{name}</h2>
                {person.speciality && <p>{person.speciality}</p>}
                {education && <p>{education}</p>}
            </div>
        </Card>
    );
}

function ProjectParticipants({ students, projectTitle, canInvite }) {
    const [index, setIndex] = useState(0);
    const [previewOpen, setPreviewOpen] = useState(false);
    const person = students[index];
    const profilePath = person && personProfilePath(person);
    return (
        <aside className="project-detail__team" aria-label="Участники проекта">
            {!person ? <p>Состав пока не указан.</p> : (
                <>
                    <div className="project-detail__teamCount">
                        <img src={studentsIcon} width="16" height="16" alt="" />
                        {studentCountLabel(students.length)} в проекте
                    </div>
                    <div className="project-detail__deck">
                        <CarouselArrow direction="prev" label="Предыдущий участник"
                            disabled={index === 0} onClick={() => setIndex(index - 1)} />
                        <div className="project-detail__stack" data-stacked={students.length > 1 || undefined} aria-live="polite">
                            <ParticipantCard key={index} person={person} />
                        </div>
                        <CarouselArrow direction="next" label="Следующий участник"
                            disabled={index === students.length - 1} onClick={() => setIndex(index + 1)} />
                    </div>
                    <div className="project-detail__participantActions">
                        {profilePath ? (
                            <Button as={Link} to={profilePath} className="project-detail__resume"
                                variant={canInvite ? 'secondary' : 'primary'}>Открыть резюме</Button>
                        ) : (
                            <Button className="project-detail__resume" disabled title="Резюме недоступно">Открыть резюме</Button>
                        )}
                        {canInvite && (
                            <Button className="project-detail__resume" aria-haspopup="dialog"
                                onClick={() => setPreviewOpen(true)}>Сотрудничать</Button>
                        )}
                    </div>
                    {canInvite && <InvitationPreview open={previewOpen} recipient={
                        [person.firstName, person.lastName].filter(Boolean).join(' ').trim() || 'Студент'
                    } project={projectTitle} onDismiss={() => setPreviewOpen(false)} />}
                </>
            )}
        </aside>
    );
}

const ProjectPage = ({ demo = false }) => {
    const { id } = useParams();
    const { role } = useSession();
    const [project, setProject] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const generation = useRef(0);

    const load = useCallback(async () => {
        const token = ++generation.current;
        setLoading(true);
        setProject(null);
        setError('');
        try {
            const row = demo ? demoProjects.find((item) => item.id === id) : await getProject(id);
            if (!row) throw new Error('Проект не найден');
            if (generation.current === token) setProject(row);
        } catch (err) {
            if (generation.current === token) setError(err.message || 'Проект не найден');
        } finally {
            if (generation.current === token) setLoading(false);
        }
    }, [demo, id]);

    useEffect(() => {
        load();
        return () => { generation.current += 1; };
    }, [load]);

    const students = project?.students?.data ?? project?.students;
    const visibleStudents = Array.isArray(students) ? students.filter(Boolean) : null;
    const images = [...new Set(sortedImages(project?.images).map(projectImageSrc).filter(Boolean))];
    const skills = project ? projectSkillLabels(project) : [];
    const tags = project ? projectTagLabels(project) : [];
    const city = project ? projectCityLabel(project) : '';
    const description = project?.body || project?.summary;

    return (
        <div className="catalog project-detail" data-ds-theme data-role={role === 'STUDENT' ? 'student' : 'employer'}>
            <Header demoEmployer={demo} />
            <main className="project-detail__main">
                <Link className="project-detail__back" to={demo ? '/projects?demo=1' : '/projects'}>
                    <img src={backIcon} width="17" height="13" alt="" />
                    Вернуться к проектам
                </Link>

                {loading && <p className="catalog__note" role="status">Загрузка проекта…</p>}
                {error && (
                    <div className="catalog__errorState">
                        <p className="catalog__error" role="alert">{error}</p>
                        <Button variant="ghost" onClick={load}>Повторить</Button>
                    </div>
                )}
                {project && (
                    <div className="project-detail__layout" data-team={visibleStudents !== null}>
                        <article className="project-detail__content" key={id}>
                            <header>
                                {(project.section || tags.length > 0 || city) && (
                                    <div className="project-detail__meta">
                                        {project.section && <ProjectCategory>{project.section}</ProjectCategory>}
                                        {tags.map((tag) => <ProjectCategory key={tag}>{tag}</ProjectCategory>)}
                                        {city && <span className="project-category">{city}</span>}
                                    </div>
                                )}
                                <h1>{project.title || 'Без названия'}</h1>
                                {skills.length > 0 && (
                                    <div className="project-skills">
                                        {skills.map((skill) => <Tag key={skill}>{skill}</Tag>)}
                                    </div>
                                )}
                            </header>
                            {images.length > 0 && <ProjectGallery images={images} />}
                            {description && (
                                <section className="project-detail__about">
                                    <h2>О проекте</h2>
                                    <p>{description}</p>
                                </section>
                            )}
                        </article>
                        {visibleStudents && <ProjectParticipants key={id} students={visibleStudents}
                            projectTitle={project.title || 'Проект'} canInvite={role === 'RECRUITER' || (demo && !role)} />}
                    </div>
                )}
            </main>
        </div>
    );
};

export default ProjectPage;
