/** Classic keeps the original key, so nobody's scores are lost. */
export const SCORE_KEYS = { classic: 'frostbound:v1:highScores', adventure: 'frostbound:v1:adventureScores' };
const LIMIT = 10;
export function rank(a, b) {
    return b.score - a.score || Number(b.completed) - Number(a.completed) || a.seconds - b.seconds;
}
const whole = (v, max) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max;
function valid(v) {
    if (typeof v !== 'object' || v === null)
        return false;
    const s = v;
    return whole(s.score, 1e6) && whole(s.flakes, 1000) && whole(s.seconds, 1e7) && typeof s.completed === 'boolean' && typeof s.at === 'string' && !Number.isNaN(Date.parse(s.at));
}
/** The top ten runs. Falls back to this visit only when the browser won't store them. */
export class Scores {
    constructor(getStore, key = SCORE_KEYS.classic) {
        this.getStore = getStore;
        this.key = key;
        this.list = [];
        this.persistent = true;
        try {
            const raw = getStore().getItem(this.key);
            // Touch the store with a write too: private windows can allow reads only.
            getStore().setItem(this.key + ':test', '1');
            getStore().removeItem(this.key + ':test');
            if (raw)
                this.list = this.parse(raw);
        }
        catch {
            this.persistent = false;
        }
    }
    parse(raw) {
        try {
            const data = JSON.parse(raw);
            return Array.isArray(data) ? data.filter(valid).sort(rank).slice(0, LIMIT) : [];
        }
        catch {
            return [];
        }
    }
    get best() {
        return this.list[0]?.score ?? 0;
    }
    /** Adds a run and returns its place from 1, or 0 if it missed the list. */
    add(entry) {
        // Another tab may have saved a run since this one loaded.
        if (this.persistent)
            try {
                const raw = this.getStore().getItem(this.key);
                if (raw)
                    this.list = this.parse(raw);
            }
            catch {
                this.persistent = false;
            }
        this.list = [...this.list, entry].sort(rank).slice(0, LIMIT);
        this.save();
        return this.list.indexOf(entry) + 1;
    }
    clear() {
        this.list = [];
        this.save();
    }
    save() {
        if (!this.persistent)
            return;
        try {
            this.getStore().setItem(this.key, JSON.stringify(this.list));
        }
        catch {
            this.persistent = false;
        }
    }
}
