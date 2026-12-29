// 全ページに反映される
import { auth } from '@/auth';
import SideMenu from '@/components/SideMenu/SideMenu';

const MainLayout = async ({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) => {
	// 表示名のためだけに読む。ページの保護は proxy.ts と DAL が担う。
	const session = await auth();
	const userName = session?.user?.name ?? session?.user?.email;

	return (
		<div className="flex h-screen bg-paper">
			<SideMenu userName={userName} />
			<main className="flex-1 overflow-auto">{children}</main>
		</div>
	);
};

export default MainLayout;
