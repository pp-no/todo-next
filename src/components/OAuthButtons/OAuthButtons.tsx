'use client';

import { loginWithOAuth } from '@/actions/auth';
import { useFormStatus } from 'react-dom';
import type { IconType } from 'react-icons';
import { PiGithubLogoBold, PiGoogleLogoBold } from 'react-icons/pi';

interface OAuthButtonProps {
	Icon: IconType;
	label: string;
}

// useFormStatus は form の内側でしか状態を取れないため、ボタンを分ける
const OAuthButton = ({ Icon, label }: OAuthButtonProps) => {
	const { pending } = useFormStatus();
	return (
		<button type="submit" disabled={pending} className="btn-ghost w-full">
			<Icon className="text-lg" />
			<span>{label}</span>
		</button>
	);
};

const PROVIDERS = [
	{ id: 'github', Icon: PiGithubLogoBold, label: 'GitHubでログイン' },
	{ id: 'google', Icon: PiGoogleLogoBold, label: 'Googleでログイン' },
];

const OAuthButtons = ({ callbackUrl }: { callbackUrl: string }) => {
	return (
		<div className="mt-4 space-y-3">
			{PROVIDERS.map(({ id, Icon, label }) => (
				// 引数の束縛はせず、値は hidden で渡す（JavaScript なしでも送信できる）
				<form key={id} action={loginWithOAuth}>
					<input type="hidden" name="provider" value={id} />
					<input type="hidden" name="callbackUrl" value={callbackUrl} />
					<OAuthButton Icon={Icon} label={label} />
				</form>
			))}
		</div>
	);
};

export default OAuthButtons;
