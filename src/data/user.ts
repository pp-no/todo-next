import 'server-only';

import { UserModel, type UserDocument } from '@/models/user';
import { connectDb } from '@/utils/database';

export interface NewUserInput {
	name: string;
	email: string;
	passwordHash: string;
}

// ログイン前（authorize内）から呼ばれるため、セッションは要求しない。
// passwordHash は select: false のため明示的に取得する。
export const getUserByEmail = async (email: string): Promise<UserDocument | null> => {
	await connectDb();
	return UserModel.findOne({ email }).select('+passwordHash').lean<UserDocument>();
};

// 新規登録時にも同様にセッションを要求しない。
export const createUser = async ({
	name,
	email,
	passwordHash,
}: NewUserInput): Promise<UserDocument> => {
	await connectDb();
	return UserModel.create({ name, email, passwordHash });
};
