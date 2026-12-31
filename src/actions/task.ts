'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { NotFoundError, UnauthorizedError } from '@/data/errors';
import * as taskDal from '@/data/task';
import type { Task } from '@/models/task';

// サーバアクション内でエラーが起きた場合
export interface FormState {
	error: string;
}

// DAL のエラーを画面に出すメッセージに変換する。
// 他人のタスクと存在しないタスクは区別しない（どちらも NotFoundError）。
const toErrorState = (error: unknown, fallbackMessage: string): FormState => {
	if (error instanceof UnauthorizedError) {
		return { error: 'ログインが必要です' };
	}

	if (error instanceof NotFoundError) {
		return { error: 'タスクが見つかりません' };
	}

	console.error(fallbackMessage, error);
	return { error: fallbackMessage };
};

// タスク作成の関数
export const createTask = async (state: FormState, formDate: FormData) => {
	const newTask: Task = {
		title: formDate.get('title') as string,
		description: formDate.get('description') as string,
		dueDate: formDate.get('dueDate') as string,
		isCompleted: false,
	};

	try {
		await taskDal.createTask(newTask);
	} catch (error) {
		return toErrorState(error, 'タスクの作成に失敗しました');
	}

	revalidatePath('/', 'layout');
	redirect('/');
};

export const updateTask = async (id: string, state: FormState, formData: FormData) => {
	const updateTask: Task = {
		title: formData.get('title') as string,
		description: formData.get('description') as string,
		dueDate: formData.get('dueDate') as string,
		isCompleted: Boolean(formData.get('isCompleted')),
	};

	try {
		// 束縛した引数もリクエストから改ざんできるため、文字列でなければ存在しないものとして扱う
		if (typeof id !== 'string') {
			throw new NotFoundError();
		}
		await taskDal.updateTask(id, updateTask);
	} catch (error) {
		return toErrorState(error, 'タスクの更新に失敗しました');
	}

	revalidatePath('/', 'layout');
	redirect('/');
};

export const deleteTask = async (state: FormState, formData: FormData) => {
	const id = formData.get('id');

	try {
		if (typeof id !== 'string') {
			throw new NotFoundError();
		}
		await taskDal.deleteTask(id);
	} catch (error) {
		return toErrorState(error, 'タスクの削除に失敗しました');
	}

	revalidatePath('/', 'layout');
	redirect('/');
};
