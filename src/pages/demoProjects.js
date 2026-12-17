import vkCover from '../assets/project-catalog/vk.png';
import smipCover from '../assets/project-catalog/smip.png';
import careerCover from '../assets/project-catalog/detail-career.png';
import careerGalleryImage from '../assets/project-catalog/detail-career-extra.png';
import dmitryPhoto from '../assets/project-catalog/detail-dmitry.png';
import javaIcon from '../assets/specialities/java.png';
import { appPath } from '../utils/appBase.js';

export const isProjectsDemo = (search) =>
    import.meta.env.DEV && new URLSearchParams(search).get('demo') === '1';

const landingImage = (name) => appPath(`landing/assets/${name}`);

export const demoProjects = import.meta.env.DEV ? [
    {
        id: 'demo-vk',
        title: 'Чат-бот в ВК Минтруда Чувашии',
        section: 'Разработка',
        city: 'Чебоксары',
        tags: ['БУТКЕМП’26'],
        summary: 'Бот для сообщества Минтруда Чувашии, который отвечает на вопросы о занятости, льготах и мерах поддержки.',
        body: 'Команда разработала чат-бота для сообщества ВКонтакте. Он помогает жителям найти ответы на частые вопросы и перейти к нужной услуге.',
        images: [{ imageUrl: vkCover }],
        skills: ['Python', 'PostgreSQL', 'Git', 'API', 'Pytest', 'Критическое мышление', 'VK API'],
        previewSkillCount: 6,
        students: [
            { firstName: 'Анна', lastName: 'Волкова', speciality: 'Разработчик' },
            { firstName: 'Никита', lastName: 'Соколов', speciality: 'Дизайнер интерфейсов' },
            { firstName: 'Мария', lastName: 'Лебедева', speciality: 'Аналитик' },
        ],
        publishedFrom: '2026-03-16T10:00:00',
    },
    {
        id: 'demo-smip',
        title: 'SMIP',
        section: 'Разноплановый',
        city: 'Москва',
        tags: ['Стартап'],
        summary: 'SMIP — платформа сквозной аналитики креаторов для брендов на Wildberries',
        body: 'Платформа собирает показатели публикаций на разных площадках и помогает брендам оценить результат работы с креаторами.',
        images: [{ imageUrl: smipCover }],
        skills: ['Minimal Viable Product', 'Управление проектом', 'Визуализация данных', 'Pytest',
            'Python', 'SQL', 'API', 'Метрики', 'Git', 'ETL', 'Тестирование', 'Прототипирование'],
        previewSkillCount: 4,
        students: [{ firstName: 'Илья', lastName: 'Орлов', speciality: 'Продуктовый аналитик' }],
        publishedFrom: '2026-05-04T10:00:00',
    },
    {
        id: 'demo-career',
        title: 'ИИ-помощник для подбора стажировок',
        section: 'Разработка',
        city: 'Казань',
        summary: 'Сервис, подбирающий релевантные карьерные треки, стажировки и практические задачи под стек и уровень каждого студента.',
        body: 'Студент указывает свой стек и уровень подготовки. Помощник предлагает подходящие стажировки и практические задания.',
        images: [{ imageUrl: careerCover }, { imageUrl: careerGalleryImage, sortOrder: 1 }],
        skills: ['Веб-программирование', 'PostgreSQL', 'Git', 'Automation', 'React', 'Python', 'API', 'UX/UI', 'LLM'],
        previewSkillCount: 4,
        students: [
            { firstName: 'Дмитрий', lastName: 'Александров', speciality: 'Java-разработчик', course: 'FIRST',
                photoUrl: dmitryPhoto, specialityIcon: javaIcon },
            { firstName: 'Артемий', lastName: 'Трихалкин', speciality: 'Backend-разработчик', course: 'THIRD',
                photoUrl: landingImage('artemy-C0QOx-MM.webp') },
            { firstName: 'Мария', lastName: 'Иванова', speciality: 'Аналитик',
                photoUrl: landingImage('maria-DUfeMMdg.webp') },
            { firstName: 'Виктория', lastName: 'Кузнецова', speciality: 'Дизайнер интерфейсов',
                photoUrl: landingImage('victoria-DObxGTen.webp') },
        ],
        publishedFrom: '2026-04-20T10:00:00',
    },
    {
        id: 'demo-ar',
        title: 'Оживи историю',
        section: 'Дизайн',
        city: 'Чебоксары',
        summary: 'Проект с дополненной реальностью. По QR-коду открываются интерактивные модели космических аппаратов.',
        images: [{ imageUrl: landingImage('project-ar-CXGiwQAq.webp') }],
        skills: ['3D', 'Дополненная реальность', 'Прототипирование'],
        studentCount: 1,
        publishedFrom: '2026-02-16T10:00:00',
    },
    {
        id: 'demo-keisenpai',
        title: 'Изучай японский с аниме-аватаром',
        section: 'Разработка',
        summary: 'Keisenpai — интерактивная платформа для изучения японского языка.',
        images: [{ imageUrl: landingImage('project-keisenpai-DDo3_J4o.webp') }],
        skills: ['Python', 'API', 'UX/UI'],
        studentCount: 1,
        publishedFrom: '2026-01-21T10:00:00',
    },
] : [];
