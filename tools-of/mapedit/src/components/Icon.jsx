export function Icon({ name, size = 18, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d={paths[name] || paths.map} />
    </svg>
  );
}

const paths = {
  map: 'M3 7l9-5 9 5-9 5z M3 12l9 5 9-5 M3 17l9 5 9-5',
  search: 'M20 20l-5-5 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
  chevron: 'M9 5l7 7-7 7',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  minus: 'M5 12h14',
  plus: 'M5 12h14 M12 5v14',
  fit: 'M8 3H3v5 M16 3h5v5 M3 16v5h5 M21 16v5h-5 M8 8h8v8H8z',
  tile: 'M2 12l10-6 10 6-10 6z',
  folder: 'M3 7V5h6l2 2h10v13H3z',
  keyboard:
    'M3 5h18v14H3z M6 9h1 M10 9h1 M14 9h1 M18 9h0 M6 12h1 M10 12h1 M14 12h1 M18 12h0 M7 16h10',
  close: 'M6 6l12 12 M18 6L6 18',
  crosshair:
    'M12 2v5 M12 17v5 M2 12h5 M17 12h5 M18 12a6 6 0 1 1-12 0 6 6 0 0 1 12 0',
};
