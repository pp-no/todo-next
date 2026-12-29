import { describe, expect, it, vi } from 'vitest';
import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server';

// ここで検証するのは matcher だけなので、next-auth の初期化は差し替える
vi.mock('next-auth', () => ({
	default: () => ({ auth: vi.fn() }),
}));

import { config } from '@/proxy';

const matches = (path: string, headers?: Record<string, string>) =>
	unstable_doesMiddlewareMatch({ config, url: `http://localhost:3000${path}`, headers });

describe('proxy の matcher', () => {
	it.each(['/', '/completed', '/new', '/edit/abc', '/login', '/signup'])(
		'画面 %s には適用する',
		(path) => {
			expect(matches(path)).toBe(true);
		},
	);

	it.each([
		'/api/auth/session',
		'/_next/static/chunks/main.js',
		'/_next/image',
		'/favicon.ico',
		'/next.svg',
	])('%s には適用しない', (path) => {
		expect(matches(path)).toBe(false);
	});

	// proxy が Server Action のリクエストでセッション Cookie を再発行すると、
	// ログアウトで削除した Cookie が復活しうる。認可は DAL が担うので対象から外す。
	it('Server Action のリクエストには適用しない', () => {
		expect(matches('/', { 'next-action': 'abc123' })).toBe(false);
	});
});
