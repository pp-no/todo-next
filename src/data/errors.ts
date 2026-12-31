// DAL が投げるエラー。テストからも参照しやすいよう、専用ファイルに置く。

// セッションが存在しない（未ログイン）
export class UnauthorizedError extends Error {
	constructor(message = '認証が必要です') {
		super(message);
		this.name = 'UnauthorizedError';
	}
}

// 他人のものと存在しないものを区別しないため、
// 「所有者が違う」場合も「存在しない」場合と同じくこのエラーを使う。
export class NotFoundError extends Error {
	constructor(message = '対象が見つかりません') {
		super(message);
		this.name = 'NotFoundError';
	}
}
