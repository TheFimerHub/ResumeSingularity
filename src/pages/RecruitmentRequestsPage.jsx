import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../design-system/components.jsx';
import { DirectorySearch, EmptyState, FilterChoice, ViewSwitcher } from '../../design-system/list-patterns.jsx';
import { OfferCard } from '../../design-system/offer-card.jsx';
import { Icon } from '../../design-system/icons/index.jsx';
import Header from '../components/header/Header.jsx';
import { useSession } from '../components/auth/sessionContext.js';
import CatalogPicker from '../components/catalogPicker/CatalogPicker.jsx';
import { useCatalog } from '../components/catalogPicker/useCatalog.js';
import RecruiterRequestsPage from '../components/recruitment/requests/RecruiterRequestsPage.jsx';
import { requestTitle, studentsText } from '../components/recruitment/requests/requestUtils.js';
import { filterRecruitmentRequests, listCatalogCities } from '../services/recruitmentApi.js';
import { getAllSkills, getAllSpecialities } from '../services/studentApi.js';
import { catalogSearchTerms, matchesCatalogSearch } from '../utils/catalogSearch.js';
import { COOPERATION_FORMAT, WEEKLY_LOAD, namesById } from './catalogFormat.js';
import filterIcon from '../assets/icons/filterIcon.svg';
import '../components/studentDirectory/studentDirectory.css';

const PAGE_SIZE = 12;
const loadSkills = () => getAllSkills({ throwOnError: true });
const VIEW_OPTIONS = [
    { id: 'list', label: 'Список', icon: 'view-list' },
    { id: 'grid', label: 'Сетка', icon: 'view-grid' },
];
const FORMAT_TONES = {
    SEMESTER_PROJECT: 'project', SUMMER_PRACTICE: 'practice', INTERNSHIP: 'internship', VACANCY: 'vacancy',
};
const salaryFormat = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 });

async function loadOffers(signal) {
    const rows = new Map();
    for (let page = 0; ; page += 1) {
        const result = await filterRecruitmentRequests({ status: 'OPEN', page, size: 100, signal });
        for (const row of result.data) {
            if (row?.status === 'OPEN' && row.id != null && row.id !== '') rows.set(String(row.id), row);
        }
        if (!result.data.length || page + 1 >= result.totalPages) return [...rows.values()];
    }
}

function StudentOfferCard({ offer, title, cities, specialities }) {
    const salary = offer.paid === true
        ? (Number(offer.salary) > 0 ? `${salaryFormat.format(Number(offer.salary))}/мес` : 'С оплатой')
        : undefined;

    return (
        <OfferCard as={Link} to={`/recruitment-requests/${encodeURIComponent(String(offer.id))}`}
            title={title} format={COOPERATION_FORMAT[offer.cooperationFormat]} formatTone={FORMAT_TONES[offer.cooperationFormat]}
            salary={salary} description={offer.tasks?.trim()} specialities={specialities === '—' ? undefined : specialities}
            location={cities === '—' ? undefined : cities} workload={WEEKLY_LOAD[offer.weeklyLoad]} places={studentsText(offer)} />
    );
}

function StudentRequestsPage() {
    const [offers, setOffers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [retry, setRetry] = useState(0);
    const [search, setSearch] = useState('');
    const [query, setQuery] = useState('');
    const [formats, setFormats] = useState([]);
    const [cityIds, setCityIds] = useState([]);
    const [view, setView] = useState('list');
    const [page, setPage] = useState(0);
    const [filtersOpen, setFiltersOpen] = useState(() => !window.matchMedia('(max-width: 700px)').matches);
    const resultsHeading = useRef(null);
    const specialities = useCatalog(getAllSpecialities);
    const cities = useCatalog(listCatalogCities);
    const skills = useCatalog(loadSkills);

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        setLoading(true);
        setError(false);
        loadOffers(signal)
            .then(rows => { if (!signal.aborted) setOffers(rows); })
            .catch(() => { if (!signal.aborted) setError(true); })
            .finally(() => { if (!signal.aborted) setLoading(false); });
        return () => controller.abort();
    }, [retry]);

    const hasFilters = Boolean(query || formats.length || cityIds.length);
    const searchTerms = catalogSearchTerms(query);
    const availableCities = new Set(offers.flatMap(offer => (offer.cityIds ?? []).map(Number)));
    const cityCatalog = { ...cities, items: cities.items.filter(city => availableCities.has(city.id)) };
    const filtered = offers.flatMap(offer => {
        if (formats.length && !formats.includes(offer.cooperationFormat)) return [];
        if (cityIds.length && !(offer.cityIds ?? []).some(id => cityIds.includes(Number(id)))) return [];
        const title = requestTitle(offer, specialities.items);
        const specialityNames = namesById(offer.specialityIds, specialities.items);
        const cityNames = namesById(offer.cityIds, cities.items);
        if (searchTerms.length && !matchesCatalogSearch(searchTerms, [
            title, offer.tasks, offer.qualificationRequirements, offer.workConditions, offer.extraInfo, offer.scheduleNote,
            specialityNames, cityNames, COOPERATION_FORMAT[offer.cooperationFormat], namesById(offer.skillIds, skills.items),
        ])) return [];
        return [{ offer, title, specialities: specialityNames, cities: cityNames }];
    });
    const pages = Math.ceil(filtered.length / PAGE_SIZE);
    const currentPage = Math.min(page, Math.max(0, pages - 1));
    const visible = filtered.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);

    function reset() {
        setSearch('');
        setQuery('');
        setFormats([]);
        setCityIds([]);
        setPage(0);
    }

    function goToPage(next) {
        setPage(next);
        resultsHeading.current?.focus();
        resultsHeading.current?.scrollIntoView({ block: 'start' });
    }

    return (
        <div className="studentsDirectoryPage" data-ds-theme data-role="student">
            <Header />
            <main className="studentDirectory">
                <header className="studentDirectory__heading"><h1>Предложения</h1></header>
                <div className="studentDirectory__layout" data-filters-open={filtersOpen}>
                    <aside className="studentDirectory__filters">
                        <details open={filtersOpen} onToggle={event => setFiltersOpen(event.currentTarget.open)}>
                            <summary className="ds-directory-filter-title" data-active={hasFilters || undefined}>
                                <img src={filterIcon} width={18} height={18} alt="" />Фильтры
                                <span className="studentDirectory__chevron" aria-hidden="true" />
                            </summary>
                            <div className="studentDirectory__filterBody">
                                <fieldset className="studentDirectory__filterGroup">
                                    <legend>Формат сотрудничества</legend>
                                    <div className="studentDirectory__options">
                                        {Object.entries(COOPERATION_FORMAT).map(([id, label]) => (
                                            <FilterChoice key={id} checked={formats.includes(id)} onChange={event => {
                                                const checked = event.target.checked;
                                                setFormats(previous => checked ? [...previous, id] : previous.filter(value => value !== id));
                                                setPage(0);
                                            }}>{label}</FilterChoice>
                                        ))}
                                    </div>
                                </fieldset>
                                <CatalogPicker id="offers-city" label="Город" placeholder="Поиск города"
                                    catalog={cityCatalog} selected={cityIds} onChange={ids => { setCityIds(ids); setPage(0); }} />
                                {hasFilters && <Button variant="ghost" className="studentDirectory__textButton" onClick={reset}>Сбросить фильтры</Button>}
                                <Button className="studentDirectory__showResults" onClick={() => {
                                    setFiltersOpen(false);
                                    requestAnimationFrame(() => resultsHeading.current?.focus());
                                }}>К результатам</Button>
                            </div>
                        </details>
                    </aside>
                    <DirectorySearch className="studentDirectory__search" label="Поиск предложений"
                        placeholder="Поиск по названию, описанию или навыкам" value={search} onChange={setSearch}
                        onSearch={value => { setQuery(value); setPage(0); }} />
                    <section className="studentDirectory__results" aria-labelledby="student-offers-results">
                        <div className="studentDirectory__resultHeading">
                            <h2 id="student-offers-results" ref={resultsHeading} tabIndex={-1} aria-live="polite">
                                {loading ? 'Загружаем предложения…' : error ? 'Каталог недоступен' : `Найдено предложений — ${filtered.length}`}
                            </h2>
                            <ViewSwitcher label="Вид предложений" options={VIEW_OPTIONS} value={view} onChange={setView} />
                        </div>
                        <div aria-busy={loading}>
                            {loading ? <div className="studentDirectory__cards" data-view={view} aria-hidden="true">
                                {[1, 2, 3].map(id => <div key={id} className="studentDirectory__skeleton" />)}
                            </div> : error ? <div role="alert">
                                <EmptyState title="Не удалось загрузить предложения"
                                    action={<Button variant="outline" onClick={() => setRetry(value => value + 1)}>Повторить</Button>} />
                            </div> : visible.length ? (
                                <div className="studentDirectory__cards" data-view={view}>
                                    {visible.map(card => <StudentOfferCard key={card.offer.id} {...card} />)}
                                </div>
                            ) : <EmptyState title={hasFilters ? 'Ничего не найдено' : 'Пока нет открытых предложений'}
                                icon={<Icon name="request-inbox" source="product" size={24} />}
                                action={hasFilters && <Button variant="outline" onClick={reset}>Сбросить поиск и фильтры</Button>} />}
                        </div>
                        {!loading && !error && pages > 1 && <nav className="studentDirectory__pagination" aria-label="Страницы предложений">
                            <Button variant="outline" disabled={!currentPage} onClick={() => goToPage(currentPage - 1)}>Назад</Button>
                            <span>{currentPage + 1} / {pages}</span>
                            <Button variant="outline" disabled={currentPage + 1 >= pages} onClick={() => goToPage(currentPage + 1)}>Далее</Button>
                        </nav>}
                    </section>
                </div>
            </main>
        </div>
    );
}

export default function RecruitmentRequestsPage() {
    const { role } = useSession();
    return role === 'RECRUITER' ? <RecruiterRequestsPage /> : <StudentRequestsPage />;
}
