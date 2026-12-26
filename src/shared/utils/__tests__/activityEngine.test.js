import {
    buildSessionsFromEvents as engineSessionsFromEvents,
    buildSessionsFromGamelog,
    clipSessionsToRange
} from '../activityEngine.js';

const buildSessionsFromEvents = (events) => engineSessionsFromEvents(events).sessions;
const filterSessionsByPeriod = (sessions, cutoffMs) => clipSessionsToRange(sessions, cutoffMs, Date.now());

// Helper: create a UTC date string
function utc(dateStr) {
    return new Date(dateStr).toISOString();
}

// Helper: create a timestamp from UTC string
function ts(dateStr) {
    return new Date(dateStr).getTime();
}

describe('buildSessionsFromEvents', () => {
    test('returns empty array for empty input', () => {
        expect(buildSessionsFromEvents([])).toEqual([]);
    });

    test('builds a single session from Online→Offline pair', () => {
        const events = [
            { created_at: utc('2025-01-06T10:00:00Z'), type: 'Online' },
            { created_at: utc('2025-01-06T12:00:00Z'), type: 'Offline' }
        ];
        const result = buildSessionsFromEvents(events);
        expect(result).toEqual([
            {
                start: ts('2025-01-06T10:00:00Z'),
                end: ts('2025-01-06T12:00:00Z')
            }
        ]);
    });

    test('builds multiple sessions', () => {
        const events = [
            { created_at: utc('2025-01-06T10:00:00Z'), type: 'Online' },
            { created_at: utc('2025-01-06T12:00:00Z'), type: 'Offline' },
            { created_at: utc('2025-01-06T14:00:00Z'), type: 'Online' },
            { created_at: utc('2025-01-06T16:00:00Z'), type: 'Offline' }
        ];
        const result = buildSessionsFromEvents(events);
        expect(result).toHaveLength(2);
        expect(result[0]).toEqual({
            start: ts('2025-01-06T10:00:00Z'),
            end: ts('2025-01-06T12:00:00Z')
        });
        expect(result[1]).toEqual({
            start: ts('2025-01-06T14:00:00Z'),
            end: ts('2025-01-06T16:00:00Z')
        });
    });

    test('handles consecutive Online events (closes previous session)', () => {
        const events = [
            { created_at: utc('2025-01-06T10:00:00Z'), type: 'Online' },
            { created_at: utc('2025-01-06T12:00:00Z'), type: 'Online' },
            { created_at: utc('2025-01-06T14:00:00Z'), type: 'Offline' }
        ];
        const result = buildSessionsFromEvents(events);
        expect(result).toHaveLength(2);
        expect(result[0]).toEqual({
            start: ts('2025-01-06T10:00:00Z'),
            end: ts('2025-01-06T12:00:00Z')
        });
        expect(result[1]).toEqual({
            start: ts('2025-01-06T12:00:00Z'),
            end: ts('2025-01-06T14:00:00Z')
        });
    });

    test('ignores Offline without preceding Online', () => {
        const events = [
            { created_at: utc('2025-01-06T10:00:00Z'), type: 'Offline' },
            { created_at: utc('2025-01-06T12:00:00Z'), type: 'Online' },
            { created_at: utc('2025-01-06T14:00:00Z'), type: 'Offline' }
        ];
        const result = buildSessionsFromEvents(events);
        expect(result).toHaveLength(1);
        expect(result[0]).toEqual({
            start: ts('2025-01-06T12:00:00Z'),
            end: ts('2025-01-06T14:00:00Z')
        });
    });

    test('does not close session if no Offline follows', () => {
        const events = [{ created_at: utc('2025-01-06T10:00:00Z'), type: 'Online' }];
        const result = buildSessionsFromEvents(events);
        expect(result).toEqual([]);
    });
});

describe('buildSessionsFromGamelog', () => {
    test('returns empty array for empty input', () => {
        expect(buildSessionsFromGamelog([])).toEqual([]);
    });

    test('estimates duration from next row when time=0', () => {
        const rows = [
            { created_at: utc('2025-01-06T10:00:00Z'), time: 0 },
            { created_at: utc('2025-01-06T12:00:00Z'), time: 3600000 }
        ];
        const result = buildSessionsFromGamelog(rows);
        // First session: estimated end = next row start (12:00)
        // Second session: 12:00 + 1h = 13:00
        // Gap between them is 0ms, so they merge
        expect(result).toHaveLength(1);
        expect(result[0].start).toBe(ts('2025-01-06T10:00:00Z'));
        expect(result[0].end).toBe(ts('2025-01-06T13:00:00Z'));
    });

    test('caps duration at 24h for last row with time=0', () => {
        const now = Date.now();
        const longAgo = new Date(now - 48 * 3600000).toISOString(); // 48h ago
        const rows = [{ created_at: longAgo, time: 0 }];
        const result = buildSessionsFromGamelog(rows);
        expect(result).toHaveLength(1);
        const duration = result[0].end - result[0].start;
        expect(duration).toBe(24 * 3600000);
    });

    test('merges adjacent sessions within default gap (5min)', () => {
        const rows = [
            { created_at: utc('2025-01-06T10:00:00Z'), time: 3600000 }, // 10:00-11:00
            { created_at: utc('2025-01-06T11:03:00Z'), time: 3600000 } // 11:03-12:03 (3min gap)
        ];
        const result = buildSessionsFromGamelog(rows);
        expect(result).toHaveLength(1);
        expect(result[0].start).toBe(ts('2025-01-06T10:00:00Z'));
        expect(result[0].end).toBe(ts('2025-01-06T12:03:00Z'));
    });

    test('does not merge sessions with gap exceeding mergeGapMs', () => {
        const rows = [
            { created_at: utc('2025-01-06T10:00:00Z'), time: 3600000 }, // 10:00-11:00
            { created_at: utc('2025-01-06T12:00:00Z'), time: 3600000 } // 12:00-13:00 (1h gap)
        ];
        const result = buildSessionsFromGamelog(rows);
        expect(result).toHaveLength(2);
    });

    test('respects custom mergeGapMs', () => {
        const rows = [
            { created_at: utc('2025-01-06T10:00:00Z'), time: 3600000 }, // 10:00-11:00
            { created_at: utc('2025-01-06T11:03:00Z'), time: 3600000 } // 11:03-12:03
        ];
        // Custom gap: 1 minute → should NOT merge (3min gap > 1min threshold)
        const result = buildSessionsFromGamelog(rows, 60000);
        expect(result).toHaveLength(2);
    });
});

describe('clipSessionsToRange', () => {
    const sessions = [
        { start: ts('2025-01-01T00:00:00Z'), end: ts('2025-01-01T02:00:00Z') },
        { start: ts('2025-01-10T00:00:00Z'), end: ts('2025-01-10T02:00:00Z') },
        { start: ts('2025-01-20T00:00:00Z'), end: ts('2025-01-20T02:00:00Z') }
    ];

    test('returns all sessions when cutoff is before all', () => {
        const cutoff = ts('2024-12-01T00:00:00Z');
        const result = filterSessionsByPeriod(sessions, cutoff);
        expect(result).toHaveLength(3);
    });

    test('filters out sessions ending before cutoff', () => {
        const cutoff = ts('2025-01-05T00:00:00Z');
        const result = filterSessionsByPeriod(sessions, cutoff);
        expect(result).toHaveLength(2);
        expect(result[0].start).toBe(ts('2025-01-10T00:00:00Z'));
    });

    test('clamps session start to cutoff when session spans cutoff', () => {
        const cutoff = ts('2025-01-10T01:00:00Z'); // mid-session
        const result = filterSessionsByPeriod(sessions, cutoff);
        expect(result).toHaveLength(2);
        // First result should have start clamped to cutoff
        expect(result[0].start).toBe(cutoff);
        expect(result[0].end).toBe(ts('2025-01-10T02:00:00Z'));
    });

    test('returns empty for all sessions before cutoff', () => {
        const cutoff = ts('2025-02-01T00:00:00Z');
        const result = filterSessionsByPeriod(sessions, cutoff);
        expect(result).toHaveLength(0);
    });
});
