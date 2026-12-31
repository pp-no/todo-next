import 'server-only';

import { isValidObjectId, Types } from 'mongoose';
import { auth } from '@/auth';
import { TaskModel, type Task, type TaskDocument } from '@/models/task';
import { connectDb } from '@/utils/database';
import { NotFoundError, UnauthorizedError } from './errors';

// .lean() / toObject() で得られる実行時の生の形。_id と userId は ObjectId のまま。
type LeanTask = Task & {
	_id: Types.ObjectId;
	userId: Types.ObjectId;
	createdAt: Date;
	updatedAt: Date;
};

// TaskDocument は「クライアントに安全に渡せる形」（_id / userId が string）と定義しているため、
// DAL の戻り値はここで必ず文字列化してから返す。
const toTaskDocument = (raw: LeanTask): TaskDocument => ({
	...raw,
	_id: raw._id.toString(),
	userId: raw.userId.toString(),
});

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

// dueDate（YYYY-MM-DD の文字列）と比較するため、実行環境のタイムゾーンでの今日を同じ形式にする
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
	const tasks = await TaskModel.find({ userId }).sort({ createdAt: -1 }).lean<LeanTask[]>();
	return tasks.map(toTaskDocument);
};

export const getCompletedTasks = async (): Promise<TaskDocument[]> => {
	const userId = await requireUserId();
	await connectDb();
	const tasks = await TaskModel.find({ userId, isCompleted: true })
		.sort({ createdAt: -1 })
		.lean<LeanTask[]>();
	return tasks.map(toTaskDocument);
};

export const getExpiredTasks = async (): Promise<TaskDocument[]> => {
	const userId = await requireUserId();
	await connectDb();
	const today = getTodayDateString();
	const tasks = await TaskModel.find({ userId, isCompleted: false, dueDate: { $lt: today } })
		.sort({ dueDate: 1 })
		.lean<LeanTask[]>();
	return tasks.map(toTaskDocument);
};

// 他人のものと存在しないものを区別しないため、不正な ObjectId も null を返す
export const getTaskById = async (id: string): Promise<TaskDocument | null> => {
	const userId = await requireUserId();
	if (!isValidObjectId(id)) {
		return null;
	}
	await connectDb();
	const task = await TaskModel.findOne({ _id: id, userId }).lean<LeanTask | null>();
	return task ? toTaskDocument(task) : null;
};

export const createTask = async (input: Task): Promise<TaskDocument> => {
	const userId = await requireUserId();
	await connectDb();
	const created = await TaskModel.create({ ...pickTaskInput(input), userId });
	// 他の関数の戻り値と形を揃えるため、Mongoose ドキュメントのメソッド等を持たない素のオブジェクトにし、
	// _id / userId を文字列化する
	return toTaskDocument(created.toObject());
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
