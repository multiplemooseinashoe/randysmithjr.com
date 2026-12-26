const KEY = 'frostbound:v1:crown';
/** For browsers that won't save anything. */
let session: boolean | null = null;

/** Whether the snowflake crown is being worn, or null if it hasn't been won yet. */
export function loadCrown(): boolean | null {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return saved === 'frost';
  } catch {
    // Fall through to this visit's choice.
  }
  return session;
}
export function saveCrown(frost: boolean) {
  session = frost;
  try {
    localStorage.setItem(KEY, frost ? 'frost' : 'gold');
  } catch {
    // The choice still holds until the page closes.
  }
}
