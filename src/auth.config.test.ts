import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import type { Session } from 'next-auth';
import { authConfig } from '@/auth.config';

const loggedIn: Session = { user: { id: 'user-a' }, expires: '2099-01-01T00:00:00.000Z' };

const authorize = (path: string, auth: Session | null) =>
	authConfig.callbacks.authorized({
		auth,
		request: new NextRequest(`http://localhost:3000${path}`),
	});

const redirectedTo = (result: boolean | Response) => {
	expect(result).toBeInstanceOf(Response);
	const url = new URL((result as Response).headers.get('location') as string);
	return `${url.pathname}${url.search}`;
};

describe('authorized（proxy のリダイレクト判定）', () => {
	it.each(['/', '/completed', '/expired', '/new', '/edit/abc'])(
		'未ログインで %s を開くと、戻り先を付けて /login へ移す',
		path => {
			expect(redirectedTo(authorize(path, null))).toBe(
				`/login?callbackUrl=${encodeURIComponent(path)}`,
			);
		},
	);

	it('戻り先にはクエリも含める', () => {
		expect(redirectedTo(authorize('/completed?page=2', null))).toBe(
			`/login?callbackUrl=${encodeURIComponent('/completed?page=2')}`,
		);
	});

	it('ユーザー ID のないセッションは未ログインとして扱う', () => {
		const withoutId = { user: {}, expires: loggedIn.expires } as Session;

		expect(redirectedTo(authorize('/', withoutId))).toBe('/login?callbackUrl=%2F');
	});

	it.each(['/login', '/signup'])('未ログインでも %s は開ける', path => {
		expect(authorize(path, null)).toBe(true);
	});

	it.each(['/login', '/signup'])('ログイン済みで %s を開くと / へ移す', path => {
		expect(redirectedTo(authorize(path, loggedIn))).toBe('/');
	});

	it.each(['/', '/edit/abc'])('ログイン済みなら %s は開ける', path => {
		expect(authorize(path, loggedIn)).toBe(true);
	});
});

describe('signIn（ログインを許可するかの判定）', () => {
	const signIn = (provider: string, email?: string) =>
		authConfig.callbacks.signIn({
			user: { email },
			account: { provider, providerAccountId: '1', type: 'oauth' },
		});

	it.each(['github', 'google'])('%s はメールがあれば許可する', provider => {
		expect(signIn(provider, 'user@example.com')).toBe(true);
	});

	it.each(['github', 'google'])('%s はメールがなければ拒否する', provider => {
		expect(signIn(provider)).toBe(false);
	});

	it('credentials は authorize で確認済みなので許可する', () => {
		expect(signIn('credentials')).toBe(true);
	});
});
