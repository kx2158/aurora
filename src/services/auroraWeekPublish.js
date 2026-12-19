/**
 * Publishes this week's VRChat time (per day) to a private GitHub gist, so a phone widget can show it.
 * A "secret" gist has an address nobody can guess, and it is the only place the numbers go: you create a token
 * with the "gist" permission, paste it in the card, and Neon keeps one file in one gist up to date while it runs.
 * The token stays in Neon's settings on this PC and is only ever sent to api.github.com.
 */
import { ref } from 'vue';

import configRepository from './config';
import sqliteService from './sqlite.js';
import { weekPayload } from './weekHoursCore';

const FILE = 'vrchat-week.json';
const KEY_TOKEN = 'Neon_weekToken';
const KEY_GIST = 'Neon_weekGist';
const KEY_ON = 'Neon_weekOn';
const KEY_URL = 'Neon_weekUrl';

export const weekState = ref({ on: false, hasToken: false, url: '', status: 'off', last: 0, total: null });

let timer = null;
let busy = false;

async function readRows(nowMs) {
    const from = new Date(nowMs - 16 * 24 * 3600 * 1000).toISOString();
    const rows = [];
    await sqliteService.execute(
        (r) => rows.push({ created_at: r[0], time: r[1] || 0 }),
        'SELECT created_at, time FROM gamelog_location WHERE created_at >= @from ORDER BY created_at',
        { '@from': from }
    );
    return rows;
}

async function github(path, token, method, body) {
    const res = await fetch('https://api.github.com' + path, {
        method,
        headers: {
            Authorization: 'Bearer ' + token,
            Accept: 'application/vnd.github+json',
            'Content-Type': 'application/json'
        },
        body: body ? JSON.stringify(body) : undefined
    });
    if (!res.ok) {
        const err = new Error('GitHub answered ' + res.status);
        err.status = res.status;
        throw err;
    }
    return res.json();
}

// the address that always shows the newest version of the file (the one GitHub returns has a version in it)
function stableUrl(gist) {
    const raw = gist?.files?.[FILE]?.raw_url || '';
    return raw.replace(/\/raw\/[0-9a-f]{20,}\//, '/raw/');
}

export async function publishWeekNow() {
    if (busy) return;
    busy = true;
    try {
        const token = await configRepository.getString(KEY_TOKEN, '');
        if (!token) {
            weekState.value = { ...weekState.value, hasToken: false, status: 'no-token' };
            return;
        }
        const now = Date.now();
        const data = weekPayload(await readRows(now), now);
        const content = JSON.stringify(data);
        let id = await configRepository.getString(KEY_GIST, '');
        let gist;
        if (id) {
            try {
                gist = await github('/gists/' + id, token, 'PATCH', { files: { [FILE]: { content } } });
            } catch (e) {
                if (e.status !== 404) throw e;
                id = '';
            }
        }
        if (!id) {
            gist = await github('/gists', token, 'POST', {
                description: 'Neon: VRChat time this week',
                public: false,
                files: { [FILE]: { content } }
            });
            await configRepository.setString(KEY_GIST, gist.id);
        }
        const url = stableUrl(gist);
        if (url) await configRepository.setString(KEY_URL, url);
        weekState.value = { on: true, hasToken: true, url: url || weekState.value.url, status: 'ok', last: now, total: data.total };
    } catch (e) {
        weekState.value = { ...weekState.value, status: e.status === 401 || e.status === 403 ? 'bad-token' : 'error' };
    } finally {
        busy = false;
    }
}

export async function setWeekToken(token) {
    await configRepository.setString(KEY_TOKEN, String(token || '').trim());
    weekState.value = { ...weekState.value, hasToken: !!String(token || '').trim() };
}

export async function setWeekOn(on) {
    await configRepository.setBool(KEY_ON, !!on);
    weekState.value = { ...weekState.value, on: !!on, status: on ? 'starting' : 'off' };
    if (on) publishWeekNow();
}

export async function initWeekPublish() {
    weekState.value = {
        ...weekState.value,
        on: await configRepository.getBool(KEY_ON, false),
        hasToken: !!(await configRepository.getString(KEY_TOKEN, '')),
        url: await configRepository.getString(KEY_URL, '')
    };
    if (timer) return;
    timer = setInterval(() => {
        if (weekState.value.on) publishWeekNow();
    }, 10 * 60 * 1000);
    setTimeout(() => weekState.value.on && publishWeekNow(), 20000);
}
