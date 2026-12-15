import { useState } from 'react';
import { Button, Choice, DialogExample, Field, Panel, Status, Stepper, Tag } from './components.jsx';
import brandLogo from '../src/assets/logos/NewResumeLogo.svg';
import './showcase.css';
import './showcase-v2.css';

const roles = { student: 'Студент', employer: 'Работодатель' };
const groups = [
  ['buttons', 'Кнопки'], ['fields', 'Поля и dropdown'], ['choices', 'Выбор и шаги'], ['patterns', 'Статусы и карточки'],
];
const formats = [['', 'Не выбрано'], ['internship', 'Стажировка'], ['practice', 'Летняя практика'], ['project', 'Проект на семестр']];
const cities = [['', 'Выберите город'], ['cheboksary', 'Чебоксары'], ['kazan', 'Казань'], ['moscow', 'Москва']];
const steps = ['Кого вы ищете', 'Условия работы', 'Задачи и требования', 'Проверка'];
const swatches = [
  ['Фон', 'surface-page'], ['Панель', 'surface-panel'], ['Поле', 'surface-control'], ['Граница поля', 'border-control'],
  ['Основной текст', 'text-primary'], ['Вторичный текст', 'text-secondary'],
  ['Акцент', 'accent-solid'], ['Текст акцента', 'accent-text'], ['Подложка акцента', 'accent-subtle'],
  ['Успех', 'success-text'], ['Ожидание', 'warning-text'], ['Ошибка', 'error-text'],
];

function RoleSample({ role, onView, selected, refined }) {
  const student = role === 'student';
  return (
    <article data-role={role} className="ds-role-sample">
      <header>
        <h2>{roles[role]}</h2>
        <span className="ds-role-dot" aria-hidden="true" />
      </header>
      <Field label={student ? 'Город' : 'Формат сотрудничества'} options={student ? cities : formats}
        defaultValue={student ? 'cheboksary' : 'internship'} />
      <div className="ds-actions ds-sample-actions">
        <Choice switchStyle defaultChecked>{student ? 'Резюме видно' : 'Оплачивается'}</Choice>
        <Button variant={refined ? 'secondary' : 'primary'} aria-pressed={refined ? selected : undefined}
          aria-label={refined ? `Открыть компоненты: ${roles[role]}` : undefined} onClick={() => onView(role)}>
          {refined ? 'К компонентам' : 'Смотреть компоненты'}
        </Button>
      </div>
    </article>
  );
}

function ActionsDemo({ refined }) {
  const [message, setMessage] = useState('');
  const examples = (
    <>
      <div><Button onClick={() => setMessage('Основная кнопка нажата')}>Продолжить</Button><p>Основная</p></div>
      <div><Button variant="secondary" onClick={() => setMessage('Дополнительная кнопка нажата')}>Сохранить</Button><p>Дополнительная</p></div>
      <div><Button variant="ghost" onClick={() => setMessage('Кнопка «Назад» нажата')}>Назад</Button><p>Текстовая</p></div>
    </>
  );
  const states = (
    <>
      <div><Button data-preview="hover" tabIndex={refined ? -1 : undefined} aria-disabled={refined || undefined}>Продолжить</Button><p>Наведение</p></div>
      <div><Button data-preview="focus" tabIndex={refined ? -1 : undefined} aria-disabled={refined || undefined}>Продолжить</Button><p>Фокус</p></div>
      <div><Button data-preview="pressed" tabIndex={refined ? -1 : undefined} aria-disabled={refined || undefined}>Продолжить</Button><p>Нажатие</p></div>
      <div><Button disabled>Продолжить</Button><p>Недоступна</p></div>
      <div><Button busy>Сохраняем</Button><p>Загрузка</p></div>
    </>
  );
  return (
    <Panel title="Кнопки" id="buttons">
      {refined ? (
        <div className="ds-button-board">
          <div className="ds-spec-group"><h4>Варианты</h4><div className="ds-spec-grid">{examples}</div></div>
          <div className="ds-spec-group"><h4>Состояния основной кнопки</h4><div className="ds-spec-grid">{states}</div></div>
        </div>
      ) : <div className="ds-spec-grid">{examples}{states}</div>}
      <output className="ds-feedback">{message}</output>
    </Panel>
  );
}

function FieldsDemo({ refined }) {
  return (
    <Panel title="Поля и dropdown" id="fields">
      <div className="ds-spec-grid ds-fields-grid">
        <Field label="Пустое" placeholder="Например, Анна" />
        <Field label="Заполненное" defaultValue="Анна" />
        <Field label="Фокус" placeholder="Введите имя" data-preview="focus" />
        <Field label="Ошибка" type="email" defaultValue="anna@" error="Введите корректный адрес" />
        <Field label="Только чтение" type="email" value="anna@example.com" readOnly />
        <Field label="Недоступно" placeholder="Должность" disabled />
        <Field label="Telegram" prefix="@" placeholder="Имя пользователя" />
        {!refined && <Field label="Формат сотрудничества" options={formats} defaultValue="" />}
      </div>
      {refined && (
        <div className="ds-spec-group">
          <h4>Dropdown</h4>
          <div className="ds-spec-grid ds-dropdown-grid">
            <Field label="Формат сотрудничества" options={formats} defaultValue="" />
            <Field label="Город · Выбран" options={cities} defaultValue="cheboksary" />
            <Field label="Город · Недоступен" options={cities} defaultValue="" disabled />
          </div>
        </div>
      )}
    </Panel>
  );
}

function ChoicesDemo() {
  const names = ['Дизайн', 'Маркетинг', 'JavaScript', 'Figma'];
  const [tags, setTags] = useState(['Дизайн']);
  const [query, setQuery] = useState('');
  const [step, setStep] = useState(0);
  return (
    <Panel title="Выбор и навигация" id="choices">
      <div className="ds-pairs">
        <div className="ds-stack">
          <div className="ds-actions">
            <Choice defaultChecked>Стажировка</Choice>
            <Choice disabled>Недоступно</Choice>
          </div>
          <div className="ds-actions">
            <Choice type="radio" name="contract" defaultChecked>Трудовой договор</Choice>
            <Choice type="radio" name="contract">Самозанятость</Choice>
          </div>
          <Choice switchStyle defaultChecked>Оплачивается</Choice>
        </div>
        <div className="ds-stack">
          <Field label="Специальности и навыки" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Поиск" />
          <div className="ds-actions">
            {tags.map(name => <Tag key={name} onRemove={() => setTags(tags.filter(tag => tag !== name))}>{name}</Tag>)}
          </div>
          <div className="ds-actions">
            {names.filter(name => !tags.includes(name) && name.toLocaleLowerCase('ru').includes(query.toLocaleLowerCase('ru'))).map(name => (
              <Tag key={name} onClick={() => { setTags([...tags, name]); setQuery(''); }}>{name}</Tag>
            ))}
          </div>
        </div>
      </div>
      <Stepper steps={steps} current={step} onChange={setStep} />
    </Panel>
  );
}

function PatternsDemo() {
  return (
    <Panel title="Статусы, карточки и диалоги" id="patterns">
      <div className="ds-actions">
        <Status tone="neutral">Черновик</Status>
        <Status tone="success">Подтверждена</Status>
        <Status tone="warning">Ждёт решения</Status>
        <Status tone="error">Не удалось сохранить</Status>
      </div>
      <div className="ds-pairs">
        <article className="ds-card">
          <div className="ds-card-head"><span className="ds-avatar" aria-hidden="true">АП</span><div><h3>Анна Павлова</h3><span>Чебоксары</span></div></div>
          <p>Карточка работодателя</p>
        </article>
        <article className="ds-card">
          <h3>Дизайнер интерфейсов</h3>
          <p>Стажировка · Удалённо</p>
          <div className="ds-actions"><Tag>Figma</Tag><Tag>Дизайн</Tag></div>
        </article>
      </div>
      <DialogExample />
    </Panel>
  );
}

export default function App() {
  const version = new URLSearchParams(location.search).get('v') === '1' ? '1' : '2';
  const refined = version === '2';
  const [role, setRole] = useState('employer');
  const versionLink = (next) => `?v=${next}`;
  function showRole(nextRole) {
    setRole(nextRole);
    document.getElementById('components')?.scrollIntoView();
    document.getElementById('gallery-title')?.focus({ preventScroll: true });
  }
  return (
    <div className="ds" data-role={role} data-version={version}>
      <header className="ds-header">
        <div>
          <span className="ds-brand">
            {refined && <img src={brandLogo} width="46" height="18" alt="" />}
            Сингулярити Резюме
          </span>
          <nav aria-label="Разделы дизайн-системы">
            <a href="#components">Компоненты</a>
            <a href="#foundations">Основы</a>
          </nav>
          <nav className="ds-versions" aria-label="Версии витрины">
            <a href={versionLink('1')} data-version-link="one" aria-current={!refined ? 'page' : undefined} aria-label="V1 · исходная версия">V1</a>
            <a href={versionLink('2')} data-version-link="two" aria-current={refined ? 'page' : undefined} aria-label="V2 · обновлённая версия">V2</a>
          </nav>
        </div>
      </header>
      <main>
        <section className="ds-intro">
          <h1>Дизайн-система</h1>
          <p>{refined
            ? 'Кабинеты студента и работодателя используют общие компоненты с разными акцентами.'
            : 'Общие компоненты на основе формы заявки и настроек аккаунта. Две роли отличаются акцентом.'}</p>
          <div className="ds-pairs">
            {Object.keys(roles).map(item => <RoleSample key={item} role={item} onView={showRole} selected={role === item} refined={refined} />)}
          </div>
        </section>
        <section className="ds-gallery" id="components" aria-labelledby="gallery-title">
          <header className="ds-section-heading">
            <h2 id="gallery-title" tabIndex={-1}>Компоненты</h2>
            <fieldset className="ds-role-picker">
              <legend className="ds-visually-hidden">Акцент компонентов</legend>
              {Object.entries(roles).map(([item, title]) => (
                <label key={item}>
                  <input id={item} type="radio" name="theme" checked={role === item} onChange={() => setRole(item)} />
                  <span>{title}</span>
                </label>
              ))}
            </fieldset>
          </header>
          {refined && (
            <nav className="ds-group-nav" aria-label="Группы компонентов">
              {groups.map(([id, title]) => <a key={id} href={`#${id}`}>{title}</a>)}
            </nav>
          )}
          <ActionsDemo refined={refined} />
          <FieldsDemo refined={refined} />
          <ChoicesDemo />
          <PatternsDemo />
        </section>
        <section id="foundations" className="ds-gallery" aria-labelledby="foundations-title">
          <h2 id="foundations-title">Основы</h2>
          <Panel title="Цвета по назначению">
            <div className="ds-swatches">
              {swatches.map(([label, token]) => (
                <div className="ds-swatch" key={token}>
                  <span style={{ backgroundColor: `var(--ds-${token})` }} />
                  <div>{label}<code>{token}</code></div>
                </div>
              ))}
            </div>
            <p className="ds-note">Белый для основного действия. Акцент роли для выбора, фокуса и прогресса. Цвета статусов одинаковы для обеих ролей.</p>
          </Panel>
          <Panel title="Типографика и размеры">
            <div className="ds-pairs">
              <div className="ds-type">
                <span>Заголовок страницы</span><code>32 / 40</code>
                <span>Заголовок раздела</span><code>20 / 28</code>
                <span>Текст и элементы управления</span><code>14 / 20</code>
              </div>
              <dl className="ds-size-list">
                <dt>Базовые отступы</dt><dd>4, 8, 12, 16, 24, 32 px</dd>
                <dt>Высота основных контролов</dt><dd>44 px</dd>
                <dt>Радиусы поля, кнопки и панели</dt><dd>8, 12, 24 px</dd>
              </dl>
            </div>
          </Panel>
        </section>
      </main>
    </div>
  );
}
