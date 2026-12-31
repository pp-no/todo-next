// OAuth ログインの結合テスト。
// GitHub プロバイダ・authConfig・MongoDBAdapter・@auth/core の Auth() は実物を使い、
// GitHub への通信（fetch）だけを差し替える。
// next-auth 本体は Vitest で読み込めないため、@auth/core を直接呼ぶ。
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Auth, setEnvDefaults, skipCSRFCheck, type AuthConfig } from '@auth/core';
import { MongoDBAdapter } from '@auth/mongodb-adapter';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { authConfig } from '@/auth.config';
import { UserModel } from '@/models/user';
import { connectDb } from '@/utils/database';

const ORIGIN = 'http://localhost:3000';
const NOT_LINKED = `${ORIGIN}/login?error=OAuthAccountNotLinked`;

const createConfig = () => {
	const config: AuthConfig = {
		...authConfig,
		basePath: '/api/auth',
		// auth.ts と同じ作り方
		adapter: MongoDBAdapter(async () => {
			await connectDb();
			return mongoose.connection.getClient();
		}),
		skipCSRFCheck,
		// 失敗系のケースでコンソールが埋まらないようにする
		logger: { error: () => {}, warn: () => {}, debug: () => {} },
	};
	setEnvDefaults(
		{
			AUTH_SECRET: 'test-secret-test-secret-test-secret',
			AUTH_GITHUB_ID: 'dummy-github-id',
			AUTH_GITHUB_SECRET: 'dummy-github-secret',
			AUTH_GOOGLE_ID: 'dummy-google-id',
			AUTH_GOOGLE_SECRET: 'dummy-google-secret',
		},
		config,
	);
	return config;
};

interface GitHubUser {
	// /user が返す公開メール
	email: string | null;
	// /user/emails の応答。null ならメールを取得できない（403）
	emails?: { email: string; primary: boolean }[] | null;
	tokenFails?: boolean;
}

let githubUser: GitHubUser;
let unexpectedRequests: string[];

const fakeFetch = async (input: string | URL | Request) => {
	const url = input instanceof Request ? input.url : String(input);

	if (url === 'https://github.com/login/oauth/access_token') {
		if (githubUser.tokenFails) {
			return Response.json({ error: 'bad_verification_code' }, { status: 400 });
		}
		return Response.json({
			access_token: 'dummy-access-token',
			refresh_token: 'dummy-refresh-token',
			token_type: 'bearer',
			scope: 'read:user user:email',
		});
	}
	if (url === 'https://api.github.com/user') {
		return Response.json({ id: 12345, login: 'octocat', name: null, email: githubUser.email });
	}
	if (url === 'https://api.github.com/user/emails') {
		return githubUser.emails
			? Response.json(githubUser.emails)
			: Response.json({ message: 'Forbidden' }, { status: 403 });
	}

	unexpectedRequests.push(url);
	throw new Error(`想定外の通信: ${url}`);
};

const cookiesFrom = (response: Response) =>
	response.headers
		.getSetCookie()
		.map(cookie => cookie.split(';')[0])
		.filter(pair => !pair.endsWith('='));

const hasSessionCookie = (response: Response) =>
	cookiesFrom(response).some(pair => pair.startsWith('authjs.session-token'));

// ボタンを押してから GitHub から戻ってくるまでを再現する
const loginWithGitHub = async ({ callbackUrl = '/', query = 'code=dummy-code' } = {}) => {
	const start = await Auth(
		new Request(`${ORIGIN}/api/auth/signin/github`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
			body: new URLSearchParams({ callbackUrl }),
		}),
		createConfig(),
	);
	expect(start.headers.get('location')).toMatch(/^https:\/\/github\.com\/login\/oauth\/authorize\?/);

	return Auth(
		new Request(`${ORIGIN}/api/auth/callback/github?${query}`, {
			headers: { cookie: cookiesFrom(start).join('; ') },
		}),
		createConfig(),
	);
};

const getSession = async (loginResponse: Response) => {
	const response = await Auth(
		new Request(`${ORIGIN}/api/auth/session`, {
			headers: { cookie: cookiesFrom(loginResponse).join('; ') },
		}),
		createConfig(),
	);
	return response.json();
};

const collection = (name: 'users' | 'accounts') => mongoose.connection.db!.collection(name);

let mongoServer: MongoMemoryServer;

beforeAll(async () => {
	mongoServer = await MongoMemoryServer.create();
	// .env の実際の DB_URI には絶対に接続しないよう、メモリサーバーの URI で上書きする
	process.env.DB_URI = mongoServer.getUri();
	await mongoose.connect(process.env.DB_URI);
	// email の一意インデックスができてから始める
	await UserModel.init();
});

beforeEach(() => {
	githubUser = { email: 'user@example.com' };
	unexpectedRequests = [];
	vi.stubGlobal('fetch', vi.fn(fakeFetch));
});

afterEach(async () => {
	vi.unstubAllGlobals();
	await collection('users').deleteMany({});
	await collection('accounts').deleteMany({});
	expect(unexpectedRequests).toEqual([]);
});

afterAll(async () => {
	await mongoose.disconnect();
	await mongoServer.stop();
});

describe('OAuth ログイン', () => {
	it('a. パスワード登録済みのメールは、連携せずに拒否する', async () => {
		await UserModel.create({
			name: '既存ユーザー',
			email: 'user@example.com',
			passwordHash: 'dummy-hash',
		});
		// 大文字が混じっていても同じメールとして扱われることを確かめる
		githubUser = { email: 'User@Example.com' };

		const response = await loginWithGitHub();

		expect(response.headers.get('location')).toBe(NOT_LINKED);
		expect(await collection('users').countDocuments()).toBe(1);
		expect(await collection('accounts').countDocuments()).toBe(0);
		expect(hasSessionCookie(response)).toBe(false);
	});

	it('b. Google で登録済みのメールも、連携せずに拒否する', async () => {
		const { insertedId } = await collection('users').insertOne({
			name: 'Google ユーザー',
			email: 'user@example.com',
			emailVerified: null,
		});
		await collection('accounts').insertOne({
			provider: 'google',
			providerAccountId: 'google-1',
			type: 'oidc',
			userId: insertedId,
		});

		const response = await loginWithGitHub();

		expect(response.headers.get('location')).toBe(NOT_LINKED);
		expect(await collection('users').countDocuments()).toBe(1);
		expect(await collection('accounts').countDocuments()).toBe(1);
		expect(hasSessionCookie(response)).toBe(false);
	});

	it('c. 初回はユーザーを作成し、2回目は同じユーザーでログインする', async () => {
		githubUser = { email: null, emails: [{ email: 'User@Example.com', primary: true }] };

		const first = await loginWithGitHub();
		const second = await loginWithGitHub();

		const users = await collection('users').find().toArray();
		expect(users).toHaveLength(1);
		expect(users[0]).toMatchObject({ name: 'octocat', email: 'user@example.com' });
		expect(await collection('accounts').countDocuments()).toBe(1);
		for (const response of [first, second]) {
			expect(response.headers.get('location')).toBe(`${ORIGIN}/`);
			expect((await getSession(response)).user.id).toBe(users[0]._id.toString());
		}
	});

	it('d. accounts にトークンを保存しない', async () => {
		await loginWithGitHub();

		const account = await collection('accounts').findOne();
		expect(Object.keys(account!).sort()).toEqual([
			'_id',
			'provider',
			'providerAccountId',
			'type',
			'userId',
		]);
	});

	it('e. メールを取得できないログインは拒否し、ユーザーを作らない', async () => {
		githubUser = { email: null, emails: null };

		const response = await loginWithGitHub();

		expect(response.headers.get('location')).toBe(`${ORIGIN}/login?error=AccessDenied`);
		expect(await collection('users').countDocuments()).toBe(0);
		expect(await collection('accounts').countDocuments()).toBe(0);
		expect(hasSessionCookie(response)).toBe(false);
	});

	it('f. GitHub で許可を拒否すると /login に戻る', async () => {
		const response = await loginWithGitHub({ query: 'error=access_denied' });

		expect(response.headers.get('location')).toBe(`${ORIGIN}/login?error=OAuthCallbackError`);
		expect(hasSessionCookie(response)).toBe(false);
	});

	it('f. トークン交換に失敗すると /login に戻る', async () => {
		githubUser = { email: 'user@example.com', tokenFails: true };

		const response = await loginWithGitHub();

		expect(response.headers.get('location')).toBe(`${ORIGIN}/login?error=Configuration`);
		expect(await collection('users').countDocuments()).toBe(0);
		expect(hasSessionCookie(response)).toBe(false);
	});

	it('g. ログイン後は callbackUrl に戻る', async () => {
		const response = await loginWithGitHub({ callbackUrl: '/completed' });

		expect(response.headers.get('location')).toBe(`${ORIGIN}/completed`);
	});
});
