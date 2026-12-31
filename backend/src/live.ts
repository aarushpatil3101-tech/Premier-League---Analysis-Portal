// How far a player's live value moves from his listed value.
// formGap: his form minus the average for his position.
// weekGap: his gameweek points minus that average, or null if he has not played.
export function formChange(formGap: number, weekGap: number | null) {
  const score = weekGap === null ? formGap : (2 * formGap + weekGap) / 3;
  return Math.max(-0.15, Math.min(0.15, score * 0.03));
}
