import { useId } from 'react';
import styles from './DirectionBadge.module.scss';

const directionNames = { W: 'West', S: 'South', N: 'North', E: 'East' };
const greenStops = ['#effff8', '#91c9b3', '#396b5d', '#1a3e36', '#10252a'];
const blueStops = ['#f0fbff', '#96c6e2', '#3a6680', '#1d3c54', '#112433'];
const offsets = [0, 0.22, 0.52, 0.83, 1];

export function DirectionBadge({
  direction,
  label = directionNames[direction],
  size = 28,
  x,
  y,
  decorative = false,
}) {
  const gradientId = useId();
  const stops = direction === 'W' || direction === 'E' ? greenStops : blueStops;

  return (
    <svg
      className={styles.badge}
      viewBox="-14 -14 28 28"
      width={size}
      height={size}
      x={x}
      y={y}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative || undefined}
    >
      <title>{label}</title>
      <defs>
        <radialGradient id={gradientId} cx="70%" cy="78%" r="80%">
          {stops.map((color, index) => (
            <stop
              key={offsets[index]}
              offset={offsets[index]}
              stopColor={color}
            />
          ))}
        </radialGradient>
      </defs>
      <ellipse cx="0" cy="12" rx="10" ry="2" className={styles.shadow} />
      <circle
        cx="0"
        cy="0"
        r="12"
        className={styles.sphere}
        fill={`url(#${gradientId})`}
      />
      <ellipse
        cx="3"
        cy="6"
        rx="6"
        ry="2.5"
        className={styles.shine}
        transform="rotate(-20 3 6)"
      />
      <text
        x="0"
        y="0.5"
        textAnchor="middle"
        dominantBaseline="middle"
        className={styles.letter}
      >
        {direction}
      </text>
    </svg>
  );
}
