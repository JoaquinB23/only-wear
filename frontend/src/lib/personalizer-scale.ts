/**
 * Límites de escala del diseño, alineados con CreateDisenioDto del backend
 * (0.5 = 50 %, 1.5 = 150 %) y con HU4.
 */
export const MIN_DESIGN_SCALE = 0.5;
export const MAX_DESIGN_SCALE = 1.5;
export const DESIGN_SCALE_STEP = 0.1;

export function clampDesignScale(value: number): number {
  if (!Number.isFinite(value)) return 1;
  const rounded = Number(value.toFixed(1));
  return Math.min(MAX_DESIGN_SCALE, Math.max(MIN_DESIGN_SCALE, rounded));
}
