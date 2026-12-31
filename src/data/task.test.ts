import { afterAll, afterEach, beforeAll, describe, expect, it, vi, type Mock } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose, { Types } from 'mongoose';
import type { Session } from 'next-auth';

// data/task.ts が依存する @/auth をモックに差し替える。
// セッションの中身はテストケースごとに auth のモック戻り値を切り替えて制御する。
vi.mock('@/auth', () => ({
	auth: vi.fn(),
}));

import { auth } from '@/auth';
import { TaskModel } from '@/models/task';
import { UnauthorizedError, NotFoundError } from '@/data/errors';
import {
	getTasks,
	getCompletedTasks,
	getExpiredTasks,
	getTaskById,
	createTask,
	updateTask,
	deleteTask,
} from '@/data/task';

// next-auth の auth はミドルウェア用途・getServerSideProps用途などを含む複数の
// 呼び出しシグネチャを持つ交差型のため、vi.mocked(auth) だとミドルウェア用の
// 型（NextMiddleware）が推論されてしまう。DAL が使うのは「引数なしでセッション
// を返す」用途のみなので、その型に絞って扱う。
const mockedAuth = vi.mocked(auth) as unknown as Mock<() => Promise<Session | null>>;

const mockSessionAs = (userId: string) => {
	mockedAuth.mockResolvedValue({
		user: { id: userId },
		expires: new Date().toISOString(),
	});
};

const mockNoSession = () => {
	mockedAuth.mockResolvedValue(null);
};

// DAL（createTask）自体を使わず TaskModel に直接書き込むことで、
// フィクスチャ作成をテスト対象のロジックから独立させる。
const seedTask = async (userId: string, overrides: Partial<Record<string, unknown>> = {}) => {
	const task = await TaskModel.create({
		title: 'シードタスク',
		description: 'テスト用タスク',
		dueDate: '2099-01-01',
		isCompleted: false,
		userId,
		...overrides,
	});
	return task.toObject();
};

let mongoServer: MongoMemoryServer;

beforeAll(async () => {
	mongoServer = await MongoMemoryServer.create();
	// .env の実際の DB_URI には絶対に接続しないよう、メモリサーバーの URI で上書きする
	process.env.DB_URI = mongoServer.getUri();
	await mongoose.connect(process.env.DB_URI);
});

afterEach(async () => {
	await TaskModel.deleteMany({});
	vi.clearAllMocks();
});

afterAll(async () => {
	await mongoose.disconnect();
	await mongoServer.stop();
});

describe('data/task', () => {
	describe('getTaskById', () => {
		it('ユーザーBがユーザーAのタスクを取得すると null が返り、ユーザーA自身は取得できる（正の対照）', async () => {
			const userAId = new Types.ObjectId().toString();
			const userBId = new Types.ObjectId().toString();
			const taskA = await seedTask(userAId);

			mockSessionAs(userBId);
			const asOther = await getTaskById(taskA._id.toString());
			expect(asOther).toBeNull();

			// 正の対照アサーション: DAL が常に null を返すだけの壊れた実装でないことを確認する
			mockSessionAs(userAId);
			const asOwner = await getTaskById(taskA._id.toString());
			expect(asOwner).not.toBeNull();
			expect(asOwner?._id).toBe(taskA._id.toString());
			expect(asOwner?.title).toBe('シードタスク');
		});
	});

	describe('updateTask', () => {
		it('ユーザーBがユーザーAのタスクを更新すると NotFoundError になり、DB上の内容は変わらない', async () => {
			const userAId = new Types.ObjectId().toString();
			const userBId = new Types.ObjectId().toString();
			const taskA = await seedTask(userAId, { title: '元のタイトル' });

			mockSessionAs(userBId);
			await expect(
				updateTask(taskA._id.toString(), {
					title: '乗っ取られたタイトル',
					description: 'desc',
					dueDate: '2099-01-01',
					isCompleted: true,
				}),
			).rejects.toBeInstanceOf(NotFoundError);

			// 正の対照アサーション: DB を直接見て、本当に変更されていないことを確認する
			const stillOriginal = await TaskModel.findById(taskA._id).lean();
			expect(stillOriginal?.title).toBe('元のタイトル');
			expect(stillOriginal?.isCompleted).toBe(false);
		});

		it('ユーザーA自身は自分のタスクを更新できる（正の対照）', async () => {
			const userAId = new Types.ObjectId().toString();
			const taskA = await seedTask(userAId, { title: '元のタイトル' });

			mockSessionAs(userAId);
			await updateTask(taskA._id.toString(), {
				title: '更新後のタイトル',
				description: 'desc',
				dueDate: '2099-01-01',
				isCompleted: true,
			});

			const updated = await TaskModel.findById(taskA._id).lean();
			expect(updated?.title).toBe('更新後のタイトル');
			expect(updated?.isCompleted).toBe(true);
		});
	});

	describe('deleteTask', () => {
		it('ユーザーBがユーザーAのタスクを削除すると NotFoundError になり、DB上にタスクが残る', async () => {
			const userAId = new Types.ObjectId().toString();
			const userBId = new Types.ObjectId().toString();
			const taskA = await seedTask(userAId);

			mockSessionAs(userBId);
			await expect(deleteTask(taskA._id.toString())).rejects.toBeInstanceOf(NotFoundError);

			// 正の対照アサーション: DB を直接見て、本当に削除されていないことを確認する
			const stillExists = await TaskModel.findById(taskA._id).lean();
			expect(stillExists).not.toBeNull();
		});

		it('ユーザーA自身は自分のタスクを削除できる（正の対照）', async () => {
			const userAId = new Types.ObjectId().toString();
			const taskA = await seedTask(userAId);

			mockSessionAs(userAId);
			await deleteTask(taskA._id.toString());

			const deleted = await TaskModel.findById(taskA._id).lean();
			expect(deleted).toBeNull();
		});
	});

	describe('getTasks', () => {
		it('ユーザーAが呼ぶと、返る全件の userId がユーザーAのものであり、件数も作成した件数と一致する', async () => {
			const userAId = new Types.ObjectId().toString();
			const userBId = new Types.ObjectId().toString();

			await seedTask(userAId, { title: 'A-1' });
			await seedTask(userAId, { title: 'A-2' });
			await seedTask(userAId, { title: 'A-3' });
			// ユーザーBのタスクも作成しておき、混ざらないことを確認する
			await seedTask(userBId, { title: 'B-1' });

			mockSessionAs(userAId);
			const tasks = await getTasks();

			expect(tasks).toHaveLength(3);
			expect(tasks.every(task => task.userId === userAId)).toBe(true);
			expect(tasks.some(task => task.title === 'B-1')).toBe(false);
		});
	});

	describe('getCompletedTasks', () => {
		it('ユーザーAが呼ぶと自分の完了済みタスクが返り（正の対照）、ユーザーBの完了済みタスクは混ざらない', async () => {
			const userAId = new Types.ObjectId().toString();
			const userBId = new Types.ObjectId().toString();

			await seedTask(userAId, { title: 'A-完了', isCompleted: true });
			await seedTask(userBId, { title: 'B-完了', isCompleted: true });

			mockSessionAs(userAId);
			const tasks = await getCompletedTasks();

			expect(tasks.map(task => task.title)).toEqual(['A-完了']);
		});
	});

	describe('getExpiredTasks', () => {
		it('ユーザーAが呼ぶと自分の期限切れタスクが返り（正の対照）、ユーザーBの期限切れタスクは混ざらない', async () => {
			const userAId = new Types.ObjectId().toString();
			const userBId = new Types.ObjectId().toString();

			await seedTask(userAId, { title: 'A-期限切れ', dueDate: '2000-01-01' });
			await seedTask(userBId, { title: 'B-期限切れ', dueDate: '2000-01-01' });

			mockSessionAs(userAId);
			const tasks = await getExpiredTasks();

			expect(tasks.map(task => task.title)).toEqual(['A-期限切れ']);
		});
	});

	describe('セッションなし', () => {
		it('auth が null を返すとき、各関数は UnauthorizedError で reject する', async () => {
			mockNoSession();

			await expect(getTasks()).rejects.toBeInstanceOf(UnauthorizedError);
			await expect(getCompletedTasks()).rejects.toBeInstanceOf(UnauthorizedError);
			await expect(getExpiredTasks()).rejects.toBeInstanceOf(UnauthorizedError);
			await expect(getTaskById(new Types.ObjectId().toString())).rejects.toBeInstanceOf(
				UnauthorizedError,
			);
			await expect(
				createTask({ title: 't', description: 'd', dueDate: '2099-01-01', isCompleted: false }),
			).rejects.toBeInstanceOf(UnauthorizedError);
			await expect(
				updateTask(new Types.ObjectId().toString(), {
					title: 't',
					description: 'd',
					dueDate: '2099-01-01',
					isCompleted: false,
				}),
			).rejects.toBeInstanceOf(UnauthorizedError);
			await expect(deleteTask(new Types.ObjectId().toString())).rejects.toBeInstanceOf(
				UnauthorizedError,
			);
		});
	});

	describe('不正な ObjectId', () => {
		it('getTaskById は null を返し、update/delete は NotFoundError になる', async () => {
			const userAId = new Types.ObjectId().toString();
			mockSessionAs(userAId);

			await expect(getTaskById('not-an-object-id')).resolves.toBeNull();
			await expect(
				updateTask('not-an-object-id', {
					title: 't',
					description: 'd',
					dueDate: '2099-01-01',
					isCompleted: false,
				}),
			).rejects.toBeInstanceOf(NotFoundError);
			await expect(deleteTask('not-an-object-id')).rejects.toBeInstanceOf(NotFoundError);
		});
	});
});
