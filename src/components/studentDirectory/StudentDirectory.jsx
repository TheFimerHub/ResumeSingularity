import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, Status, Tag, TagSearch } from '../../../design-system/components.jsx';
import { Icon } from '../../../design-system/icons/index.jsx';
import { EmptyState, FilterChoice, ViewSwitcher } from '../../../design-system/list-patterns.jsx';
import { filterStudentCardsPage, getAllSkills, getAllSpecialities } from '../../services/studentApi.js';
import { searchCityPage } from '../../services/getApi.js';
import { getJobSearchMeta } from '../../utils/studentStatus.js';
import { getImageUrl } from '../../config/api.js';
import CatalogPicker from '../catalogPicker/CatalogPicker.jsx';
import { useCatalog } from '../catalogPicker/useCatalog.js';
import avatar from '../../assets/icons/profileStockIco.png';
import filterIcon from '../../assets/icons/filterIcon.svg';
import './studentDirectory.css';

const PAGE_SIZE = 12;
const COURSES = { FIRST: '1 курс', SECOND: '2 курс', THIRD: '3 курс', FOURTH: '4 курс', FIFTH: 'Выпускник' };
const COURSE_IDS = Object.keys(COURSES);
const VIEW_OPTIONS = [
    { id: 'list', label: 'Список', icon: 'view-list' },
    { id: 'grid', label: 'Сетка', icon: 'view-grid' },
];
const STATUS_TONES = { looking: 'success', considering: 'info', notLooking: 'neutral' };
const INITIAL = { course: [], specialitiesIds: [], cityIds: [], skillsIds: [], findString: '' };
const loadSkills = () => getAllSkills({ throwOnError: true });

function StudentCard({ student }) {
    const [imageFailed, setImageFailed] = useState(false);
    const speciality = typeof student.speciality === 'object' ? student.speciality?.name : student.speciality;
    const city = typeof student.city === 'object' ? student.city?.name : student.city;
    const name = [student.firstName, student.lastName].filter(Boolean).join(' ') || 'Студент';
    const skills = Array.isArray(student.skills) ? student.skills : [];
    const image = student.imagePath || student.image || student.photo || student.photoUrl;
    const path = `/profile/${encodeURIComponent(String(student.id))}`;
    const status = getJobSearchMeta(student.jobSearchStatus);
    const courseId = student.course === 'NEW' ? 'FIFTH' : COURSE_IDS[Number(student.course) - 1] || student.course;
    const course = COURSES[courseId];
    const courseNumber = COURSE_IDS.indexOf(courseId) + 1;
    return (
        <Card as={Link} to={path} className="studentDirectory__card" aria-label={`Открыть резюме: ${name}`}>
            <div className="studentDirectory__photoFrame">
                <img className="studentDirectory__avatar" src={image && !imageFailed ? getImageUrl(image) : avatar}
                    alt="" loading="lazy" onError={() => setImageFailed(true)} />
            </div>
            <div className="studentDirectory__cardBody">
                <div className="studentDirectory__identity">
                    <h2>
                        <span className="studentDirectory__name">{name}</span>
                        {course && (
                            <span className="studentDirectory__course" role="img" aria-label={course}>
                                <span className="studentDirectory__courseBadge" data-course={courseNumber} aria-hidden="true">
                                    {courseNumber === 5 ? <span className="studentDirectory__graduateStar" /> : courseNumber}
                                </span>
                                <span className="studentDirectory__courseCaption" aria-hidden="true">
                                    {courseNumber === 5 ? 'Выпускник' : 'Курс'}
                                </span>
                            </span>
                        )}
                    </h2>
                    <p className="studentDirectory__profession">{speciality || 'Специальность не указана'}</p>
                </div>
                {(city || status) && <div className="studentDirectory__meta">
                    {city && <span>{city}</span>}
                    {status && <Status tone={STATUS_TONES[status.tone]} icon={null}>{status.label}</Status>}
                </div>}
                {student.bio && <p className="studentDirectory__bio">{student.bio}</p>}
                {skills.length > 0 && <div className="studentDirectory__skills" aria-label="Навыки">
                    {skills.slice(0, 5).map((skill, index) => <Tag key={skill.id || index}>{typeof skill === 'string' ? skill : skill.name}</Tag>)}
                    {skills.length > 5 && <Tag>+{skills.length - 5}</Tag>}
                </div>}
                <Button as="span" variant="ghost" className="studentDirectory__resume">
                    Открыть резюме <Icon name="arrow-right" size={18} />
                </Button>
            </div>
        </Card>
    );
}

function FilterGroup({ title, options, selected, onChange, children }) {
    return (
        <fieldset className="studentDirectory__filterGroup">
            <legend>{title}</legend>
            {children}
            <div className="studentDirectory__options">
                {options.map(({ id, name }) => (
                    <FilterChoice key={id} checked={selected.includes(id)}
                        onChange={() => onChange(selected.includes(id) ? selected.filter(value => value !== id) : [...selected, id])}>
                        {name}
                    </FilterChoice>
                ))}
            </div>
        </fieldset>
    );
}

export default function StudentDirectory() {
    const [filtersOpen, setFiltersOpen] = useState(() => window.innerWidth > 700);
    const [view, setView] = useState('list');
    const [filters, setFilters] = useState(INITIAL);
    const [search, setSearch] = useState('');
    const specialities = useCatalog(getAllSpecialities);
    const skills = useCatalog(loadSkills);
    const [cityQuery, setCityQuery] = useState('');
    const [cityData, setCityData] = useState({ rows: [], totalPages: 0 });
    const [knownCities, setKnownCities] = useState([]);
    const [cityLoading, setCityLoading] = useState(true);
    const [cityError, setCityError] = useState('');
    const [cityPage, setCityPage] = useState(0);
    const [cityRetry, setCityRetry] = useState(0);
    const [page, setPage] = useState(0);
    const [result, setResult] = useState({ data: [], totalPages: 0, totalElements: 0 });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [retry, setRetry] = useState(0);
    const resultsHeading = useRef(null);
    const pageChange = useRef(false);

    useEffect(() => {
        let cancelled = false;
        setCityLoading(true);
        setCityError('');
        const timer = setTimeout(async () => {
            try {
                const data = await searchCityPage({ name: cityQuery, page: cityPage, size: 20 });
                if (cancelled) return;
                setCityData(previous => ({
                    ...data, rows: cityPage ? [...new Map([...previous.rows, ...data.rows].map(item => [item.id, item])).values()] : data.rows,
                }));
                setKnownCities(previous => [...new Map([...previous, ...data.rows].map(item => [item.id, item])).values()]);
            } catch {
                if (!cancelled) setCityError('Не удалось загрузить города');
            } finally {
                if (!cancelled) setCityLoading(false);
            }
        }, 250);
        return () => { cancelled = true; clearTimeout(timer); };
    }, [cityQuery, cityPage, cityRetry]);

    useEffect(() => {
        const timer = setTimeout(() => {
            setFilters(previous => previous.findString === search.trim() ? previous : { ...previous, findString: search.trim() });
            setPage(0);
        }, 350);
        return () => clearTimeout(timer);
    }, [search]);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setError('');
        const body = Object.fromEntries(Object.entries(filters).filter(([, value]) => value.length));
        filterStudentCardsPage(body, { page, size: PAGE_SIZE }, { skipAuthRedirect: true })
            .then(data => {
                if (cancelled) return;
                if (page > 0 && data.totalPages <= page) {
                    setPage(Math.max(0, data.totalPages - 1));
                    return;
                }
                setResult(data);
            }).catch(failure => {
                if (!cancelled) setError(failure.status === 403 ? 'У аккаунта пока нет доступа к каталогу.' : 'Не удалось загрузить студентов. Попробуйте ещё раз.');
            }).finally(() => {
                if (cancelled) return;
                setLoading(false);
                if (pageChange.current) {
                    resultsHeading.current?.focus({ preventScroll: true });
                    resultsHeading.current?.scrollIntoView({ block: 'start' });
                    pageChange.current = false;
                }
            });
        return () => { cancelled = true; };
    }, [filters, page, retry]);

    function update(name, value) {
        setFilters(previous => ({ ...previous, [name]: value }));
        setPage(0);
    }
    function reset() {
        setSearch('');
        setFilters(INITIAL);
        setPage(0);
    }

    const active = [
        ...filters.course.map(id => ({ key: 'course', id, label: COURSES[id] })),
        ...filters.specialitiesIds.map(id => ({ key: 'specialitiesIds', id, label: specialities.items.find(item => item.id === id)?.name || 'Специальность' })),
        ...filters.skillsIds.map(id => ({ key: 'skillsIds', id, label: skills.items.find(item => item.id === id)?.name || 'Навык' })),
        ...filters.cityIds.map(id => ({ key: 'cityIds', id, label: knownCities.find(item => item.id === id)?.name || 'Город' })),
    ];
    const isFiltered = active.length > 0 || Boolean(filters.findString);

    return (
        <main className="studentDirectory">
            <header className="studentDirectory__heading">
                <h1>Студенты</h1>
            </header>
            <div className="studentDirectory__layout" data-filters-open={filtersOpen}>
                <aside className="studentDirectory__filters">
                    <details open={filtersOpen} onToggle={event => setFiltersOpen(event.currentTarget.open)}>
                        <summary className="ds-directory-filter-title" data-active={isFiltered || undefined}><img src={filterIcon} alt="" width={18} height={18} />Фильтры{active.length > 0 && ` · ${active.length}`}<span className="studentDirectory__chevron" aria-hidden="true" /></summary>
                        <div className="studentDirectory__filterBody">
                            <CatalogPicker id="student-directory-specialities" label="Специальность"
                                placeholder="Поиск специальности" catalog={specialities} selected={filters.specialitiesIds}
                                onChange={value => update('specialitiesIds', value)} />
                            <CatalogPicker id="student-directory-skills" label="Навыки"
                                placeholder="Поиск навыка" catalog={skills} selected={filters.skillsIds}
                                onChange={value => update('skillsIds', value)} />
                            <FilterGroup title="Курс" options={Object.entries(COURSES).map(([id, name]) => ({ id, name }))}
                                selected={filters.course} onChange={value => update('course', value)} />
                            <FilterGroup title="Город" options={cityLoading && !cityPage ? [] : cityData.rows} selected={filters.cityIds}
                                onChange={value => update('cityIds', value)}>
                                <TagSearch aria-label="Поиск города" placeholder="Поиск города" value={cityQuery}
                                    onChange={event => { setCityQuery(event.target.value); setCityPage(0); }} />
                                {cityLoading && <p role="status">Загружаем города…</p>}
                                {cityError && <Button variant="ghost" className="studentDirectory__textButton" onClick={() => setCityRetry(value => value + 1)}>Повторить загрузку</Button>}
                                {!cityLoading && !cityError && !cityData.rows.length && <p>Города не найдены</p>}
                            </FilterGroup>
                            {cityPage + 1 < cityData.totalPages && <Button variant="ghost" className="studentDirectory__textButton"
                                disabled={cityLoading} onClick={() => setCityPage(value => value + 1)}>Ещё города</Button>}
                            {isFiltered && <Button variant="ghost" className="studentDirectory__textButton" onClick={reset}>Сбросить фильтры</Button>}
                            <Button className="studentDirectory__showResults" onClick={() => {
                                setFiltersOpen(false);
                                requestAnimationFrame(() => {
                                    resultsHeading.current?.focus({ preventScroll: true });
                                    resultsHeading.current?.scrollIntoView({ block: 'nearest' });
                                });
                            }}>К результатам</Button>
                        </div>
                    </details>
                </aside>

                <form className="studentDirectory__search ds-directory-search" onSubmit={event => {
                    event.preventDefault();
                    update('findString', search.trim());
                }} role="search">
                    <TagSearch aria-label="Поиск студентов" placeholder="Имя или фамилия"
                        value={search} onChange={event => setSearch(event.target.value)} />
                    <Button type="submit">Найти</Button>
                </form>

                <section className="studentDirectory__results" aria-labelledby="student-results-heading">
                    {active.length > 0 && <div className="studentDirectory__active" aria-label="Выбранные фильтры">
                        {active.map(({ key, id, label }) => <Tag key={key + id} onRemove={() => update(key, filters[key].filter(value => value !== id))}>{label}</Tag>)}
                    </div>}
                    <div className="studentDirectory__resultHeading">
                        <div className="studentDirectory__resultCount" aria-live="polite">
                            <h2 id="student-results-heading" ref={resultsHeading} tabIndex={-1}>{loading ? 'Ищем студентов…' : error ? 'Каталог недоступен' : `Найдено студентов — ${result.totalElements}`}</h2>
                            {!loading && !error && result.totalPages > 1 && <span>Страница {page + 1} из {result.totalPages}</span>}
                        </div>
                        <ViewSwitcher label="Вид карточек" options={VIEW_OPTIONS} value={view} onChange={setView} />
                    </div>
                    <div aria-busy={loading}>
                        {loading ? <div className="studentDirectory__cards" data-view={view} role="status" aria-label="Загрузка студентов">
                            {[1, 2, 3, 4].map(id => <div className="studentDirectory__skeleton" key={id} />)}
                        </div> : error ? <div role="alert">
                            <EmptyState title="Не удалось открыть каталог" description={error}
                                action={<Button variant="outline" onClick={() => setRetry(value => value + 1)}>Повторить</Button>} />
                        </div> : result.data.length ? <div className="studentDirectory__cards" data-view={view}>
                            {result.data.map(student => <StudentCard key={student.id} student={student} />)}
                        </div> : <EmptyState
                            title={isFiltered ? 'Студенты не найдены' : 'В каталоге пока нет студентов'}
                            description={isFiltered ? 'Попробуйте другой запрос или снимите часть фильтров.' : 'Опубликованные резюме появятся здесь.'}
                            action={isFiltered && <Button variant="outline" onClick={reset}>Сбросить поиск и фильтры</Button>}
                        />}
                    </div>
                    {!loading && !error && result.totalPages > 1 && <nav className="studentDirectory__pagination" aria-label="Страницы каталога">
                        <Button variant="outline" disabled={!page} onClick={() => { pageChange.current = true; setPage(page - 1); }}>Назад</Button>
                        <span>{page + 1} / {result.totalPages}</span>
                        <Button variant="outline" disabled={page + 1 >= result.totalPages} onClick={() => { pageChange.current = true; setPage(page + 1); }}>Далее</Button>
                    </nav>}
                </section>
            </div>
        </main>
    );
}
