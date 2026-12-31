import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { Session } from 'next-auth';

vi.mock('@/auth', () => ({
	auth: vi.fn(),
	signIn: vi.fn(),
	signOut: vi.fn(),
}));
// 実物の redirect と同じく、例外を投げて後続の処理を止める
vi.mock('next/navigation', () => ({
	redirect: vi.fn((url: string) => {
		throw new Error(`NEXT_REDIRECT ${url}`);
	}),
}));
vi.mock('@/data/user', () => ({
	getUserByEmail: vi.fn(),
	createUser: vi.fn(),
}));
// next-auth 本体は next/server を拡張子なしで import するため Vitest では読み込めない。
// next-auth が re-export しているのと同じ AuthError を @auth/core から差し込む。
vi.mock('next-auth', async () => {
	const { AuthError } = await import('@auth/core/errors');
	return { AuthError };
});

import { CredentialsSignin, CallbackRouteError } from '@auth/core/errors';
import { redirect } from 'next/navigation';
import { auth, signIn, signOut } from '@/auth';
import { login, loginWithOAuth, logout } from '@/actions/auth';

const mockedSignIn = vi.mocked(signIn);
// auth は複数の呼び出しシグネチャを持つため、引数なしでセッションを返す型に絞る
const mockedAuth = vi.mocked(auth) as unknown as Mock<() => Promise<Session | null>>;

const form = (entries: Record<string, string>) => {
	const formData = new FormData();
	for (const [key, value] of Object.entries(entries)) {
		formData.set(key, value);
	}
	return formData;
};

const credentials = { email: ' User@Example.com ', password: 'password123' };

describe('login', () => {
	beforeEach(() => {
		vi.resetAllMocks();
	});

	it('メールアドレスを正規化して signIn し、戻り先を渡す', async () => {
		await login({ error: '' }, form({ ...credentials, callbackUrl: '/completed' }));

		expect(mockedSignIn).toHaveBeenCalledWith('credentials', {
			email: 'user@example.com',
			password: 'password123',
			redirectTo: '/completed',
		});
	});

	it('外部サイトの戻り先は / に置き換える', async () => {
		await login({ error: '' }, form({ ...credentials, callbackUrl: 'https://evil.example' }));

		expect(mockedSignIn).toHaveBeenCalledWith(
			'credentials',
			expect.objectContaining({ redirectTo: '/' }),
		);
	});

	it.each([
		['メールアドレス', { email: '', password: 'password123' }],
		['パスワード', { email: 'user@example.com', password: '' }],
	])('%s が空なら signIn せずエラーを返す', async (_label, entries) => {
		const state = await login({ error: '' }, form(entries));

		expect(state.error).toBe('メールアドレスとパスワードを入力してください');
		expect(mockedSignIn).not.toHaveBeenCalled();
	});

	it('認証に失敗したら、どちらが違うか区別せずに知らせる', async () => {
		mockedSignIn.mockRejectedValue(new CredentialsSignin());

		const state = await login({ error: '' }, form(credentials));

		expect(state.error).toBe('メールアドレスまたはパスワードが正しくありません');
	});

	it('認証情報以外の失敗は別のメッセージにし、ログに残す', async () => {
		const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
		mockedSignIn.mockRejectedValue(new CallbackRouteError());

		const state = await login({ error: '' }, form(credentials));

		expect(state.error).toBe('ログインに失敗しました');
		expect(consoleError).toHaveBeenCalled();
		consoleError.mockRestore();
	});

	it('成功時の NEXT_REDIRECT は握りつぶさない', async () => {
		mockedSignIn.mockRejectedValue(new Error('NEXT_REDIRECT'));

		await expect(login({ error: '' }, form(credentials))).rejects.toThrow('NEXT_REDIRECT');
	});
});

describe('loginWithOAuth', () => {
	beforeEach(() => {
		vi.resetAllMocks();
		// resetAllMocks で実装が消えるため、例外を投げる動きを入れ直す
		vi.mocked(redirect).mockImplementation(url => {
			throw new Error(`NEXT_REDIRECT ${url}`);
		});
	});

	it.each(['github', 'google'])('%s の signIn に戻り先を渡す', async provider => {
		await loginWithOAuth(form({ provider, callbackUrl: '/completed' }));

		expect(mockedSignIn).toHaveBeenCalledWith(provider, { redirectTo: '/completed' });
	});

	it('外部サイトの戻り先は / に置き換える', async () => {
		await loginWithOAuth(form({ provider: 'github', callbackUrl: 'https://evil.example' }));

		expect(mockedSignIn).toHaveBeenCalledWith('github', { redirectTo: '/' });
	});

	it.each(['credentials', 'unknown', ''])(
		'provider が %j なら signIn せず /login へ移す',
		async provider => {
			await expect(loginWithOAuth(form({ provider }))).rejects.toThrow('NEXT_REDIRECT /login');
			expect(mockedSignIn).not.toHaveBeenCalled();
		},
	);

	it('ログイン済みなら signIn せず戻り先へ移す', async () => {
		mockedAuth.mockResolvedValue({ user: { id: 'user-a' }, expires: '2099-01-01T00:00:00.000Z' });

		await expect(
			loginWithOAuth(form({ provider: 'github', callbackUrl: '/completed' })),
		).rejects.toThrow('NEXT_REDIRECT /completed');
		expect(mockedSignIn).not.toHaveBeenCalled();
	});

	it('signIn が投げる NEXT_REDIRECT は握りつぶさない', async () => {
		mockedSignIn.mockRejectedValue(new Error('NEXT_REDIRECT'));

		await expect(loginWithOAuth(form({ provider: 'github' }))).rejects.toThrow('NEXT_REDIRECT');
	});
});

describe('logout', () => {
	it('signOut して /login へ移す', async () => {
		await logout();

		expect(signOut).toHaveBeenCalledWith({ redirectTo: '/login' });
	});
});
