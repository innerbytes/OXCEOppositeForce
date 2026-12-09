import { useId } from 'react';
import { projectTile } from './rendering/projection.js';
import { DirectionBadge } from './DirectionBadge.jsx';
import styles from './CoordinateLegend.module.scss';

const origin = { x: 98, y: 56 };
const directions = [
  { axis: 'X+', compass: 'E', x: 3, y: 0 },
  { axis: 'Y+', compass: 'S', x: 0, y: 3 },
  { axis: 'X-', compass: 'W', x: -3, y: 0 },
  { axis: 'Y-', compass: 'N', x: 0, y: -3 },
];

export function CoordinateLegend() {
  const arrowId = useId();

  return (
    <div className={styles.legend}>
      <svg
        viewBox="0 0 196 112"
        role="img"
        aria-label="Map coordinate axes: X+ east, X- west, Y+ south, Y- north"
      >
        <defs>
          <marker
            id={arrowId}
            viewBox="0 0 6 6"
            markerWidth="6"
            markerHeight="6"
            refX="5"
            refY="3"
            orient="auto"
            markerUnits="userSpaceOnUse"
          >
            <path
              d="M1 1L5 3L1 5"
              fill="none"
              stroke="#c2d7dd"
              strokeWidth="1.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </marker>
        </defs>
        <path className={styles.tile} d="M98 46L118 56L98 66L78 56Z" />
        {directions.map(({ axis, compass, x, y }) => {
          const point = projectTile(x, y, 0);

          return (
            <g
              key={axis}
              data-axis={axis}
              className={axis.startsWith('X') ? styles.xAxis : styles.yAxis}
            >
              <line
                x1={origin.x}
                y1={origin.y}
                x2={origin.x + point.x}
                y2={origin.y + point.y}
                strokeDasharray={axis.endsWith('-') ? '3 3' : undefined}
                markerEnd={axis.endsWith('+') ? `url(#${arrowId})` : undefined}
              />
              <g
                transform={`translate(${origin.x + Math.sign(point.x) * 62} ${origin.y + Math.sign(point.y) * 40})`}
              >
                <DirectionBadge
                  direction={compass}
                  x={-23}
                  y={-14}
                  decorative
                />
                <text
                  x="9"
                  y="0.5"
                  dominantBaseline="middle"
                  className={styles.axis}
                >
                  {axis}
                </text>
              </g>
            </g>
          );
        })}
        <circle className={styles.center} cx={origin.x} cy={origin.y} r="2.5" />
      </svg>
    </div>
  );
}
