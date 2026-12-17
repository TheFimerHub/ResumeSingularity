import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, Choice, Tag } from '../../design-system/components.jsx';
import { DirectorySearch, EmptyState, ListSort } from '../../design-system/list-patterns.jsx';
import filterIcon from '../assets/icons/filterIcon.svg';
import studentsIcon from '../assets/project-catalog/students.png';
import titleIcon from '../assets/project-catalog/title.png';
import { filterProjects } from '../services/projectsApi.js';
import {
    projectCategories, projectCityLabel, projectImageSrc, projectSkillLabels, projectTagLabels,
    projectSearchFields, projectTagOptions, sortedImages, studentCountLabel,
} from './catalogFormat.js';
import { catalogSearchTerms, matchesCatalogSearch } from '../utils/catalogSearch.js';
import { ProjectCategory } from './projectPresentation.jsx';
import Header from '../components/header/Header.jsx';
import { demoProjects } from './demoProjects.js';
import './catalog.css';
import './projects.css';

const sortOptions = [
    { id: 'default', label: 'По умолчанию' },
    { id: 'newest', label: 'Сначала новые' },
    { id: 'city', label: 'По городу' },
    { id: 'tags', label: 'По тегам' },
];
const emptyFilters = { categories: [], tags: [] };
const collator = new Intl.Collator('ru', { sensitivity: 'base', numeric: true });

function compareLabels(first, second) {
    if (!first || !second) return Number(!first) - Number(!second);
    return collator.compare(first, second);
}

function publicationTime(project) {
    return Date.parse(project.publishedFrom) || 0;
}

function ProjectCard({ project, city, tags, demo }) {
    const cover = sortedImages(project.images).map(projectImageSrc).find(Boolean);
    const skills = projectSkillLabels(project);
    const previewCount = project.previewSkillCount ?? 6;
    const extraSkills = skills.slice(previewCount);
    const studentCount = project.studentCount ?? (project.students?.data ?? project.students)?.length;
    const path = `/projects/${encodeURIComponent(project.id)}${demo ? '?demo=1' : ''}`;

    return (
        <Card className="project-catalog__card">
            <Link className="project-catalog__cardLink" to={path}>
                <div className="project-catalog__cover">
                    {cover && (
                        <img src={cover} alt="" width="392" height="199" loading="lazy"
                            onError={(event) => { event.currentTarget.dataset.broken = 'true'; }} />
                    )}
                </div>
                <div className="project-catalog__cardBody">
                    <div className="project-catalog__meta">
                        {project.section && <ProjectCategory>{project.section}</ProjectCategory>}
                        {tags.map((tag) => <ProjectCategory key={tag}>{tag}</ProjectCategory>)}
                        {city && <span className="project-category">{city}</span>}
                        {Number.isInteger(studentCount) && studentCount > 0 && (
                            <span className="project-category">
                                <img src={studentsIcon} width="16" height="16" alt="" />
                                {studentCountLabel(studentCount)}
                            </span>
                        )}
                    </div>
                    <h2>{project.title || 'Без названия'}</h2>
                    {project.summary && <p className="project-catalog__summary">{project.summary}</p>}
                    {skills.length > 0 && (
                        <div className="project-skills">
                            {skills.slice(0, previewCount).map((skill) => <Tag key={skill}>{skill}</Tag>)}
                            {extraSkills.length > 0 && (
                                <span className="project-catalog__extra" title={extraSkills.join(', ')}
                                    aria-label={`Другие навыки: ${extraSkills.join(', ')}`}>+{extraSkills.length}</span>
                            )}
                        </div>
                    )}
                </div>
            </Link>
        </Card>
    );
}

const ProjectsPage = ({ demo = false }) => {
    const [rows, setRows] = useState([]);
    const [query, setQuery] = useState('');
    const [sort, setSort] = useState('default');
    const [selected, setSelected] = useState(emptyFilters);
    const [filtersOpen, setFiltersOpen] = useState(() => window.innerWidth > 700);
    const resultsHeading = useRef(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const generation = useRef(0);

    const load = useCallback(async () => {
        const token = ++generation.current;
        setLoading(true);
        setError('');
        try {
            const list = demo ? demoProjects : await filterProjects();
            if (generation.current === token) setRows(list);
        } catch (err) {
            if (generation.current === token) {
                setRows([]);
                setError(err.message || 'Не удалось загрузить проекты');
            }
        } finally {
            if (generation.current === token) setLoading(false);
        }
    }, [demo]);

    useEffect(() => {
        load();
        return () => { generation.current += 1; };
    }, [load]);

    const search = catalogSearchTerms(query);
    const projects = rows.map((project) => ({ project, city: projectCityLabel(project), tags: projectTagLabels(project) }));
    const categories = [...new Set([
        ...(demo ? projectCategories : []),
        ...rows.map(({ section }) => section).filter(Boolean),
    ])];
    const tagOptions = [...new Set([
        ...(demo ? projectTagOptions : []),
        ...projects.flatMap(({ tags }) => tags),
    ])];
    const groups = [
        { id: 'categories', label: 'Категории', options: categories },
        { id: 'tags', label: 'Теги', options: tagOptions },
    ].filter(({ options }) => options.length > 0);
    const activeCategories = selected.categories.filter((item) => categories.includes(item));
    const activeTags = selected.tags.filter((item) => tagOptions.includes(item));
    const active = [
        ...activeCategories.map((item) => ({ group: 'categories', item })),
        ...activeTags.map((item) => ({ group: 'tags', item })),
    ];
    const sortAvailable = {
        default: true,
        newest: rows.some(({ publishedFrom }) => Number.isFinite(Date.parse(publishedFrom))),
        city: projects.some(({ city }) => Boolean(city)),
        tags: projects.some(({ tags }) => tags.length > 0),
    };
    const availableSortOptions = sortOptions.filter(({ id }) => sortAvailable[id]);
    const activeSort = sortAvailable[sort] ? sort : 'default';
    const isFiltered = active.length > 0 || search.length > 0;

    function toggleFilter(group, value) {
        setSelected((previous) => ({
            ...previous,
            [group]: previous[group].includes(value)
                ? previous[group].filter((item) => item !== value)
                : [...previous[group], value],
        }));
    }

    function resetFilters() {
        setQuery('');
        setSelected(emptyFilters);
    }

    function focusResults() {
        resultsHeading.current?.focus({ preventScroll: true });
        resultsHeading.current?.scrollIntoView({ block: 'nearest' });
    }
    const visible = projects.filter(({ project, city, tags }) => {
        if (activeCategories.length && !activeCategories.includes(project.section)) return false;
        if (activeTags.length && !tags.some((tag) => activeTags.includes(tag))) return false;
        return matchesCatalogSearch(search, projectSearchFields(project, { city, tags }));
    });
    if (activeSort === 'newest') visible.sort((a, b) => publicationTime(b.project) - publicationTime(a.project));
    if (activeSort === 'city') visible.sort((a, b) => compareLabels(a.city, b.city));
    if (activeSort === 'tags') {
        const tagKeys = new Map(visible.map(({ project, tags }) => [project, [...tags].sort(collator.compare).join(', ')]));
        visible.sort((a, b) => compareLabels(tagKeys.get(a.project), tagKeys.get(b.project)));
    }

    return (
        <div className="catalog project-catalog" data-ds-theme data-role="employer">
            <Header demoEmployer={demo} />
            <main className="project-catalog__main">
                <h1 className="project-catalog__title">Проекты студентов <img src={titleIcon} width="40" height="39" alt="" /></h1>
                <div className="project-catalog__layout" data-filters={groups.length > 0}>
                    {groups.length > 0 && <aside className="project-catalog__filters">
                        <details open={filtersOpen} onToggle={(event) => setFiltersOpen(event.currentTarget.open)}>
                            <summary className="ds-directory-filter-title" data-active={isFiltered || undefined}>
                                <img src={filterIcon} width="18" height="18" alt="" />
                                Фильтры{active.length > 0 && ` · ${active.length}`}
                                <span className="project-catalog__chevron" aria-hidden="true" />
                            </summary>
                            <div className="project-catalog__filterBody">
                                {groups.map(({ id, label, options }) => (
                                    <fieldset key={id}>
                                        <legend>{label}</legend>
                                        {options.map((item) => (
                                            <Choice key={item} checked={selected[id].includes(item)} onChange={() => toggleFilter(id, item)}>
                                                <ProjectCategory>{item}</ProjectCategory>
                                            </Choice>
                                        ))}
                                    </fieldset>
                                ))}
                                {isFiltered && <Button variant="ghost" onClick={resetFilters}>Сбросить фильтры</Button>}
                                <Button className="project-catalog__showResults" onClick={() => {
                                    setFiltersOpen(false);
                                    requestAnimationFrame(focusResults);
                                }}>К результатам</Button>
                            </div>
                        </details>
                    </aside>}

                    <section className="project-catalog__results" aria-labelledby="project-results-heading">
                        <DirectorySearch className="project-catalog__search" label="Поиск проектов"
                            placeholder="Поиск по имени, описанию или навыкам" value={query}
                            onChange={setQuery} onSearch={focusResults} />
                        {active.length > 0 && (
                            <div className="project-catalog__active" aria-label="Выбранные фильтры">
                                {active.map(({ group, item }) => (
                                    <Tag key={`${group}:${item}`} onRemove={() => toggleFilter(group, item)}>{item}</Tag>
                                ))}
                            </div>
                        )}

                        <div className="project-catalog__resultHeading">
                            <h2 id="project-results-heading" ref={resultsHeading} tabIndex={-1} aria-live="polite">
                                {loading ? 'Загрузка проектов…' : error ? 'Каталог недоступен' : `Найдено проектов — ${visible.length}`}
                            </h2>
                            {availableSortOptions.length > 1 && (
                                <ListSort label="Порядок проектов" options={availableSortOptions}
                                    value={activeSort} onChange={setSort} />
                            )}
                        </div>
                        {error && (
                            <div className="catalog__errorState">
                                <p className="catalog__error" role="alert">{error}</p>
                                <Button variant="ghost" onClick={load}>Повторить</Button>
                            </div>
                        )}
                        {!loading && !error && visible.length === 0 && (
                            <EmptyState title={isFiltered ? 'Проекты не найдены' : 'Пока нет проектов'}
                                action={isFiltered && <Button variant="ghost" onClick={resetFilters}>Сбросить поиск и фильтры</Button>} />
                        )}
                        {visible.length > 0 && (
                            <div className="project-catalog__grid">
                                {visible.map(({ project, city, tags }) => (
                                    <ProjectCard key={project.id} project={project} city={city} tags={tags} demo={demo} />
                                ))}
                            </div>
                        )}
                    </section>
                </div>
            </main>
        </div>
    );
};

export default ProjectsPage;
