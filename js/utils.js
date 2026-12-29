export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function randomRange(min, max) {
  return min + Math.random() * (max - min);
}

let nextUid = 1;
export function createId(prefix = 'id') {
  return `${prefix}_${nextUid++}`;
}

export function formatSigned(value) {
  const rounded = Math.round(value * 10) / 10;
  return rounded >= 0 ? `+${rounded}` : `${rounded}`;
}

export function canAfford(resources, cost) {
  return Object.entries(cost).every(([key, amount]) => (resources[key] ?? 0) >= amount);
}

export function deductCost(resources, cost) {
  Object.entries(cost).forEach(([key, amount]) => {
    resources[key] = Math.max(0, (resources[key] ?? 0) - amount);
  });
}
