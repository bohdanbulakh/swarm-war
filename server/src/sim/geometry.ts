// Geometry on the layout plane (Assets/Scripts/Core/Geometry.cs).

export function distance(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

/** Distance from point P to segment AB. */
export function distanceToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  const along = lengthSquared <= 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSquared));
  return distance(px, py, ax + dx * along, ay + dy * along);
}

function isCounterClockwise(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): boolean {
  return (cy - ay) * (bx - ax) > (by - ay) * (cx - ax);
}

export function segmentsIntersect(
  ax: number, ay: number, bx: number, by: number,
  cx: number, cy: number, dx: number, dy: number,
): boolean {
  return (
    isCounterClockwise(ax, ay, cx, cy, dx, dy) !== isCounterClockwise(bx, by, cx, cy, dx, dy) &&
    isCounterClockwise(ax, ay, bx, by, cx, cy) !== isCounterClockwise(ax, ay, bx, by, dx, dy)
  );
}
