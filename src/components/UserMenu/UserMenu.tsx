import { logout } from '@/actions/auth';
import { PiSignOutBold, PiUser } from 'react-icons/pi';

interface UserMenuProps {
	userName: string;
}

// SideMenu（Server Component）とモバイルメニュー（Client Component）の両方で使う
const UserMenu = ({ userName }: UserMenuProps) => {
	return (
		<div className="flex items-center gap-2">
			<PiUser className="size-5 shrink-0 text-ink-soft" aria-hidden />
			<span className="flex-1 min-w-0 truncate text-sm font-bold text-ink" title={userName}>
				{userName}
			</span>
			<form action={logout}>
				<button type="submit" className="btn-icon" aria-label="ログアウト" title="ログアウト">
					<PiSignOutBold className="text-lg" />
				</button>
			</form>
		</div>
	);
};

export default UserMenu;
