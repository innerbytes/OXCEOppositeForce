import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it } from 'vitest';
import { CoordinateLegend } from './CoordinateLegend.jsx';

let root;
let container;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

afterEach(async () => {
  await act(() => root?.unmount());
  container?.remove();
});

it('CoordinateLegend_OxceAxes_AlignsEachCompassDirectionWithItsIsometricAxis', async () => {
  // Arrange
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  const expected = [
    ['X+', 'E', 48, 24],
    ['Y+', 'S', -48, 24],
    ['X-', 'W', -48, -24],
    ['Y-', 'N', 48, -24],
  ];
  // Act
  await act(() => root.render(<CoordinateLegend />));
  // Assert
  expect(container.querySelectorAll('[data-axis]')).toHaveLength(4);
  for (const [axis, compass, dx, dy] of expected) {
    const arm = container.querySelector(`[data-axis="${axis}"]`);
    const line = arm.querySelector('line');
    expect(
      [...arm.querySelectorAll('text')].map((text) => text.textContent),
    ).toEqual([compass, axis]);
    expect(
      Number(line.getAttribute('x2')) - Number(line.getAttribute('x1')),
    ).toBe(dx);
    expect(
      Number(line.getAttribute('y2')) - Number(line.getAttribute('y1')),
    ).toBe(dy);
    if (axis.endsWith('+')) {
      expect(container.querySelector('marker').id).toBe(
        line.getAttribute('marker-end').slice(5, -1),
      );
    } else {
      expect(line.hasAttribute('marker-end')).toBe(false);
    }
  }
});
