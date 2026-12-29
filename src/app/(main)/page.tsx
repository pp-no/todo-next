import MainPageClient from '@/components/MainPageClient';
import { getTasks } from '@/data/task';

// リクエストのたびに DB を参照する（静的生成されると一覧が更新されない）
export const dynamic = 'force-dynamic';

export default async function MainPage() {
	const allTasks = await getTasks();
	return <MainPageClient allTasks={allTasks} />;
}
