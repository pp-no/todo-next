'use client';

import { login, LoginFormState } from '@/actions/auth';
import OAuthButtons from '@/components/OAuthButtons/OAuthButtons';
import Link from 'next/link';
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { PiSignInBold } from 'react-icons/pi';

// レンダーのたびに再生成されないようモジュールスコープに置く
const SubmitButton = () => {
	const { pending } = useFormStatus();
	return (
		<button type="submit" disabled={pending} className="btn-primary w-full mt-8">
			{pending ? (
				<>
					<div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
					<span>ログイン中...</span>
				</>
			) : (
				<>
					<PiSignInBold className="text-lg" />
					<span>ログイン</span>
				</>
			)}
		</button>
	);
};

interface LoginFormProps {
	callbackUrl: string;
	// OAuth ログインの失敗で戻ってきたときの案内
	errorMessage: string | null;
}

const LoginForm = ({ callbackUrl, errorMessage }: LoginFormProps) => {
	const initialState: LoginFormState = { error: '' };
	const [state, formAction] = useActionState(login, initialState);
	// フォームを送信した後は、その結果を優先する
	const error = state.error || errorMessage;

	return (
		<div className="max-w-md mx-auto px-4">
			{/* ヘッダー */}
			<div className="mb-8">
				<h1 className="font-hand text-3xl text-ink mb-1">ログイン</h1>
				<p className="text-ink-soft text-sm">メールアドレスとパスワードを入力してください</p>
			</div>

			{/* フォーム */}
			<form action={formAction} className="sketch-card p-6">
				{error && (
					<div role="alert" className="mb-6 p-4 bg-berry/10 border border-berry/40 rounded-2xl">
						<p className="text-berry text-sm font-bold">{error}</p>
					</div>
				)}

				<input type="hidden" name="callbackUrl" value={callbackUrl} />

				<div className="mb-5">
					<label htmlFor="email" className="block text-sm font-bold text-ink mb-2">
						メールアドレス <span className="text-berry">*</span>
					</label>
					<input
						type="email"
						id="email"
						name="email"
						required
						autoComplete="email"
						placeholder="example@example.com"
						className="field"
					/>
				</div>

				<div className="mb-6">
					<label htmlFor="password" className="block text-sm font-bold text-ink mb-2">
						パスワード <span className="text-berry">*</span>
					</label>
					<input
						type="password"
						id="password"
						name="password"
						required
						autoComplete="current-password"
						className="field"
					/>
				</div>

				<SubmitButton />
			</form>

			<OAuthButtons callbackUrl={callbackUrl} />

			<p className="mt-6 text-center text-sm text-ink-soft">
				アカウントをお持ちでない方は{' '}
				<Link href="/signup" className="font-bold text-ink underline">
					新規登録
				</Link>
			</p>
		</div>
	);
};

export default LoginForm;
