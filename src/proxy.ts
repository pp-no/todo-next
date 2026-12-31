import NextAuth from 'next-auth';
import { authConfig } from '@/auth.config';

// DB に触らない auth.config だけを読む。判定の中身は callbacks.authorized にある。
const { auth } = NextAuth(authConfig);

export default auth;

export const config = {
	matcher: [
		{
			// /api/auth、_next、静的ファイル（拡張子を持つパス）を除く
			source: '/((?!api/auth|_next|.*\\..*).*)',
			// Server Action は除く。ここでセッション Cookie を再発行すると、
			// ログアウトで削除した Cookie が復活しうる。認可は DAL が担う。
			missing: [{ type: 'header', key: 'next-action' }],
		},
	],
};
