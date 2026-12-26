const KEY = 'frostbound:v1:crown';
/** For browsers that won't save anything. */
let session = null;
/** Whether the snowflake crown is being worn, or null if it hasn't been won yet. */
export function loadCrown() {
    try {
        const saved = localStorage.getItem(KEY);
        if (saved)
            return saved === 'frost';
    }
    catch {
        // Fall through to this visit's choice.
    }
    return session;
}
export function saveCrown(frost) {
    session = frost;
    try {
        localStorage.setItem(KEY, frost ? 'frost' : 'gold');
    }
    catch {
        // The choice still holds until the page closes.
    }
}
