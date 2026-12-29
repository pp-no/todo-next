'use client';

import { signup, SignupFormState } from '@/actions/auth';
import Link from 'next/link';
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { PiUserPlusBold } from 'react-icons/pi';

// レンダーのたびに再生成されないようモジュールスコープに置く
const SubmitButton = () => {
	const { pending } = useFormStatus();
	return (
		<button type="submit" disabled={pending} className="btn-primary w-full mt-8">
			{pending ? (
				<>
					<div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
					<span>登録中...</span>
				</>
			) : (
				<>
					<PiUserPlusBold className="text-lg" />
					<span>登録する</span>
				</>
			)}
		</button>
	);
};

const SignupForm = () => {
	const initialState: SignupFormState = { error: '' };
	const [state, formAction] = useActionState(signup, initialState);

	return (
		<div className="max-w-md mx-auto px-4">
			{/* ヘッダー */}
			<div className="mb-8">
				<h1 className="font-hand text-3xl text-ink mb-1">新規登録</h1>
				<p className="text-ink-soft text-sm">名前・メールアドレス・パスワードを入力してください</p>
			</div>

			{/* フォーム */}
			<form action={formAction} className="sketch-card p-6">
				{state.error && (
					<div className="mb-6 p-4 bg-berry/10 border border-berry/40 rounded-2xl">
						<p className="text-berry text-sm font-bold">{state.error}</p>
					</div>
				)}

				<div className="mb-5">
					<label htmlFor="name" className="block text-sm font-bold text-ink mb-2">
						名前 <span className="text-berry">*</span>
					</label>
					<input
						type="text"
						id="name"
						name="name"
						required
						placeholder="お名前を入力"
						maxLength={100}
						className="field"
					/>
				</div>

				<div className="mb-5">
					<label htmlFor="email" className="block text-sm font-bold text-ink mb-2">
						メールアドレス <span className="text-berry">*</span>
					</label>
					<input
						type="email"
						id="email"
						name="email"
						required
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
						minLength={8}
						maxLength={72}
						placeholder="8文字以上"
						className="field"
					/>
					<p className="text-xs text-ink-soft mt-1">8文字以上72文字以内</p>
				</div>

				<SubmitButton />
			</form>

			<p className="mt-6 text-center text-sm text-ink-soft">
				アカウントをお持ちの方は{' '}
				<Link href="/login" className="font-bold text-ink underline">
					ログイン
				</Link>
			</p>
		</div>
	);
};

export default SignupForm;
