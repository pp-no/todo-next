import 'server-only';

import { isValidObjectId } from 'mongoose';
import { auth } from '@/auth';
import { TaskModel, type Task, type TaskDocument } from '@/models/task';
import { connectDb } from '@/utils/database';
import { NotFoundError, UnauthorizedError } from './errors';

// セッションから userId を取得する。認可の単一の責任地点はここではなく、
// これを使う各関数のクエリ条件側（原則1）だが、まず身元がなければ弾く。
const requireUserId = async (): Promise<string> => {
	const session = await auth();
	if (!session?.user?.id) {
		throw new UnauthorizedError();
	}
	return session.user.id;
};

// mass assignment 対策。入力から userId 等の許可しないフィールドを受け取らないよう、
// 書き込んでよいフィールドだけを明示的に取り出す。
const pickTaskInput = (input: Task): Task => ({
	title: input.title,
	description: input.description,
	dueDate: input.dueDate,
	isCompleted: input.isCompleted,
});

// expired/page.tsx と同じロジック（タイムゾーン挙動を変えない）
const getTodayDateString = (): string => {
	return new Date()
		.toLocaleDateString('ja-JP', {
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
		})
		.replace(/\//g, '-');
};

export const getTasks = async (): Promise<TaskDocument[]> => {
	const userId = await requireUserId();
	await connectDb();
	return TaskModel.find({ userId }).sort({ createdAt: -1 }).lean<TaskDocument[]>();
};

export const getCompletedTasks = async (): Promise<TaskDocument[]> => {
	const userId = await requireUserId();
	await connectDb();
	return TaskModel.find({ userId, isCompleted: true })
		.sort({ createdAt: -1 })
		.lean<TaskDocument[]>();
};

export const getExpiredTasks = async (): Promise<TaskDocument[]> => {
	const userId = await requireUserId();
	await connectDb();
	const today = getTodayDateString();
	return TaskModel.find({ userId, isCompleted: false, dueDate: { $lt: today } })
		.sort({ dueDate: 1 })
		.lean<TaskDocument[]>();
};

// 他人のものと存在しないものを区別しないため、不正な ObjectId も null を返す
export const getTaskById = async (id: string): Promise<TaskDocument | null> => {
	const userId = await requireUserId();
	if (!isValidObjectId(id)) {
		return null;
	}
	await connectDb();
	return TaskModel.findOne({ _id: id, userId }).lean<TaskDocument>();
};

export const createTask = async (input: Task): Promise<TaskDocument> => {
	const userId = await requireUserId();
	await connectDb();
	const created = await TaskModel.create({ ...pickTaskInput(input), userId });
	// 他の関数の .lean() と形を揃えるため、Mongoose ドキュメントのメソッド等を持たない素のオブジェクトにする
	return created.toObject();
};

export const updateTask = async (id: string, input: Task): Promise<void> => {
	const userId = await requireUserId();
	if (!isValidObjectId(id)) {
		throw new NotFoundError();
	}
	await connectDb();
	const result = await TaskModel.updateOne({ _id: id, userId }, pickTaskInput(input));
	if (result.matchedCount === 0) {
		throw new NotFoundError();
	}
};

export const deleteTask = async (id: string): Promise<void> => {
	const userId = await requireUserId();
	if (!isValidObjectId(id)) {
		throw new NotFoundError();
	}
	await connectDb();
	const result = await TaskModel.deleteOne({ _id: id, userId });
	if (result.deletedCount === 0) {
		throw new NotFoundError();
	}
};
