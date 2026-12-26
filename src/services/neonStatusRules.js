/**
 * Status rules: change your VRChat status around the people you care about.
 *
 * Each rule watches one or more friends:
 *   1. one of them comes online        -> your status becomes the rule's "online" status
 *   2. they join your instance in time -> the "joined" status (or keep the current one)
 *      ...but if anyone from your "keep away" list is online, the keep away status wins
 *   3. nobody joined after N minutes   -> the "fallback" status (for example Ask me)
 *   4. all of them went offline        -> your status goes back to what it was (optional)
 *
 * Besides presence events, the rules also look at who is online when you start the game and every
 * few minutes (checkMin), so friends who were already online are not missed. Anyone on the keep away
 * list who is online wins at any time, and your status goes back once they are all offline.
 *
 * The first active rule in the list decides. Changing your status by hand pauses the rules
 * until the people involved go offline. Everything stays on this machine.
 */
import { ref, watch } from 'vue';

import { userRequest } from '../api';
import { useFriendStore } from '../stores/friend';
import { useGameStore } from '../stores/game';
import { useUserStore } from '../stores/user';
import configRepository from './config';

const KEY = 'Aurora_statusRulesV2';

let nextId = Date.now();
export function newRule(partial = {}) {
    return {
        id: `rule_${nextId++}`,
        enabled: true,
        people: [],
        // also count friends whose VRChat profile lists one of these languages (ISO 639-3, e.g. ces, slk)
        langs: [],
        onlineStatus: 'join me',
        onlineDesc: '',
        waitMin: 10,
        joinedStatus: 'keep',
        joinedDesc: '',
        fallbackStatus: 'ask me',
        fallbackDesc: '',
        restore: true,
        ...partial
    };
}

/** settings: { enabled, rules: [...], avoid: { people: [], langs: [], status, desc } } */
export const statusRules = ref({
    enabled: true,
    // look at who is online when the game starts, and every checkMin minutes (0 = never)
    startCheck: true,
    checkMin: 15,
    rules: [],
    avoid: { people: [], langs: [], status: 'ask me', desc: '' }
});

/** Live state per rule id: { phase: 'waiting'|'fallback'|'joined', since, until } for the cards. */
export const ruleState = ref({});

let ready = null;
const onlineNow = new Set();
/** bumps whenever someone comes online or goes offline, so the cards can refresh */
const onlineTick = ref(0);
const timers = new Map();
let before = null; // your status before any rule touched it
let lastApplied = null; // what the rules last set, to notice manual changes
let pausedByHand = false;
let lastRuleRestores = true; // whether the rule that was in charge wants your old status back

// Neon closed while a rule was in charge: remember what to put back, or your status would stay changed for good
const BEFORE_KEY = 'Neon_statusBefore';
let savedBefore = '';
let settleUntil = 0;
let beforeOwner = '';
function rememberBefore() {
    const text = before ? JSON.stringify({ userId: beforeOwner, before, lastApplied, restore: lastRuleRestores }) : '';
    if (text === savedBefore) return;
    savedBefore = text;
    configRepository.setString(BEFORE_KEY, text);
}
async function recallBefore() {
    try {
        savedBefore = await configRepository.getString(BEFORE_KEY, '');
        const s = savedBefore ? JSON.parse(savedBefore) : null;
        const me = useUserStore().currentUser;
        if (!s?.before || !me?.id || s.userId !== me.id) return;
        ({ before, lastApplied } = s);
        beforeOwner = me.id;
        lastRuleRestores = s.restore !== false;
        // the friend list is still filling in: give the rules a minute before deciding that nobody is online
        settleUntil = Date.now() + 60000;
        setTimeout(() => syncFromStore(), 61000);
    } catch {
        // nothing to put back
    }
}

/** Loads the rules once. Friends that come online meanwhile wait for the same load instead of being checked against no rules. */
export function initStatusRules() {
    ready ??= load();
    return ready;
}

async function load() {
    try {
        const saved = JSON.parse(await configRepository.getString(KEY, ''));
        if (saved && Array.isArray(saved.rules)) {
            statusRules.value = {
                ...statusRules.value,
                ...saved,
                avoid: { ...statusRules.value.avoid, langs: [], ...(saved.avoid || {}) },
                rules: saved.rules.map((r) => newRule(r))
            };
        }
    } catch {
        // first run: move the old single rule over
        try {
            const old = JSON.parse(await configRepository.getString('Neon_statusRules', '{}'));
            if (old && Array.isArray(old.ids) && old.ids.length) {
                statusRules.value.rules = [
                    newRule({
                        enabled: !!old.enabled,
                        people: old.ids,
                        onlineStatus: old.status || 'busy',
                        onlineDesc: old.desc || '',
                        fallbackStatus: old.status || 'busy',
                        fallbackDesc: old.desc || '',
                        restore: old.restore !== false
                    })
                ];
            }
        } catch {
            // nothing to move
        }
    }
    // friends that are already online count from the start
    try {
        for (const [id, f] of useFriendStore().friends) {
            if (f.state === 'online') {
                onlineNow.add(id);
            }
        }
    } catch {
        // stores not ready yet, presence events will fill it in
    }
    await recallBefore();
    save();
    watch(statusRules, save, { deep: true });
    // switching the rules, or one of them, on or off counts right away
    watch(
        () => [statusRules.value.enabled, ...statusRules.value.rules.filter((r) => r.enabled).map((r) => r.id)].join(),
        () => syncFromStore()
    );
    startPeriodicCheck();
    try {
        const game = useGameStore();
        watch(
            () => game.isGameRunning,
            (running) => {
                if (!running || !statusRules.value.startCheck) {
                    return;
                }
                // the friend list fills in a little after the game starts, so look a few times
                for (const wait of [5000, 25000, 90000]) {
                    setTimeout(() => syncFromStore(), wait);
                }
            },
            { immediate: true }
        );
    } catch {
        // game store not ready, the periodic check still runs
    }
}

let periodic = null;
function startPeriodicCheck() {
    clearInterval(periodic);
    periodic = null;
    const min = Number(statusRules.value.checkMin);
    if (min > 0) {
        periodic = setInterval(() => syncFromStore(), Math.max(1, min) * 60000);
    }
    // changing the interval in the settings restarts the timer
    watch(
        () => statusRules.value.checkMin,
        () => startPeriodicCheck(),
        { once: true }
    );
}

/**
 * Compare the rules with who is really online now: start rules whose friends are already online,
 * end rules whose friends all left, then apply. Safe to call as often as you like.
 */
export async function syncFromStore() {
    if (!statusRules.value.enabled) {
        // switched off: forget the running rules, apply() puts your status back
        for (const rule of statusRules.value.rules) {
            endRule(rule);
        }
        await apply();
        return;
    }
    try {
        onlineNow.clear();
        for (const [id, f] of useFriendStore().friends) {
            if (f.state === 'online') {
                onlineNow.add(id);
            }
        }
    } catch {
        return;
    }
    onlineTick.value++;
    for (const rule of statusRules.value.rules) {
        const st = ruleState.value[rule.id];
        if (!rule.enabled) {
            if (st) endRule(rule);
            continue;
        }
        if (anyOnline(rule) && !st) {
            startWaiting(rule);
        } else if (!anyOnline(rule) && st) {
            endRule(rule);
        }
    }
    await apply();
}

function save() {
    configRepository.setString(KEY, JSON.stringify(statusRules.value));
}

export function addRule() {
    statusRules.value.rules = [...statusRules.value.rules, newRule()];
}

export function removeRule(id) {
    statusRules.value.rules = statusRules.value.rules.filter((r) => r.id !== id);
    clearTimer(id);
    delete ruleState.value[id];
    apply();
}

export function moveRule(id, delta) {
    const list = [...statusRules.value.rules];
    const i = list.findIndex((r) => r.id === id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= list.length) {
        return;
    }
    [list[i], list[j]] = [list[j], list[i]];
    statusRules.value.rules = list;
    apply();
}

export function addPerson(list, id, name) {
    if (!id || list.some((p) => p.id === id)) {
        return;
    }
    list.push({ id, name: name || id });
}

export function removePerson(list, id) {
    const i = list.findIndex((p) => p.id === id);
    if (i >= 0) {
        list.splice(i, 1);
    }
}

/** Languages a friend lists on their VRChat profile (tags like language_ces). */
function friendLangs(id) {
    try {
        const f = useFriendStore().friends.get(id);
        const tags = f?.ref?.tags || [];
        return tags.filter((t) => typeof t === 'string' && t.startsWith('language_')).map((t) => t.slice(9));
    } catch {
        return [];
    }
}
/** Is this friend part of a rule or list: picked by name, or speaking one of its languages. */
function has(group, id) {
    if (group.people.some((p) => p.id === id)) {
        return true;
    }
    const langs = group.langs || [];
    return langs.length > 0 && friendLangs(id).some((l) => langs.includes(l));
}
const anyOnline = (group) => [...onlineNow].some((id) => has(group, id));
/** Online friends that match a group only through their language (for the cards). */
export function languageMatches(group) {
    void onlineTick.value;
    if (!group.langs?.length) {
        return [];
    }
    const out = [];
    for (const id of onlineNow) {
        if (!group.people.some((p) => p.id === id) && has(group, id)) {
            const f = useFriendStore().friends.get(id);
            out.push({ id, name: f?.name || f?.ref?.displayName || id });
        }
    }
    return out;
}

function clearTimer(id) {
    const t = timers.get(id);
    if (t) {
        clearTimeout(t);
        timers.delete(id);
    }
}

function setPhase(rule, phase) {
    const now = Date.now();
    ruleState.value = {
        ...ruleState.value,
        [rule.id]: {
            phase,
            since: now,
            until: phase === 'waiting' ? now + Math.max(1, Number(rule.waitMin) || 10) * 60000 : 0
        }
    };
}

function startWaiting(rule) {
    setPhase(rule, 'waiting');
    clearTimer(rule.id);
    timers.set(
        rule.id,
        setTimeout(
            () => {
                timers.delete(rule.id);
                if (ruleState.value[rule.id]?.phase === 'waiting') {
                    setPhase(rule, 'fallback');
                    apply();
                }
            },
            Math.max(1, Number(rule.waitMin) || 10) * 60000
        )
    );
}

function endRule(rule) {
    clearTimer(rule.id);
    const next = { ...ruleState.value };
    delete next[rule.id];
    ruleState.value = next;
}

/** What status the rules want right now, or null for "leave it alone". */
function desired() {
    if (!statusRules.value.enabled) {
        return null;
    }
    // anyone from the keep away list online wins, whatever the rules are doing
    const keepAway = statusRules.value.avoid;
    if ((keepAway.people.length || keepAway.langs?.length) && anyOnline(keepAway)) {
        return { status: keepAway.status, desc: keepAway.desc, rule: { restore: true } };
    }
    for (const rule of statusRules.value.rules) {
        const st = ruleState.value[rule.id];
        if (!rule.enabled || !st) {
            continue;
        }
        if (st.phase === 'waiting') {
            return { status: rule.onlineStatus, desc: rule.onlineDesc, rule };
        }
        if (st.phase === 'fallback') {
            return { status: rule.fallbackStatus, desc: rule.fallbackDesc, rule };
        }
        if (st.phase === 'joined') {
            if (rule.joinedStatus === 'keep') {
                return { keep: true, rule };
            }
            return { status: rule.joinedStatus, desc: rule.joinedDesc, rule };
        }
    }
    return null;
}

let applyQueue = Promise.resolve();
/** One at a time: friends come online in bursts, and a second look while the first change is on its way took it for a change by hand. */
function apply() {
    applyQueue = applyQueue.then(applyNow).then(rememberBefore).catch((e) => console.error('status rules', e));
    return applyQueue;
}

async function applyNow() {
    const me = useUserStore().currentUser;
    if (!me?.id) {
        return;
    }
    if (before && beforeOwner !== me.id) {
        // you switched accounts: the old status belongs to the other one
        before = null;
        lastApplied = null;
        pausedByHand = false;
    }
    // you changed your status yourself since the rules last did: stay out of it
    if (lastApplied && me.status !== lastApplied.status) {
        pausedByHand = true;
    }
    const want = desired();
    if (!want) {
        if (Date.now() < settleUntil) {
            return;
        }
        // nothing active any more: put your status back if the last rule asked for that
        if (before && !pausedByHand && lastRuleRestores) {
            const prev = before;
            before = null;
            lastApplied = null;
            await userRequest.saveCurrentUser(prev).catch(() => {});
        } else {
            before = null;
            lastApplied = null;
        }
        pausedByHand = false;
        return;
    }
    lastRuleRestores = want.rule.restore;
    if (pausedByHand || want.keep) {
        return;
    }
    if (!before) {
        before = { status: me.status, statusDescription: me.statusDescription || '' };
        beforeOwner = me.id;
    }
    if (me.status === want.status && (!want.desc || me.statusDescription === want.desc)) {
        lastApplied = { status: want.status };
        return;
    }
    const params = { status: want.status };
    if (want.desc) {
        params.statusDescription = want.desc;
    }
    const earlier = lastApplied;
    lastApplied = { status: want.status };
    try {
        await userRequest.saveCurrentUser(params);
    } catch (e) {
        // VRChat refused: your status is still the old one, so do not mistake that for a change by hand
        lastApplied = earlier;
        console.warn('status rules', e);
    }
}

/** A friend came online or went offline (from the friend presence code). */
export async function statusRuleFriendChange(id, isOnline) {
    await initStatusRules();
    if (isOnline) {
        onlineNow.add(id);
    } else {
        onlineNow.delete(id);
    }
    onlineTick.value++;
    for (const rule of statusRules.value.rules) {
        if (!rule.enabled || !has(rule, id)) {
            continue;
        }
        const st = ruleState.value[rule.id];
        if (isOnline && !st) {
            startWaiting(rule);
        } else if (!isOnline && st && !anyOnline(rule)) {
            endRule(rule);
        }
    }
    // someone on the keep away list changed, the joined status may need to change too
    await apply();
}

/** Someone entered the instance you are in (from the game log). */
export async function statusRulePlayerJoined(id) {
    if (!id) {
        return;
    }
    await initStatusRules();
    let changed = false;
    for (const rule of statusRules.value.rules) {
        const st = ruleState.value[rule.id];
        if (rule.enabled && st && st.phase !== 'joined' && has(rule, id)) {
            clearTimer(rule.id);
            setPhase(rule, 'joined');
            changed = true;
        }
    }
    if (changed) {
        await apply();
    }
}
