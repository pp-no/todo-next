import TaskCard from '@/components/TaskCard/TaskCard';
import { getExpiredTasks } from '@/data/task';

// 期限切れ判定は実行時の日付に依存するため、静的生成してはならない
export const dynamic = 'force-dynamic';

const ExpiredTaskPage = async () => {
	const expiredTasks = await getExpiredTasks();
	return (
		<div className="max-w-3xl mx-auto px-6 py-8">
			<h1 className="font-hand text-3xl text-ink mb-6">期限切れのタスク</h1>
			{expiredTasks.length === 0 ? (
				<p className="text-ink-soft">期限切れのタスクはありません。</p>
			) : (
				<div className="space-y-3">
					{expiredTasks.map(task => (
						<TaskCard key={task._id} task={task} />
					))}
				</div>
			)}
		</div>
	);
};

export default ExpiredTaskPage;
