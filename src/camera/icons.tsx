import type {SVGProps} from 'react';

// Pixel icons on an 8×8 grid. Each string row is one pixel row; '#' is filled.
function pixelIcon(rows: string[]) {
  const rects: {x: number; y: number}[] = [];
  rows.forEach((row, y) =>
    row.split('').forEach((c, x) => {
      if (c === '#') rects.push({x, y});
    }),
  );
  return function PixelIcon(props: SVGProps<SVGSVGElement>) {
    return (
      <svg
        viewBox="0 0 8 8"
        fill="currentColor"
        shapeRendering="crispEdges"
        aria-hidden="true"
        {...props}>
        {rects.map(r => (
          <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={1} height={1} />
        ))}
      </svg>
    );
  };
}

export const CameraIcon = pixelIcon([
  '..###...',
  '########',
  '#..##..#',
  '#.#..#.#',
  '#.#..#.#',
  '#..##..#',
  '########',
  '........',
]);

export const SnowIcon = pixelIcon([
  '...#....',
  '.#.#.#..',
  '..###...',
  '#######.',
  '..###...',
  '.#.#.#..',
  '...#....',
  '........',
]);

export const DownloadIcon = pixelIcon([
  '...##...',
  '...##...',
  '...##...',
  '.######.',
  '..####..',
  '...##...',
  '#......#',
  '########',
]);

export const TrashIcon = pixelIcon([
  '..####..',
  '########',
  '.#....#.',
  '.#.#.##.',
  '.#.#.##.',
  '.#.#.##.',
  '.#....#.',
  '..####..',
]);

export const FlipIcon = pixelIcon([
  '..####..',
  '.#....##',
  '#....###',
  '#.......',
  '.......#',
  '###....#',
  '##....#.',
  '..####..',
]);

export const TreeIcon = pixelIcon([
  '...#....',
  '..###...',
  '...#....',
  '..###...',
  '.#####..',
  '#######.',
  '...#....',
  '...#....',
]);

export const GiftIcon = pixelIcon([
  '.##.##..',
  '..###...',
  '#######.',
  '#######.',
  '.#.#.#..',
  '.#.#.#..',
  '.#.#.#..',
  '.#####..',
]);
