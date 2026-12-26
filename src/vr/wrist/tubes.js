/** Single-stroke digits in a 60 x 100 box, drawn the way a glass bender would. Shared by the Tube watch and the Sign menu. */
const TUBE = {
    0: 'M30 6C48 6 54 22 54 50S48 94 30 94 6 78 6 50 12 6 30 6Z',
    1: 'M16 22 34 6V94',
    2: 'M8 28C8 14 18 6 31 6 45 6 53 15 53 28 53 48 8 68 8 94H54',
    3: 'M9 20C13 10 21 6 30 6 43 6 51 14 51 26 51 39 42 47 28 47 44 47 54 56 54 70 54 85 44 94 30 94 19 94 10 88 7 78',
    4: 'M42 94V6L6 66H56',
    5: 'M50 6H16L11 44C17 38 24 36 31 36 45 36 54 48 54 65 54 82 45 94 30 94 19 94 11 89 7 80',
    6: 'M46 8C24 16 8 40 8 66 8 84 17 94 31 94 45 94 54 83 54 67 54 51 45 42 32 42 20 42 11 50 8 62',
    7: 'M7 6H54L24 94',
    8: 'M30 47C17 47 10 38 10 27 10 14 18 6 30 6S50 14 50 27C50 38 43 47 30 47 15 47 6 57 6 70 6 85 16 94 30 94S54 85 54 70C54 57 45 47 30 47Z',
    9: 'M14 92C36 84 52 60 52 34 52 16 43 6 29 6 15 6 6 17 6 33 6 49 15 58 28 58 40 58 49 50 52 38',
    ':': 'M10 32V33M10 68V69'
};
/** The digits of a clock text side by side: [{ x, path, color }], starting at 0. */
export function tubeDigits(hm) {
    const text = String(hm).replace(/[^0-9:]/g, '');
    const colon = text.indexOf(':');
    let x = 0;
    const digits = [...text].map((c, i) => {
        const d = { x, path: TUBE[c], color: `var(--nf-${i < colon ? 1 : i === colon ? 2 : 3})` };
        x += c === ':' ? 46 : 96;
        return d;
    });
    return { digits, width: Math.max(0, x - 36) };
}
