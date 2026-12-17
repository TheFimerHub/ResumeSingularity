import bootcampIcon from '../assets/project-catalog/bootcamp.png';
import startupIcon from '../assets/project-catalog/startup.png';

const categoryIcons = new Map([
    ['Разработка', 'development'],
    ['Аналитика', 'analytics'],
    ['Дизайн', 'design'],
    ['Разноплановый', 'mixed'],
    ['БУТКЕМП’26', bootcampIcon],
    ['Стартап', startupIcon],
]);

export function ProjectCategory({ children }) {
    const marker = categoryIcons.get(children);
    return (
        <span className="project-category">
            {marker === bootcampIcon || marker === startupIcon ? (
                <img src={marker} width="17" height="17" alt="" />
            ) : (
                <span className="project-category__marker" data-tone={marker} aria-hidden="true" />
            )}
            {children}
        </span>
    );
}
