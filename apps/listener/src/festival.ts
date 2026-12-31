/** Bhogi, Sankranti and Kanuma fall between 13 and 16 January. */
export function isSankranti(at: Date) {
  const day = at.getDate();
  return at.getMonth() === 0 && day >= 11 && day <= 16;
}
