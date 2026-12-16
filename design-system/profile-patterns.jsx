import { Card, Panel } from './components.jsx';
import './profile-patterns.css';
import { Icon } from './icons/index.jsx';
import blueFolder from '../src/assets/folders/white_folder.png';
import yellowFolder from '../src/assets/folders/yellow_folder.png';
import greenFolder from '../src/assets/folders/green_folder.png';
import pinkFolder from '../src/assets/folders/pink_folder.png';

const folders = [
  { title: 'Behance', description: 'Дизайн-портфолио', href: 'https://www.behance.net/', image: blueFolder, height: 281 },
  { title: 'Telegram', description: 'Заметки о дизайне', href: 'https://telegram.org/', image: yellowFolder, height: 269 },
  { title: 'GitHub', description: 'Учебные проекты', href: 'https://github.com/', image: greenFolder, height: 269 },
  { title: 'Dribbble', description: 'Графика и иллюстрации', href: 'https://dribbble.com/', image: pinkFolder, height: 269 },
];

const entries = [
  {
    type: 'work', category: 'Опыт работы', title: 'Дизайнер интерфейсов',
    organization: 'Дизайн-студия', period: 'Июль 2025 — сейчас',
    subtitle: 'Интерфейсы кабинета и дизайн-система',
    href: folders[0].href, linkLabel: 'Ссылка на материалы',
    description: 'Проектирую интерфейсы кабинета, собираю интерактивные прототипы и готовлю компоненты к передаче в разработку.',
  },
  {
    type: 'project', category: 'Проект', title: 'Дизайн для студенческого медиа',
    organization: 'Учебная команда', period: '1 месяц',
    subtitle: 'Визуальный стиль и шаблоны для публикаций',
    href: folders[2].href, linkLabel: 'Материалы проекта',
    description: 'Разработала визуальный стиль канала и шаблоны для публикаций.',
  },
  {
    type: 'education', category: 'Среднее профессиональное', title: 'Графический дизайн',
    organization: 'Колледж Сингулярити', period: 'Окончание в 2028 году',
  },
  {
    type: 'course', category: 'Онлайн-курс', title: 'Дизайн интерфейсов',
    organization: 'Skypro', period: '9 месяцев',
    href: 'https://sky.pro/', linkLabel: 'Ссылка на организацию',
  },
];

export function PortfolioFolder({ title, description, href, image, height }) {
  return (
    <a className="ds-portfolio-folder" href={href}>
      <img src={image} alt="" width="420" height={height} />
      <span className="ds-portfolio-folder-label">
        <strong>{title}</strong>
        <span>{description}</span>
      </span>
    </a>
  );
}

export function ResumeEntry({ type, category, title, organization, period, subtitle, description, href, linkLabel }) {
  return (
    <Card variant="resume" className={`ds-card--resume-${type}`}>
      <p className="ds-resume-meta"><span>{organization}</span><span>{period}</span></p>
      <h5>{title}</h5>
      {description && (
        <details className="ds-resume-details">
          <summary>
            <span>{subtitle || 'Подробнее'}</span><Icon name="arrow_select" source="product" size={16} />
          </summary>
          <p>{description}</p>
        </details>
      )}
      {href && <a className="ds-resume-link" href={href}>{linkLabel}</a>}
      <span className="ds-resume-category">{category}</span>
    </Card>
  );
}

export function PortfolioGrid() {
  return (
    <div className="ds-folder-grid">
      {folders.map(folder => <PortfolioFolder key={folder.title} {...folder} />)}
    </div>
  );
}

export function ResumeEntries({ types }) {
  const visible = types ? entries.filter(entry => types.includes(entry.type)) : entries;
  return (
    <div className="ds-pairs ds-resume-entries">
      {visible.map(entry => <ResumeEntry key={entry.type} {...entry} />)}
    </div>
  );
}

export function StudentProfilePatterns() {
  return (
    <Panel title="Профиль студента" id="student-profile">
      <div className="ds-profile-patterns" data-role="student">
        <div className="ds-spec-group">
          <h4><Icon name="folder" source="product" size={16} />Портфолио</h4>
          <PortfolioGrid />
        </div>
        <div className="ds-spec-group">
          <h4><Icon name="exp" source="product" size={16} />Опыт и образование</h4>
          <ResumeEntries />
        </div>
      </div>
    </Panel>
  );
}
