// DBタスクの定義
import mongoose, { Schema, Types, Model } from 'mongoose';

// 入力用の型（title/description/dueDate/isCompleted）。
// actions/task.ts 等の利用側が変更なしでコンパイルできるよう、名前・形は変えない。
export interface Task {
	title: string;
	description: string;
	dueDate: string;
	isCompleted: boolean;
}

// スキーマ用の型。Document は継承しない（Document継承による _id の型衝突を避けるため）。
type TaskSchema = Task & { userId: Types.ObjectId };

// シリアライズ後にクライアントへ渡す形。Document は継承しない。
export interface TaskDocument extends Task {
	_id: string;
	userId: string;
	createdAt: Date;
	updatedAt: Date;
}

// スキーマ定義(型をパラメータとして渡せる)
const taskSchema = new mongoose.Schema<TaskSchema>(
	{
		title: {
			type: String,
			required: true,
		},
		description: {
			type: String,
		},
		dueDate: {
			type: String,
			required: true,
		},
		isCompleted: {
			type: Boolean,
			default: false,
		},
		userId: {
			type: Schema.Types.ObjectId,
			ref: 'User',
			required: true,
			index: true,
		},
	},
	{ timestamps: true },
);

// 全クエリが userId で絞られるため、userId を先頭に置いた複合インデックスを張る
taskSchema.index({ userId: 1, isCompleted: 1, dueDate: 1 });

// モデルの作成(モデルがある場合。タスクモデルが存在しない場合新しくモデルを作成する)
export const TaskModel: Model<TaskSchema> =
	mongoose.models.Task || mongoose.model<TaskSchema>('Task', taskSchema);
