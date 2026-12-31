// (auth) グループ共通の簡素なレイアウト。SideMenu は表示しない。
const AuthLayout = ({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) => {
	return <div className="min-h-screen bg-paper">{children}</div>;
};

export default AuthLayout;
