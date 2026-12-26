/** "09:05" or "21:05" for the wrist, built by hand so every language and midnight give the same five characters the faces are drawn for. */
export function clockTime(date, hour12 = false) {
    const h = date.getHours();
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(hour12 ? h % 12 || 12 : h)}:${pad(date.getMinutes())}`;
}
