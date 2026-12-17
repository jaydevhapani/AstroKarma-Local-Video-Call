const BASE_WIDTH = 390;

/**
 * Scale factor for type and spacing. Uses the short side, so rotating the phone does not resize
 * everything, and is clamped: a tablet gets more room, not giant text.
 */
export function scaleFor(width: number, height: number): number {
  const shortSide = Math.min(width, height);
  return Math.min(1.2, Math.max(0.84, shortSide / BASE_WIDTH));
}

export const MAX_CONTENT_WIDTH = 520;

/** System font size is honoured up to this factor; beyond it layouts would break. */
export const MAX_FONT_MULTIPLIER = 1.4;
