// タスク削除ボタン
'use client';

import { FormState, deleteTask } from '@/actions/task';
import { useActionState } from 'react';
import { useEffect } from 'react';
import { useFormStatus } from 'react-dom';
import { PiTrash } from 'react-icons/pi';

interface TaskDeleteButtonProps {
	id: string;
}

// レンダーのたびに再生成されないようモジュールスコープに置く
const SubmitButton = () => {
	const { pending } = useFormStatus();

	return (
		<button
			type="submit"
			disabled={pending}
			className="btn-icon text-lg disabled:opacity-60"
			aria-label="削除する"
		>
			<PiTrash />
		</button>
	);
};

const TaskDeleteButton: React.FC<TaskDeleteButtonProps> = ({ id }) => {
	// id は .bind() せず hidden input で渡す。Client Component の描画中に .bind() すると、
	// JavaScript なしの送信が失敗したときにサーバーの再描画が終わらなくなる
	const initialState: FormState = { error: '' };
	const [state, formAction] = useActionState(deleteTask, initialState);

	useEffect(() => {
		if (state && state.error !== '') {
			alert(state.error);
		}
	}, [state]);

	return (
		<form action={formAction}>
			<input type="hidden" name="id" value={id} />
			<SubmitButton />
		</form>
	);
};

export default TaskDeleteButton;
