import { notFound } from 'next/navigation';
import { updateTask } from '@/actions/task';
import EditTaskForm from '@/components/EditTaskForm/EditTaskForm';
import { getTaskById } from '@/data/task';

// リクエストのたびに DB を参照する
export const dynamic = 'force-dynamic';

const EditTaskPage = async ({ params }: { params: Promise<{ id: string }> }) => {
	const { id } = await params;
	const task = await getTaskById(id);
	// 他人のタスク・存在しない ID・不正な形式の ID は区別せず 404 にする
	if (!task) {
		notFound();
	}
	return (
		<div className="flex flex-col justify-center py-20 bg-paper min-h-full">
			{/* .bind() は Server Component で行う。Client Component の描画中に行うと、
			    JavaScript なしの送信が失敗したときにサーバーの再描画が終わらなくなる */}
			<EditTaskForm task={task} updateTaskAction={updateTask.bind(null, task._id)} />
		</div>
	);
};

export default EditTaskPage;
