import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { filterStudentCardsPage, getAllSpecialities } from '../../services/studentApi.js';
import { searchCityPage } from '../../services/getApi.js';
import { formatJobSearchStatusLabel } from '../../utils/studentStatus.js';
import { getImageUrl } from '../../config/api.js';
import avatar from '../../assets/icons/profileStockIco.png';
import searchIcon from '../../assets/icons/searchIcon.svg';
import filterIcon from '../../assets/icons/filterIcon.svg';
import './studentDirectory.css';

const PAGE_SIZE = 12;
const COURSES = { FIRST: '1 курс', SECOND: '2 курс', THIRD: '3 курс', FOURTH: '4 курс', FIFTH: '5 курс' };
const INITIAL = { course: [], specialitiesIds: [], cityIds: [], findString: '' };

function StudentCard({ student }) {
    const [imageFailed, setImageFailed] = useState(false);
    const speciality = typeof student.speciality === 'object' ? student.speciality?.name : student.speciality;
    const city = typeof student.city === 'object' ? student.city?.name : student.city;
    const name = [student.firstName, student.lastName].filter(Boolean).join(' ') || 'Студент';
    const skills = Array.isArray(student.skills) ? student.skills : [];
    const image = student.imagePath || student.image || student.photo;
    const path = `/profile/${encodeURIComponent(String(student.id))}`;
    const status = formatJobSearchStatusLabel(student.jobSearchStatus);
    const course = COURSES[student.course] || (/^[1-5]$/.test(String(student.course)) ? `${student.course} курс` : '');
    return (
        <article className="studentDirectory__card">
            <div className="studentDirectory__cardHead">
                <img className="studentDirectory__avatar" src={image && !imageFailed ? getImageUrl(image) : avatar}
                    alt="" onError={() => setImageFailed(true)} />
                <div className="studentDirectory__identity">
                    <h2><Link to={path}>{name}</Link></h2>
                    <p className="studentDirectory__profession">{speciality || 'Специальность не указана'}</p>
                </div>
            </div>
            <div className="studentDirectory__meta">
                {course && <span>{course}</span>}
                {city && <span>{city}</span>}
                {status && <span className="studentDirectory__status">{status}</span>}
            </div>
            {student.bio && <p className="studentDirectory__bio">{student.bio}</p>}
            {skills.length > 0 && <div className="studentDirectory__skills" aria-label="Навыки">
                {skills.slice(0, 5).map((skill, index) => <span key={skill.id || index}>{typeof skill === 'string' ? skill : skill.name}</span>)}
                {skills.length > 5 && <span>+{skills.length - 5}</span>}
            </div>}
            <Link className="studentDirectory__resume" to={path}>Открыть резюме<span aria-hidden="true">↗</span></Link>
        </article>
    );
}

function FilterGroup({ title, options, selected, onChange, children }) {
    return (
        <fieldset className="studentDirectory__filterGroup">
            <legend>{title}</legend>
            {children}
            <div className="studentDirectory__options">
                {options.map(({ id, name }) => (
                    <label className="studentDirectory__check" key={id}>
                        <input type="checkbox" checked={selected.includes(id)}
                            onChange={() => onChange(selected.includes(id) ? selected.filter(value => value !== id) : [...selected, id])} />
                        <span>{name}</span>
                    </label>
                ))}
            </div>
        </fieldset>
    );
}

export default function StudentDirectory() {
    const [filtersOpen, setFiltersOpen] = useState(() => window.innerWidth > 700);
    const [filters, setFilters] = useState(INITIAL);
    const [search, setSearch] = useState('');
    const [specialities, setSpecialities] = useState([]);
    const [specialityQuery, setSpecialityQuery] = useState('');
    const [specialityError, setSpecialityError] = useState(false);
    const [specialityLoading, setSpecialityLoading] = useState(true);
    const [catalogRetry, setCatalogRetry] = useState(0);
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
        setSpecialityLoading(true);
        setSpecialityError(false);
        getAllSpecialities().then(items => {
            if (!cancelled) setSpecialities(items.map(item => ({ id: Number(item.id), name: item.name })));
        }).catch(() => { if (!cancelled) setSpecialityError(true); })
            .finally(() => { if (!cancelled) setSpecialityLoading(false); });
        return () => { cancelled = true; };
    }, [catalogRetry]);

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
        ...filters.specialitiesIds.map(id => ({ key: 'specialitiesIds', id, label: specialities.find(item => item.id === id)?.name || 'Специальность' })),
        ...filters.cityIds.map(id => ({ key: 'cityIds', id, label: knownCities.find(item => item.id === id)?.name || 'Город' })),
    ];
    const isFiltered = active.length > 0 || Boolean(filters.findString);
    const visibleSpecialities = specialities.filter(item => item.name?.toLocaleLowerCase('ru').includes(specialityQuery.toLocaleLowerCase('ru')));

    return (
        <main className="studentDirectory">
            <header className="studentDirectory__heading">
                <h1>Студенты</h1>
            </header>
            <div className="studentDirectory__layout">
                <aside className="studentDirectory__filters">
                    <details open={filtersOpen} onToggle={event => setFiltersOpen(event.currentTarget.open)}>
                        <summary><img src={filterIcon} alt="" width={18} height={18} />Фильтры{active.length > 0 && ` · ${active.length}`}<span aria-hidden="true">⌄</span></summary>
                        <div className="studentDirectory__filterBody">
                            <FilterGroup title="Специальность" options={visibleSpecialities} selected={filters.specialitiesIds}
                                onChange={value => update('specialitiesIds', value)}>
                                <input aria-label="Поиск специальности" type="search" placeholder="Поиск специальности"
                                    value={specialityQuery} onChange={event => setSpecialityQuery(event.target.value)} />
                                {specialityLoading && <p role="status">Загружаем…</p>}
                                {specialityError && <button type="button" className="studentDirectory__textButton" onClick={() => setCatalogRetry(value => value + 1)}>Повторить загрузку</button>}
                                {!specialityLoading && !specialityError && !visibleSpecialities.length && <p>Специальности не найдены</p>}
                            </FilterGroup>
                            <FilterGroup title="Курс" options={Object.entries(COURSES).map(([id, name]) => ({ id, name }))}
                                selected={filters.course} onChange={value => update('course', value)} />
                            <FilterGroup title="Город" options={cityLoading && !cityPage ? [] : cityData.rows} selected={filters.cityIds}
                                onChange={value => update('cityIds', value)}>
                                <input aria-label="Поиск города" type="search" placeholder="Поиск города" value={cityQuery}
                                    onChange={event => { setCityQuery(event.target.value); setCityPage(0); }} />
                                {cityLoading && <p role="status">Загружаем города…</p>}
                                {cityError && <button type="button" className="studentDirectory__textButton" onClick={() => setCityRetry(value => value + 1)}>Повторить загрузку</button>}
                                {!cityLoading && !cityError && !cityData.rows.length && <p>Города не найдены</p>}
                            </FilterGroup>
                            {cityPage + 1 < cityData.totalPages && <button className="studentDirectory__textButton" type="button"
                                disabled={cityLoading} onClick={() => setCityPage(value => value + 1)}>Ещё города</button>}
                            {isFiltered && <button className="studentDirectory__reset" type="button" onClick={reset}>Сбросить фильтры</button>}
                            <button className="studentDirectory__showResults" type="button" onClick={() => {
                                setFiltersOpen(false);
                                resultsHeading.current?.focus({ preventScroll: true });
                                resultsHeading.current?.scrollIntoView({ block: 'start' });
                            }}>К результатам</button>
                        </div>
                    </details>
                </aside>

                <section className="studentDirectory__results" aria-labelledby="student-results-heading">
                    <form className="studentDirectory__search" onSubmit={event => {
                        event.preventDefault();
                        update('findString', search.trim());
                    }} role="search">
                        <img src={searchIcon} width={21} height={21} alt="" />
                        <input aria-label="Поиск студентов" type="search" placeholder="Имя или навык"
                            value={search} onChange={event => setSearch(event.target.value)} />
                        <button type="submit">Найти</button>
                    </form>
                    {active.length > 0 && <div className="studentDirectory__active" aria-label="Выбранные фильтры">
                        {active.map(({ key, id, label }) => <button key={key + id} type="button" aria-label={`Убрать фильтр «${label}»`}
                            onClick={() => update(key, filters[key].filter(value => value !== id))}>{label}<span aria-hidden="true">×</span></button>)}
                    </div>}
                    <div className="studentDirectory__resultHeading" aria-live="polite">
                        <h2 id="student-results-heading" ref={resultsHeading} tabIndex={-1}>{loading ? 'Ищем студентов…' : error ? 'Каталог недоступен' : `Найдено студентов — ${result.totalElements}`}</h2>
                        {!loading && !error && result.totalPages > 1 && <span>Страница {page + 1} из {result.totalPages}</span>}
                    </div>
                    <div aria-busy={loading}>
                        {loading ? <div className="studentDirectory__cards" role="status" aria-label="Загрузка студентов">
                            {[1, 2, 3, 4].map(id => <div className="studentDirectory__skeleton" key={id} />)}
                        </div> : error ? <div className="studentDirectory__empty" role="alert">
                            <h3>Не удалось открыть каталог</h3><p>{error}</p>
                            <button type="button" onClick={() => setRetry(value => value + 1)}>Повторить</button>
                        </div> : result.data.length ? <div className="studentDirectory__cards">
                            {result.data.map(student => <StudentCard key={student.id} student={student} />)}
                        </div> : <div className="studentDirectory__empty">
                            <h3>{isFiltered ? 'Студенты не найдены' : 'В каталоге пока нет студентов'}</h3>
                            <p>{isFiltered ? 'Попробуйте другой запрос или снимите часть фильтров.' : 'Опубликованные резюме появятся здесь.'}</p>
                            {isFiltered && <button type="button" onClick={reset}>Сбросить поиск и фильтры</button>}
                        </div>}
                    </div>
                    {!loading && !error && result.totalPages > 1 && <nav className="studentDirectory__pagination" aria-label="Страницы каталога">
                        <button type="button" disabled={!page} onClick={() => { pageChange.current = true; setPage(page - 1); }}>Назад</button>
                        <span>{page + 1} / {result.totalPages}</span>
                        <button type="button" disabled={page + 1 >= result.totalPages} onClick={() => { pageChange.current = true; setPage(page + 1); }}>Далее</button>
                    </nav>}
                </section>
            </div>
        </main>
    );
}
