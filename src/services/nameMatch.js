/** The first saved word that appears in this name (case-insensitive), or ''. */
export function matchNameWord(name, words) {
    const n = String(name || '').toLowerCase();
    if (!n || !Array.isArray(words)) {
        return '';
    }
    for (const w of words) {
        const word = String(w || '').trim();
        if (word && n.includes(word.toLowerCase())) {
            return word;
        }
    }
    return '';
}
