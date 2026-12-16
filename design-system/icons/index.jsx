import { lineIcons, productIcons } from './catalog.js';

export function Icon({ name, source = 'new', size = 20, className }) {
  if (source === 'product') {
    return <img className={className} src={productIcons[name]} width={size} height={size} alt="" />;
  }

  return (
    <svg className={className} width={size} height={size} viewBox="0 0 20 20" fill="none"
      stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={lineIcons[name]} />
    </svg>
  );
}
