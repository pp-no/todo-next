import NextAuth, { type DefaultSession } from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { MongoDBAdapter } from '@auth/mongodb-adapter';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { connectDb } from '@/utils/database';
import { authConfig } from '@/auth.config';
import { getUserByEmail } from '@/data/user';

declare module 'next-auth' {
	interface Session {
		user: DefaultSession['user'] & {
			id: string;
		};
	}
}

export const { handlers, auth, signIn, signOut } = NextAuth({
	...authConfig,
	// mongoose と同じ接続を使うため、接続を遅延して取得する関数を渡す。
	// これにより接続プールを二重に持たず、モジュールの import 時点では接続が走らない。
	adapter: MongoDBAdapter(async () => {
		await connectDb();
		return mongoose.connection.getClient();
	}),
	providers: [
		...authConfig.providers,
		Credentials({
			credentials: {
				email: { label: 'メールアドレス', type: 'email' },
				password: { label: 'パスワード', type: 'password' },
			},
			async authorize(credentials) {
				const email = String(credentials?.email ?? '')
					.trim()
					.toLowerCase();
				const password = String(credentials?.password ?? '');

				if (!email || !password) {
					return null;
				}

				const user = await getUserByEmail(email);

				if (!user || !user.passwordHash) {
					return null;
				}

				const isValid = await bcrypt.compare(password, user.passwordHash);

				if (!isValid) {
					return null;
				}

				return {
					id: user._id.toString(),
					name: user.name,
					email: user.email,
					image: user.image,
				};
			},
		}),
	],
});
