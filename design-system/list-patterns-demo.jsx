import { useState } from 'react';
import { ActionMenu, EmptyState, ListCard, ListFilters, ListSort, ListTabs } from './list-patterns.jsx';
import { Button, Card, Panel, Status } from './components.jsx';
import { Icon } from './icons/index.jsx';

const tabs = [
  { id: 'requests', label: 'Заявки' },
  { id: 'responses', label: 'Все отклики', icon: <Icon name="request-inbox" source="product" />, count: 3 },
];
const filters = [
  { id: 'all', label: 'Все' },
  { id: 'open', label: 'Открытые' },
  { id: 'closed', label: 'Закрытые' },
  { id: 'draft', label: 'Черновики' },
];
const sortOptions = [
  { id: 'date', label: 'Сначала новые' },
  { id: 'count', label: 'По количеству откликов' },
];

export function ListPatternsDemo() {
  const [tab, setTab] = useState('requests');
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('date');
  const [archived, setArchived] = useState([]);
  const requests = [
    { title: 'Дизайнер интерфейсов', count: 1 },
    { title: 'Аналитик данных', count: 2 },
    { title: 'Веб-разработчик', count: 0, closed: true },
  ].filter(({ title, closed }) => !archived.includes(title)
    && (filter === 'all' || (closed ? filter === 'closed' : filter === 'open')));
  if (sort === 'count') requests.sort((a, b) => b.count - a.count);

  return (
    <Panel title="Вкладки и списки" id="list-patterns">
      <ListTabs id="showcase-list" label="Пример списка заявок" items={tabs} value={tab} onChange={setTab} />
      <div role="tabpanel" id="showcase-list-panel-requests" aria-labelledby="showcase-list-tab-requests" hidden={tab !== 'requests'}>
        <div className="ds-stack">
          <ListFilters value={filter} onChange={setFilter} label="Статус заявки" options={filters} />
          <ListSort value={sort} onChange={setSort} options={sortOptions} />
          {filter === 'draft' || !requests.length ? (
            <EmptyState title={filter === 'draft' ? 'Черновиков нет' : 'Заявки в архиве'}
              icon={<Icon name="draft" size={24} />}
              action={<Button variant="secondary" onClick={() => { setFilter('all'); setArchived([]); }}>Показать все</Button>} />
          ) : requests.map((request) => (
            <ListCard key={request.title} closed={request.closed}>
              <div className="ds-section-heading">
                <h4>{request.title}</h4>
                <ActionMenu label={`Действия с заявкой «${request.title}»`}>
                  {(close) => <button type="button" onClick={() => { close(); setArchived(current => [...current, request.title]); }}>В архив</button>}
                </ActionMenu>
              </div>
              <div><Status tone={request.closed ? 'neutral' : 'success'}>{request.closed ? 'Закрыта' : 'Открыта'}</Status></div>
            </ListCard>
          ))}
        </div>
      </div>
      <div role="tabpanel" id="showcase-list-panel-responses" aria-labelledby="showcase-list-tab-responses" hidden={tab !== 'responses'}>
        <Card>
          <h4>Отклики</h4>
          <p>Дизайнер интерфейсов · 1 отклик</p>
          <p>Аналитик данных · 2 отклика</p>
        </Card>
      </div>
    </Panel>
  );
}
