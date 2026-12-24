import { useState } from 'react';
import { Panel } from './components.jsx';
import { DirectorySearch, EmptyState } from './list-patterns.jsx';
import { OfferCard } from './offer-card.jsx';

const examples = [
  { title: 'Аналитик данных', company: 'Пример компании', format: 'Вакансия', formatTone: 'vacancy', salary: '35 000 ₽/мес', specialities: 'Аналитик данных' },
  { title: 'Стажёр в продуктовую команду', format: 'Стажировка', formatTone: 'internship', specialities: 'Маркетинг, Дизайн' },
  { title: 'Сайт студенческого клуба', format: 'Проект на семестр', formatTone: 'project' },
  { title: 'Практикант в отдел разработки', format: 'Летняя практика', formatTone: 'practice' },
  { title: 'Помощник организатора', format: 'Другое' },
];

export function OfferCardDemo() {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const matches = examples.filter(item => `${item.title} ${item.format}`.toLocaleLowerCase('ru').includes(query.toLocaleLowerCase('ru')));

  return (
    <Panel title="Карточки предложений" id="offer-cards">
      <DirectorySearch label="Поиск по примерам" placeholder="Название или формат сотрудничества"
        value={search} onChange={setSearch} onSearch={setQuery} />
      {matches.length ? (
        <div className="ds-tile-grid">
          {matches.map(item => <OfferCard key={item.title} {...item} location="Чебоксары" workload="10–19 ч/нед" places="2 студента" />)}
        </div>
      ) : <EmptyState title="Ничего не найдено" />}
    </Panel>
  );
}
