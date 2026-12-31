import TaskCard from '@/components/TaskCard/TaskCard';
import { getCompletedTasks } from '@/data/task';

// リクエストのたびに DB を参照する（静的生成されると一覧が更新されない）
export const dynamic = 'force-dynamic';

const CompletedTaskPage = async () => {
	const completedTasks = await getCompletedTasks();
	return (
		<div className="max-w-3xl mx-auto px-6 py-8">
			<h1 className="font-hand text-3xl text-ink mb-6">完了済みのタスク</h1>
			{completedTasks.length === 0 ? (
				<p className="text-ink-soft">完了済みのタスクはありません。</p>
			) : (
				<div className="space-y-3">
					{completedTasks.map(task => (
						<TaskCard key={task._id} task={task} />
					))}
				</div>
			)}
		</div>
	);
};

export default CompletedTaskPage;
