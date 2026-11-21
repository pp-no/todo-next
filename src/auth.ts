import NextAuth, { type DefaultSession } from 'next-auth';
import { MongoDBAdapter } from '@auth/mongodb-adapter';
import mongoose from 'mongoose';
import { connectDb } from '@/utils/database';
import { authConfig } from '@/auth.config';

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
});
