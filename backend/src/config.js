export const MAX_RADIUS = 100;
export const MIN_RADIUS = 8;

export const DEFAULT_PRIZE = {
  label: 'IST Building Courtyard',
  lat: 28.1498,
  lng: -81.8465,
};

export function calculateRadius(completed, total) {
  const ratio = total === 0 ? 0 : completed / total;
  const radius = MAX_RADIUS - ratio * (MAX_RADIUS - MIN_RADIUS);
  return Number(radius.toFixed(1));
}
