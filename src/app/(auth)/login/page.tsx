import LoginForm from '@/components/LoginForm/LoginForm';
import { getSafeCallbackUrl } from '@/utils/callbackUrl';

const LoginPage = async ({
	searchParams,
}: {
	searchParams: Promise<{ callbackUrl?: string | string[] }>;
}) => {
	const { callbackUrl } = await searchParams;

	return (
		<div className="flex flex-col justify-center py-20 bg-paper min-h-full">
			<LoginForm callbackUrl={getSafeCallbackUrl(callbackUrl)} />
		</div>
	);
};

export default LoginPage;
