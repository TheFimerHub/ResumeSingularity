import { useCallback, useState } from 'react';
import { AlertDialog, BackNavigation, Button, Card, Choice, ConfirmDialog, Container, DialogExample, Field, MessageDialog, Panel, PromptDialog, RadioFields, Status, Stepper, Tag, TagSearch } from './components.jsx';
import { Toast } from './toast.jsx';
import { ListPatternsDemo } from './list-patterns-demo.jsx';
import { OfferCardDemo } from './offer-card-demo.jsx';
import { InvitationPreview } from './invitation-preview.jsx';
import { HeaderPatterns } from './header-pattern.jsx';
import { StudentProfilePatterns } from './profile-patterns.jsx';
import brandLogo from '../src/assets/logos/NewResumeLogo.svg';
import { Icon } from './icons/index.jsx';
import { lightBackgroundIcons, newIconNames, productIcons } from './icons/catalog.js';
import './tokens.css';
import './showcase.css';

const roles = { student: 'Студент', employer: 'Работодатель' };
const groups = [
  ['buttons', 'Кнопки'], ['fields', 'Поля'], ['choices', 'Выбор и шаги'], ['patterns', 'Карточки и статусы'], ['dialogs', 'Диалоговые окна'], ['response-dialog', 'Диалог отклика'], ['invitation-preview', 'Приглашение'], ['toasts', 'Уведомления'], ['list-patterns', 'Вкладки и списки'], ['offer-cards', 'Предложения'], ['header-pattern', 'Хэдер'], ['student-profile', 'Профиль студента'], ['icons', 'Иконки'],
];
const formats = [['', 'Не выбрано'], ['internship', 'Стажировка'], ['practice', 'Летняя практика'], ['project', 'Проект на семестр']];
const cities = [['', 'Выберите город'], ['cheboksary', 'Чебоксары'], ['kazan', 'Казань'], ['moscow', 'Москва']];
const steps = ['Кого вы ищете', 'Условия работы', 'Задачи и требования', 'Проверка'];
const swatches = [
  ['Фон страницы', 'surface-page'], ['Панель', 'surface-panel'], ['Приподнятая поверхность', 'surface-raised'],
  ['Пустое поле', 'surface-control'], ['Заполненное поле', 'surface-filled'], ['Граница поля', 'border-control'],
  ['Основной текст', 'text-primary'], ['Вторичный текст', 'text-secondary'],
  ['Недоступный текст', 'text-disabled'], ['Основное действие', 'action-primary'], ['Текст действия', 'text-on-primary'],
  ['Акцент роли', 'accent-solid'], ['Текст акцента', 'accent-text'], ['Подложка акцента', 'accent-subtle'],
  ['Успех', 'success-text'], ['Предупреждение', 'warning-text'], ['Ошибка', 'error-text'], ['Информация', 'info-text'],
];

function RoleSample({ role, onView, selected }) {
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
        <Button variant="secondary" aria-pressed={selected}
          aria-label={`Открыть компоненты: ${roles[role]}`} onClick={() => onView(role)}>
          К компонентам
        </Button>
      </div>
    </article>
  );
}

function ActionsDemo() {
  const [message, setMessage] = useState('');
  const examples = (
    <>
      <div><Button onClick={() => setMessage('Основная кнопка нажата')}>Продолжить</Button><p>Основная</p></div>
      <div><Button variant="secondary" onClick={() => setMessage('Дополнительная кнопка нажата')}>Сохранить</Button><p>Дополнительная</p></div>
      <div><Button variant="outline" onClick={() => setMessage('Черновик сохранён')}>Сохранить черновик</Button><p>Контурная</p></div>
      <div><Button variant="ghost" onClick={() => setMessage('Действие отменено')}>Отмена</Button><p>Текстовая</p></div>
      <div><BackNavigation onClick={() => setMessage('Возврат к списку заявок')}>К заявкам</BackNavigation><p>Возврат к списку</p></div>
    </>
  );
  const states = (
    <>
      <div><Button data-preview="hover" tabIndex={-1} aria-disabled="true">Продолжить</Button><p>Наведение</p></div>
      <div><Button data-preview="focus" tabIndex={-1} aria-disabled="true">Продолжить</Button><p>Фокус</p></div>
      <div><Button data-preview="pressed" tabIndex={-1} aria-disabled="true">Продолжить</Button><p>Нажатие</p></div>
      <div><Button disabled>Продолжить</Button><p>Недоступна</p></div>
      <div><Button busy>Сохраняем</Button><p>Загрузка</p></div>
    </>
  );
  return (
    <Panel title="Кнопки" id="buttons">
      <div className="ds-button-board">
        <div className="ds-spec-group"><h4>Варианты</h4><div className="ds-spec-grid">{examples}</div></div>
        <div className="ds-spec-group"><h4>Состояния основной кнопки</h4><div className="ds-spec-grid">{states}</div></div>
      </div>
      <output className="ds-feedback">{message}</output>
    </Panel>
  );
}

function FieldsDemo() {
  const [studentCount, setStudentCount] = useState('1');
  return (
    <Panel title="Поля ввода и списки" id="fields">
      <div className="ds-spec-grid ds-fields-grid">
        <Field label="Пустое" hint="Например, Анна" />
        <Field label="Заполненное" defaultValue="Анна" />
        <Field label="Фокус" data-preview="focus" />
        <Field label="Ошибка" type="email" defaultValue="anna@" error="Введите корректный адрес" />
        <Field label="Только чтение" type="email" value="anna@example.com" readOnly />
        <Field label="Почта аккаунта" type="email" value="anna@example.com" readOnly hint="Используется для входа"
          action={<Button variant="secondary">Изменить</Button>} />
        <Field label="Недоступно" placeholder="Должность" disabled />
        <Field label="Пароль" type="password" passwordToggle defaultValue="example-password" autoComplete="new-password" />
        <Field label="Telegram" prefix="@" hint="Имя пользователя без @" />
        <Field label="Задачи" rows={3} placeholder="Опишите задачи" required />
        <Field label="Сколько студентов нужно" type="number" min={1} step={1} value={studentCount}
          onChange={(event) => setStudentCount(event.target.value)} onStepValue={setStudentCount} />
        <Field label="Название заявки" help="По умолчанию используются выбранные специальности." />
        <Field label="Начало публикации" type="datetime-local" calendar />
      </div>
      <div className="ds-spec-group">
        <h4>Выпадающие списки</h4>
        <div className="ds-spec-grid ds-dropdown-grid">
          <Field label="Формат сотрудничества" options={formats} defaultValue="" />
          <Field label="Город · Выбран" options={cities} defaultValue="cheboksary" />
          <Field label="Город · Недоступен" options={cities} defaultValue="cheboksary" hint="Город задан в профиле" disabled />
        </div>
      </div>
    </Panel>
  );
}

function ChoicesDemo() {
  const names = ['Дизайн', 'Маркетинг', 'JavaScript', 'Figma'];
  const [tags, setTags] = useState(['Дизайн']);
  const [query, setQuery] = useState('');
  const [step, setStep] = useState(0);
  const [contract, setContract] = useState('labor');
  return (
    <Panel title="Выбор и навигация" id="choices">
      <div className="ds-pairs">
        <div className="ds-stack">
          <div className="ds-actions">
            <Choice defaultChecked>Стажировка</Choice>
            <Choice>Практика</Choice>
            <Choice disabled>Недоступно</Choice>
          </div>
          <div className="ds-actions">
            <Choice type="radio" name="contract" defaultChecked>Трудовой договор</Choice>
            <Choice type="radio" name="contract">Самозанятость</Choice>
          </div>
          <div className="ds-actions">
            <Choice switchStyle defaultChecked>Оплачивается</Choice>
            <Choice switchStyle>Удалённо</Choice>
            <Choice switchStyle disabled>Недоступно</Choice>
          </div>
        </div>
        <div className="ds-stack">
          <label htmlFor="showcase-tag-search">Навыки</label>
          <TagSearch id="showcase-tag-search" value={query}
            onChange={(event) => setQuery(event.target.value)} placeholder="Найти навык">
            {tags.map(name => <Tag key={name} onRemove={() => setTags(tags.filter(tag => tag !== name))}>{name}</Tag>)}
          </TagSearch>
          <div className="ds-actions">
            {names.filter(name => !tags.includes(name) && name.toLocaleLowerCase('ru').includes(query.toLocaleLowerCase('ru'))).map(name => (
              <Tag key={name} onClick={() => { setTags([...tags, name]); setQuery(''); }}>{name}</Tag>
            ))}
          </div>
        </div>
      </div>
      <RadioFields label="Оформление" name="contract-fields" value={contract} onChange={setContract}
        options={[['labor', 'Трудовой договор'], ['self-employed', 'Самозанятость / ИП'], ['other', 'Другое']]} />
      <RadioFields label="Предпочтительный способ связи" name="disabled-contact-demo" value="" disabled
        options={[["phone", "Телефон"], ["email", "Почта"], ["telegram", "Телеграм"]]} />
      <Stepper steps={steps} current={step} onChange={setStep} />
    </Panel>
  );
}

function ToastDemo() {
  const [notification, setNotification] = useState(null);
  const dismiss = useCallback(() => setNotification(null), []);

  return (
    <Panel title="Всплывающие уведомления" id="toasts">
      <p>Появляются внизу экрана после действия. Ошибки заполнения показываются у полей.</p>
      <div className="ds-actions">
        <Button variant="secondary" onClick={() => setNotification({ message: 'Заявка сохранена', tone: 'success' })}>
          Показать подтверждение
        </Button>
        <Button variant="secondary" onClick={() => setNotification({ message: 'Не удалось сохранить заявку', tone: 'error' })}>
          Показать ошибку
        </Button>
      </div>
      <Toast notification={notification} onDismiss={dismiss} />
    </Panel>
  );
}

function DialogVariantsDemo() {
  const [dialog, setDialog] = useState(null);
  const [value, setValue] = useState('Карьерный навигатор');
  const dismiss = () => setDialog(null);
  return (
    <Panel title="Диалоговые окна" id="dialogs">
      <div className="ds-actions">
        <Button variant="secondary" aria-haspopup="dialog" onClick={() => setDialog('confirm')}>Confirm · обычный</Button>
        <Button variant="secondary" aria-haspopup="dialog" onClick={() => setDialog('danger')}>Confirm · опасный</Button>
        <Button variant="secondary" aria-haspopup="dialog" onClick={() => setDialog('alert')}>Alert</Button>
        <Button variant="secondary" aria-haspopup="dialog" onClick={() => setDialog('prompt')}>Prompt · ввод</Button>
        <Button variant="secondary" aria-haspopup="dialog" onClick={() => setDialog('copy')}>Prompt · копирование</Button>
      </div>
      <ConfirmDialog open={dialog === 'confirm'} title="Закрыть заявку?" description="Набор студентов по заявке завершится."
        onDismiss={dismiss} onConfirm={dismiss} confirmLabel="Закрыть заявку" />
      <ConfirmDialog open={dialog === 'danger'} title="Удалить заявку?" description="Восстановить заявку из кабинета нельзя."
        onDismiss={dismiss} onConfirm={dismiss} confirmLabel="Удалить заявку" danger />
      <AlertDialog open={dialog === 'alert'} title="Аккаунт создан!" description="Профиль появится после модерации."
        onDismiss={dismiss} />
      <PromptDialog open={dialog === 'prompt'} title="Введите название" description="Укажите название для проекта."
        label="Название проекта" value={value} onChange={setValue} onDismiss={dismiss} onConfirm={dismiss} />
      <PromptDialog open={dialog === 'copy'} title="Поделиться резюме" description="Скопируйте ссылку на резюме."
        label="Ссылка на резюме" value="https://example.com/profile/student" readOnly onDismiss={dismiss} onConfirm={dismiss} confirmLabel="Копировать" />
    </Panel>
  );
}

function ResponseDialogDemo() {
  const [scenario, setScenario] = useState(null);
  const continuing = scenario === 'draft';
  const dismiss = () => setScenario(null);
  return (
    <Panel title="Отклик недоступен" id="response-dialog">
      <div className="ds-actions">
        <Button variant="secondary" aria-haspopup="dialog" onClick={() => setScenario('new')}>Без резюме</Button>
        <Button variant="secondary" aria-haspopup="dialog" onClick={() => setScenario('draft')}>С черновиком резюме</Button>
      </div>
      <MessageDialog open={Boolean(scenario)} title="Отклик недоступен" onDismiss={dismiss}
        description={continuing
          ? 'Закончите резюме и отправьте его на проверку. После одобрения вы сможете откликнуться.'
          : 'Создайте резюме и отправьте его на проверку. После одобрения вы сможете откликнуться.'}>
        <Button onClick={dismiss}>{continuing ? 'Продолжить резюме' : 'Создать резюме'}</Button>
      </MessageDialog>
    </Panel>
  );
}

function InvitationPreviewDemo() {
  const [open, setOpen] = useState(false);
  return (
    <Panel title="Приглашение к сотрудничеству" id="invitation-preview">
      <Button variant="secondary" aria-haspopup="dialog" onClick={() => setOpen(true)}>Сотрудничать</Button>
      <InvitationPreview open={open} recipient="Анна Волкова" project="Карьерный навигатор" onDismiss={() => setOpen(false)} />
    </Panel>
  );
}

function PatternsDemo() {
  return (
    <>
      <Panel title="Статусы и диалоги" id="patterns">
        <div className="ds-actions">
          <Status tone="draft">Черновик</Status>
          <Status tone="success">Подтверждена</Status>
          <Status tone="warning">Ждёт решения</Status>
          <Status tone="error">Не удалось сохранить</Status>
          <Status tone="info">На модерации</Status>
        </div>
        <DialogExample />
      </Panel>
      <Panel title="Карточки и контейнеры">
        <div className="ds-tile-grid">
          <Card>
            <div className="ds-card-head">
              <Icon name="partner-avatar" source="product" size={48} />
              <div><h4>Анна Павлова</h4><p>Работодатель · Чебоксары</p></div>
            </div>
            <p>Профиль работодателя</p>
          </Card>
          <Card variant="accent">
            <div className="ds-card-head"><Icon name="briefcase" /><h4>Дизайнер интерфейсов</h4></div>
            <p>Стажировка · Удалённо</p>
            <div className="ds-actions"><Tag>Figma</Tag><Tag>Дизайн</Tag></div>
          </Card>
          <Card variant="raised">
            <div className="ds-card-head"><Icon name="draft" /><h4>Заявка на стажировку</h4></div>
            <p>Обновлена сегодня</p>
            <div><Status>Черновик</Status></div>
          </Card>
        </div>
        <div className="ds-tile-grid">
          <Container><h4>Плоский</h4><p>Группирует поля или текст на общей поверхности.</p></Container>
          <Container variant="inset"><h4>Вложенный</h4><p>Отделяет настройки или дополнительную информацию внутри секции.</p></Container>
          <Container variant="raised"><h4>Приподнятый</h4><p>Выделяет самостоятельный блок среди соседних.</p></Container>
        </div>
      </Panel>
    </>
  );
}

function IconsDemo() {
  const groups = [
    { title: 'Новые иконки', source: 'new', names: newIconNames },
    { title: 'Иконки продукта', source: 'product', names: Object.keys(productIcons).sort() },
  ];
  return (
    <Panel title="Иконки" id="icons">
      {groups.map(({ title, source, names }) => (
        <div className="ds-spec-group" key={source}>
          <h4>{title}</h4>
          <ul className="ds-icons">
            {names.map(name => (
              <li key={name}>
                <span className="ds-icon-preview" data-light={source === 'product' && lightBackgroundIcons.has(name) || undefined}>
                  <Icon name={name} source={source} size={24} />
                </span>
                <code>{name}</code>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </Panel>
  );
}

export default function App() {
  const [role, setRole] = useState('employer');
  function showRole(nextRole) {
    setRole(nextRole);
    document.getElementById('components')?.scrollIntoView();
    document.getElementById('gallery-title')?.focus({ preventScroll: true });
  }
  return (
    <div className="ds" data-role={role}>
      <header className="ds-header">
        <div>
          <span className="ds-brand">
            <img src={brandLogo} width="46" height="18" alt="" />
            Сингулярити Резюме
          </span>
          <nav aria-label="Разделы дизайн-системы">
            <a href="#components">Компоненты</a>
            <a href="#foundations">Основы</a>
            <a href="?preview=resume">Резюме студента</a>
          </nav>
        </div>
      </header>
      <main>
        <section className="ds-intro">
          <h1>Дизайн-система</h1>
          <p>Кабинеты студента и работодателя используют общие компоненты с разными акцентами.</p>
          <div className="ds-pairs">
            {Object.keys(roles).map(item => <RoleSample key={item} role={item} onView={showRole} selected={role === item} />)}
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
          <nav className="ds-group-nav" aria-label="Группы компонентов">
            {groups.map(([id, title]) => <a key={id} href={`#${id}`}>{title}</a>)}
          </nav>
          <ActionsDemo />
          <FieldsDemo />
          <ChoicesDemo />
          <PatternsDemo />
          <DialogVariantsDemo />
          <ResponseDialogDemo />
          <InvitationPreviewDemo />
          <ToastDemo />
          <ListPatternsDemo />
          <OfferCardDemo />
          <HeaderPatterns />
          <StudentProfilePatterns />
          <IconsDemo />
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
            <p className="ds-note">Фон, текст, действия и обратная связь используют токены по назначению. Розовый и синий акценты переключаются по роли. Цвета статусов общие.</p>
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
                <dt>Основная кнопка</dt><dd>46 px высота · 32 px по бокам</dd>
                <dt>Поля</dt><dd>44 px</dd>
                <dt>Радиусы поля, кнопки и панели</dt><dd>8, 12, 24 px</dd>
              </dl>
            </div>
          </Panel>
        </section>
      </main>
    </div>
  );
}
