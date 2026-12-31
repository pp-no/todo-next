'use server';

import bcrypt from 'bcryptjs';
import { AuthError } from 'next-auth';
import { redirect } from 'next/navigation';
import { auth, signIn, signOut } from '@/auth';
import { getUserByEmail, createUser } from '@/data/user';
import { getSafeCallbackUrl } from '@/utils/callbackUrl';

// サーバアクション内でエラーが起きた場合
export interface SignupFormState {
	error: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// MongoDB の duplicate key エラーかどうかを判定する
// 事前に getUserByEmail で重複チェックしていても、同時登録の競合で発生しうる
const isDuplicateKeyError = (error: unknown): boolean => {
	return (
		typeof error === 'object' &&
		error !== null &&
		'code' in error &&
		(error as { code: unknown }).code === 11000
	);
};

export const signup = async (
	prevState: SignupFormState,
	formData: FormData,
): Promise<SignupFormState> => {
	const name = (formData.get('name') as string | null)?.trim() ?? '';
	const email = (formData.get('email') as string | null)?.trim().toLowerCase() ?? '';
	const password = (formData.get('password') as string | null) ?? '';

	if (!name) {
		return { error: '名前を入力してください' };
	}

	if (name.length > 100) {
		return { error: '名前は100文字以内で入力してください' };
	}

	if (!EMAIL_REGEX.test(email)) {
		return { error: 'メールアドレスの形式が正しくありません' };
	}

	// bcrypt は72バイトを超える部分を切り捨てるため、マルチバイト文字も考慮してバイト数で判定する
	const passwordByteLength = new TextEncoder().encode(password).length;
	if (password.length < 8 || passwordByteLength > 72) {
		return { error: 'パスワードは8文字以上72バイト以内で入力してください' };
	}

	const existingUser = await getUserByEmail(email);

	if (existingUser) {
		return { error: 'このメールアドレスは既に登録されています' };
	}

	try {
		const passwordHash = await bcrypt.hash(password, 12);
		await createUser({ name, email, passwordHash });
	} catch (error) {
		if (isDuplicateKeyError(error)) {
			return { error: 'このメールアドレスは既に登録されています' };
		}

		console.error('ユーザー作成に失敗しました', error);
		return { error: 'アカウントの作成に失敗しました' };
	}

	// signIn は成功時に NEXT_REDIRECT を throw するため、
	// AuthError のみを捕まえて NEXT_REDIRECT を握りつぶさないようにする
	try {
		await signIn('credentials', { email, password, redirectTo: '/' });
	} catch (error) {
		if (error instanceof AuthError) {
			return { error: 'ログインに失敗しました' };
		}

		throw error;
	}

	// signIn が成功した場合は上の行で NEXT_REDIRECT が throw されるため、
	// この行には実際には到達しない（TypeScript の戻り値の型を満たすためのもの）
	return { error: '' };
};

export interface LoginFormState {
	error: string;
}

export const login = async (
	prevState: LoginFormState,
	formData: FormData,
): Promise<LoginFormState> => {
	const email = (formData.get('email') as string | null)?.trim().toLowerCase() ?? '';
	const password = (formData.get('password') as string | null) ?? '';

	if (!email || !password) {
		return { error: 'メールアドレスとパスワードを入力してください' };
	}

	const redirectTo = getSafeCallbackUrl(formData.get('callbackUrl'));

	// signup と同じく、AuthError だけを捕まえて NEXT_REDIRECT は通す
	try {
		await signIn('credentials', { email, password, redirectTo });
	} catch (error) {
		if (!(error instanceof AuthError)) {
			throw error;
		}

		// 登録の有無を推測されないよう、メールとパスワードのどちらが違うかは区別しない
		if (error.type === 'CredentialsSignin') {
			return { error: 'メールアドレスまたはパスワードが正しくありません' };
		}

		console.error('ログインに失敗しました', error);
		return { error: 'ログインに失敗しました' };
	}

	// signup と同じく、成功時はここに到達しない
	return { error: '' };
};

const OAUTH_PROVIDERS = ['github', 'google'];

export const loginWithOAuth = async (formData: FormData): Promise<void> => {
	// フォームの値は書き換えられるため、許可したプロバイダ以外は受け付けない
	const provider = formData.get('provider');
	if (typeof provider !== 'string' || !OAUTH_PROVIDERS.includes(provider)) {
		redirect('/login');
	}

	const redirectTo = getSafeCallbackUrl(formData.get('callbackUrl'));

	// ログイン中に OAuth を完了すると、メールが違っても現在のユーザーに連携されるため signIn しない
	const session = await auth();
	if (session?.user?.id) {
		redirect(redirectTo);
	}

	// signIn は NEXT_REDIRECT を throw するため、捕まえない
	await signIn(provider, { redirectTo });
};

export const logout = async (): Promise<void> => {
	await signOut({ redirectTo: '/login' });
};
