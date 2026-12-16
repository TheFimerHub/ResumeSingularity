import { useRef, useState } from 'react';
import { Button, Card, Field, Status, Tag } from './components.jsx';
import { HeaderExample } from './header-pattern.jsx';
import { Icon } from './icons/index.jsx';
import { PortfolioGrid, ResumeEntries } from './profile-patterns.jsx';
import portrait from '../src/assets/photoExamples/CorrectPhoto.png';
import './resume-preview.css';

const skills = ['Figma', 'Illustrator', 'Типографика', 'Композиция', 'Брендинг', 'Командная работа'];
const initialProfile = {
  name: 'Михаил Степанов',
  specialty: 'Графический дизайнер',
  about: 'Проектирую интерфейсы, делаю графику для печати и разрабатываю фирменный стиль. Работаю в Figma и Adobe Creative Cloud. Люблю командные проекты, в которых можно совместить графический дизайн и работу с интерфейсом.',
};

export function ResumePreview({ mobile }) {
  const [profile, setProfile] = useState(initialProfile);
  const [external, setExternal] = useState(false);
  const [feedback, setFeedback] = useState('');
  const editor = useRef(null);

  function saveProfile(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setProfile(Object.fromEntries(form));
    editor.current.close();
  }

  async function share() {
    try {
      await navigator.clipboard.writeText(location.href);
      setFeedback('Ссылка скопирована');
    } catch {
      setFeedback('Скопируйте ссылку из адресной строки');
    }
  }

  return (
    <div className="ds ds-resume-preview" data-role="student">
      <nav className="ds-preview-toolbar" aria-label="Режим предпросмотра">
        <a href="./#student-profile">← К витрине</a>
        <div className="ds-actions">
          <a href="?preview=resume" aria-current={!mobile ? 'page' : undefined}>Десктоп</a>
          <a href="?preview=resume&viewport=mobile" aria-current={mobile ? 'page' : undefined}>Мобильный</a>
        </div>
      </nav>
      <div className="ds-resume-frame" data-mobile={mobile || undefined}>
        <HeaderExample role="student" initialPage="Моё резюме" showLabel={false} />
        <main className="ds-resume-main">
          <aside className="ds-resume-sidebar" aria-label="Профиль">
            <Card className="ds-resume-identity">
              <img src={portrait} width="208" height="224" alt="" />
              <h1>{profile.name}</h1>
              <p>{profile.specialty}</p>
            </Card>
            <dl className="ds-resume-facts">
              <div><dt>Статус поиска</dt><dd><Status tone="success">Ищу работу</Status></dd></div>
              <div><dt>Желаемый формат</dt><dd>Полная занятость</dd></div>
              <div><dt>Текущая занятость</dt><dd>Проектная работа</dd></div>
            </dl>
            <div className="ds-resume-actions">
              {!external && <Button onClick={() => editor.current.showModal()}>Редактировать</Button>}
              <Button variant="secondary" onClick={share}>Поделиться</Button>
              <Button variant="ghost" aria-pressed={external} onClick={() => setExternal(!external)}>
                {external ? 'Вернуться к редактированию' : 'Вид от работодателя'}
              </Button>
              <output aria-live="polite">{feedback}</output>
            </div>
          </aside>

          <div className="ds-resume-content">
            <div className="ds-resume-overview">
              <Card variant="raised" className="ds-resume-about">
                <h2>Обо мне</h2>
                <p>{profile.about}</p>
              </Card>
              <div className="ds-resume-details-column">
                <section><h2><Icon name="info" size={16} /> Инфо</h2><p>20 лет · Чебоксары</p></section>
                <section><h2><Icon name="bookmark" size={16} /> Навыки</h2>
                  <div className="ds-actions">{skills.map(skill => <Tag key={skill}>{skill}</Tag>)}</div>
                </section>
              </div>
            </div>
            <section className="ds-resume-section">
              <h2><Icon name="folder" source="product" size={16} /> Портфолио</h2>
              <PortfolioGrid />
            </section>
            <section className="ds-resume-section">
              <h2><Icon name="exp" source="product" size={16} /> Опыт работы</h2>
              <ResumeEntries types={['work', 'project']} />
            </section>
            <section className="ds-resume-section">
              <h2><Icon name="education" source="product" size={16} /> Образование</h2>
              <ResumeEntries types={['education', 'course']} />
            </section>
            {!external && <div className="ds-resume-edit-note">
              <p>После редактирования резюме снова отправится на проверку.</p>
              <Button onClick={() => editor.current.showModal()}>Редактировать</Button>
            </div>}
          </div>
        </main>
        <dialog ref={editor} className="ds-dialog" aria-label="Редактировать резюме">
          <form onSubmit={saveProfile}>
            <Field label="Имя и фамилия" name="name" defaultValue={profile.name} required />
            <Field label="Специальность" name="specialty" defaultValue={profile.specialty} required />
            <label className="ds-resume-edit-about">Обо мне
              <textarea name="about" defaultValue={profile.about} rows={5} required />
            </label>
            <div className="ds-actions">
              <Button variant="ghost" onClick={() => editor.current.close()}>Отмена</Button>
              <Button type="submit">Сохранить</Button>
            </div>
          </form>
        </dialog>
      </div>
    </div>
  );
}
