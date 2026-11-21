'use server';

import bcrypt from 'bcryptjs';
import { AuthError } from 'next-auth';
import { signIn } from '@/auth';
import { getUserByEmail, createUser } from '@/data/user';

// サーバアクション内でエラーが起きた場合
export interface SignupFormState {
	error: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// MongoDB の duplicate key エラーかどうかを判定する
// 事前に getUserByEmail で重複チェックしていても、同時登録の競合で発生しうる
const isDuplicateKeyError = (error: unknown): boolean => {
	return typeof error === 'object' && error !== null && 'code' in error && (error as { code: unknown }).code === 11000;
};

export const signup = async (prevState: SignupFormState, formData: FormData): Promise<SignupFormState> => {
	const name = (formData.get('name') as string | null)?.trim() ?? '';
	const email = (formData.get('email') as string | null)?.trim().toLowerCase() ?? '';
	const password = (formData.get('password') as string | null) ?? '';

	if (!name) {
		return { error: '名前を入力してください' };
	}

	if (!EMAIL_REGEX.test(email)) {
		return { error: 'メールアドレスの形式が正しくありません' };
	}

	// bcrypt は72バイトを超える部分を切り捨てるため、上限も設ける
	if (password.length < 8 || password.length > 72) {
		return { error: 'パスワードは8文字以上72文字以内で入力してください' };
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

	return prevState;
};
