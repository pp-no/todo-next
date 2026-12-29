import type { NextAuthConfig } from 'next-auth';

export const authConfig = {
	session: { strategy: 'jwt' },
	pages: { signIn: '/login' },
	providers: [],
	callbacks: {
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
