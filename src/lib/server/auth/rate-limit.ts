// In-memory throttles (one Node process, so no shared store needed). Fixed window per key.
//
// Every limiter here keys on getClientAddress(). That is only meaningful when the proxy in front
// passes the real client IP (deploy/Caddyfile sets X-Real-IP from CF-Connecting-IP for Tunnel
// traffic); otherwise every visitor looks like 127.0.0.1 and a per-IP limit becomes a global one.

interface Entry {
	count: number;
	resetAt: number;
}

export interface Limiter {
	/** True once `max` hits have been recorded for this key inside the current window. */
	isLimited(key: string): boolean;
	hit(key: string): void;
	clear(key: string): void;
}

export function createLimiter({ max, windowMs }: { max: number; windowMs: number }): Limiter {
	const entries = new Map<string, Entry>();
	let nextSweep = Date.now() + windowMs;

	// Expired keys are dropped once per window, so random usernames can't grow the map forever.
	function sweep(now: number) {
		if (now < nextSweep) return;
		nextSweep = now + windowMs;
		for (const [key, e] of entries) if (e.resetAt <= now) entries.delete(key);
	}

	return {
		isLimited(key) {
			const now = Date.now();
			sweep(now);
			const e = entries.get(key);
			return !!e && e.resetAt > now && e.count >= max;
		},
		hit(key) {
			const now = Date.now();
			sweep(now);
			const e = entries.get(key);
			if (!e || e.resetAt <= now) entries.set(key, { count: 1, resetAt: now + windowMs });
			else e.count++;
		},
		clear(key) {
			entries.delete(key);
		}
	};
}

const MINUTE = 60 * 1000;

/** Wrong passwords for one username from one address. Cleared on a successful sign-in. */
export const loginPerAccount = createLimiter({ max: 5, windowMs: 15 * MINUTE });

/**
 * Wrong passwords from one address across ALL usernames, so cycling usernames doesn't bypass the
 * limit above. Each failed attempt costs a full scrypt (~128 MiB, ~0.3 s), so this also caps how
 * much server work one address can demand. Never cleared by a success.
 */
export const loginPerAddress = createLimiter({ max: 30, windowMs: 15 * MINUTE });

/** Wrong reference/LRN/birthdate combinations on the student status page. */
export const statusLookup = createLimiter({ max: 5, windowMs: 15 * MINUTE });

/**
 * Accepted enrollment applications from one address. Block applications take real seats the
 * moment they are submitted, so this bounds how fast one source can fill sections with fake
 * applications. Generous because a household, school lab or mobile carrier (CGNAT) can share one
 * address; only successful submissions count, never validation errors.
 */
export const enrollPerAddress = createLimiter({ max: 10, windowMs: 60 * MINUTE });
