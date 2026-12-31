// DBユーザーの定義
// next-auth の MongoDBAdapter と同じ `users` コレクションを共有するため、
// フィールド名はアダプタの仕様（name / email / emailVerified / image）に合わせる。
import mongoose, { Document } from 'mongoose';

export interface User {
	name: string;
	email: string;
	emailVerified: Date | null;
	image: string | null;
	passwordHash: string | null;
}

export interface UserDocument extends User, Document {
	_id: string;
	createdAt: Date;
	updatedAt: Date;
}

// strict: false — アダプタが書き込む未定義フィールドを消させないため
const userSchema = new mongoose.Schema<UserDocument>(
	{
		name: {
			type: String,
		},
		email: {
			type: String,
			required: true,
			unique: true,
			lowercase: true,
			trim: true,
		},
		emailVerified: {
			type: Date,
			default: null,
		},
		image: {
			type: String,
			default: null,
		},
		passwordHash: {
			type: String,
			default: null,
			select: false,
		},
	},
	{ timestamps: true, strict: false },
);

export const UserModel = mongoose.models.User || mongoose.model('User', userSchema, 'users');
