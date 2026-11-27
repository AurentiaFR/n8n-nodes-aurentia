import { createHmac, timingSafeEqual } from 'crypto';

/**
 * Vérifie `X-Aurentia-Signature: t=<secondes>,v1=<HMAC-SHA256 hex de « t.corps »>` (même règle que
 * `verifyWebhookSignature` côté Aurentia, `lib/automations/webhook.ts`) : signature exacte et fraîche (5 minutes).
 */
export function verifyAurentiaSignature(secret: string, header: string, rawBody: string, nowSec: number, toleranceSec = 300): boolean {
	if (!secret || !header) return false;
	const parts: Record<string, string> = {};
	for (const piece of header.split(',')) {
		const at = piece.indexOf('=');
		if (at > 0) parts[piece.slice(0, at).trim()] = piece.slice(at + 1).trim();
	}
	const t = Number(parts.t);
	if (!Number.isFinite(t) || Math.abs(nowSec - t) > toleranceSec || !/^[0-9a-f]{64}$/i.test(parts.v1 ?? '')) return false;
	const expected = createHmac('sha256', secret).update(`${t}.${rawBody}`).digest();
	const given = Buffer.from(parts.v1, 'hex');
	return expected.length === given.length && timingSafeEqual(expected, given);
}
