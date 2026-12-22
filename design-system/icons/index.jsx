import { lineIcons, productIcons } from './catalog.js';

export function Icon({ name, source = 'new', size = 20, className, strokeWidth = name === 'users' ? 1.5 : 1.7 }) {
  if (source === 'product') {
    return <img className={className} src={productIcons[name]} width={size} height={size} alt="" />;
  }

  return (
    <svg className={className} width={size} height={size} viewBox="0 0 20 20" fill="none"
      stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={lineIcons[name]} />
    </svg>
  );
}
