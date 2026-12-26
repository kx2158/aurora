export function createRateLimiter({ limitPerInterval, intervalMs }) {
    const stamps = [];

    async function throttle() {
        while (true) {
            const now = Date.now();
            while (stamps.length && now - stamps[0] >= intervalMs) {
                stamps.shift();
            }
            if (stamps.length < limitPerInterval) {
                stamps.push(now);
                return;
            }
            // look again after waiting: several callers can wait for the same free slot
            const wait = intervalMs - (now - stamps[0]);
            await new Promise((resolve) => setTimeout(resolve, wait));
        }
    }

    return {
        async schedule(fn) {
            await throttle();
            return fn();
        },
        async wait() {
            await throttle();
        },
        clear() {
            stamps.length = 0;
        }
    };
}
