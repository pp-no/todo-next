import LoginForm from '@/components/LoginForm/LoginForm';
import { getAuthErrorMessage } from '@/utils/authError';
import { getSafeCallbackUrl } from '@/utils/callbackUrl';

const LoginPage = async ({
	searchParams,
}: {
	searchParams: Promise<{ callbackUrl?: string | string[]; error?: string | string[] }>;
}) => {
	const { callbackUrl, error } = await searchParams;

	return (
		<div className="flex flex-col justify-center py-20 bg-paper min-h-full">
			<LoginForm
				callbackUrl={getSafeCallbackUrl(callbackUrl)}
				errorMessage={getAuthErrorMessage(error)}
			/>
		</div>
	);
};

export default LoginPage;
