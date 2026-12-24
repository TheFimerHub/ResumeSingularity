import { lineIcons, productIcons } from './catalog.js';

export function Icon({ name, source = 'new', size = 20, className, inheritColor = false, strokeWidth = name === 'users' ? 1.5 : 1.7 }) {
  if (source === 'product') {
    if (inheritColor) {
      return <span className={className} aria-hidden="true" style={{
        display: 'inline-block', flex: 'none', width: size, height: size,
        backgroundColor: 'currentColor', mask: `url("${productIcons[name]}") center / contain no-repeat`,
      }} />;
    }
    return <img className={className} src={productIcons[name]} width={size} height={size} alt="" />;
  }

  return (
    <svg className={className} width={size} height={size} viewBox="0 0 20 20" fill="none"
      stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={lineIcons[name]} />
    </svg>
  );
}
