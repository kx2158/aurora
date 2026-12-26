/** Finding the right cover in the answer of Apple's song search. No Vue and no network, so it can be tested. */
const plain = (s) =>
    String(s || '')
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        // "(feat. X)", "[Remastered]", "- Single": the same song under slightly different names
        .replace(/[([].*?[)\]]/g, ' ')
        .replace(/\s-\s(single|ep)\b/g, ' ')
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim();

export const isAppleMusic = (app) => /applemusic/i.test(app || '');

/** Apple Music puts "Artist \u2014 Album" into the artist field. */
export function splitArtist(artist, album = '') {
    const [who, ...rest] = String(artist || '').split(' \u2014 ');
    return { artist: who.trim(), album: album || rest.join(' \u2014 ').trim() };
}

/** The address of the cover, or '' when nothing found is really that song: no cover is better than a wrong one. */
export function pickCover(answer, { song, artist, album }) {
    let list;
    try {
        list = JSON.parse(answer).results || [];
    } catch {
        return '';
    }
    const [s, a, b] = [plain(song), plain(artist), plain(album)];
    if (!s || !a) return '';
    const sameArtist = (x) => {
        const other = plain(x.artistName);
        return !!other && (other.includes(a) || a.includes(other));
    };
    const fits = list.filter((x) => x.artworkUrl100 && plain(x.trackName) === s && sameArtist(x));
    const best = (b && fits.find((x) => plain(x.collectionName) === b)) || fits[0];
    return best ? best.artworkUrl100.replace(/\/\d+x\d+bb\./, '/600x600bb.') : '';
}
