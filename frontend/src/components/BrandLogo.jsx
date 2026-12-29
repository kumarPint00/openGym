// VITAL's original Kinetic brand: the angular V reflects forward motion.
// Explicit colours and paths keep the mark independent of the user's theme; never mirrored in RTL.
const VITAL_PATH = 'M15 17H27L32 40L45 17H58L33 59H25Z'

export function BrandMark({ height = 24, color = '#ff825c', className, style }) {
  return <svg className={className} viewBox="0 0 64 64" width={height} height={height}
    aria-hidden="true" focusable="false" style={{ flex: 'none', ...style }}>
    <rect width="64" height="64" rx="16" fill={color}/>
    <path d={VITAL_PATH} fill="#101827"/>
  </svg>
}

export default function BrandLogo({ size = 34, as: Tag = 'span', className = '', style, productName }) {
  return <Tag className={('brand-lockup vital-brand-lockup ' + className).trim()} dir="ltr" style={{ fontSize: size, ...style }}>
    <BrandMark height={size} className="vital-brand-mark"/>
    <span className="brand-lockup-open">{productName || 'VITAL'}</span>
  </Tag>
}
