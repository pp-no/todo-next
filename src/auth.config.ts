import type { NextAuthConfig } from 'next-auth';
import GitHub from 'next-auth/providers/github';
import Google from 'next-auth/providers/google';

// accounts にアクセストークンなどを保存しない。外部 API を呼ばないため不要で、
// 漏えい時の被害（id_token に含まれる個人情報を含む）を減らせる。
const discardTokens = () => ({});

export const authConfig = {
	session: { strategy: 'jwt' },
	// 失敗はすべて /login に集めて、固定の日本語文で案内する
	pages: { signIn: '/login', error: '/login' },
	// 同じメールが登録済みなら連携せず拒否したいので、allowDangerousEmailAccountLinking は指定しない。
	// プロバイダがメールの所有を検証していないと、アカウントを乗っ取られるため。
	providers: [GitHub({ account: discardTokens }), Google({ account: discardTokens })],
	callbacks: {
		// メールのないユーザーは作らない（email の一意制約があり、2人目以降が失敗する）
		signIn({ user, account }) {
			if (account?.provider === 'credentials') {
				return true;
			}
			return Boolean(user.email);
		},
		// proxy.ts から呼ばれる画面遷移の判定。体験のためのリダイレクトであり、
		// セキュリティ境界ではない（データを守るのは DAL）。
		authorized({ auth, request }) {
			const { pathname, search } = request.nextUrl;
			const isLoggedIn = Boolean(auth?.user?.id);

			if (pathname === '/login' || pathname === '/signup') {
				return isLoggedIn ? Response.redirect(new URL('/', request.nextUrl)) : true;
			}

			if (isLoggedIn) {
				return true;
			}

			// next-auth 既定の callbackUrl は絶対 URL になるため、パスだけを渡す
			const loginUrl = new URL('/login', request.nextUrl);
			loginUrl.searchParams.set('callbackUrl', `${pathname}${search}`);
			return Response.redirect(loginUrl);
		},
		jwt({ token, user }) {
			if (user) {
				token.sub = user.id;
			}
			return token;
		},
		session({ session, token }) {
			if (token.sub) {
				session.user.id = token.sub;
			}
			return session;
		},
	},
} satisfies NextAuthConfig;
