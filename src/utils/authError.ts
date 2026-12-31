// next-auth が /login?error=... に付けるコードと、画面に出す案内文の対応。
// クエリの値は誰でも書き換えられるため、ここにある固定文以外は表示しない。
const AUTH_ERROR_MESSAGES = new Map([
	[
		'OAuthAccountNotLinked',
		'このメールアドレスは別の方法で登録済みです。パスワード、または登録時に使ったサービスでログインしてください',
	],
	['OAuthCallbackError', '外部サービスでのログインが完了しませんでした。もう一度お試しください'],
	['AccessDenied', '外部サービスからメールアドレスを取得できなかったため、ログインできませんでした'],
	['Configuration', 'ログイン中に問題が発生しました。時間をおいてもう一度お試しください'],
]);

export const getAuthErrorMessage = (code: unknown): string | null => {
	// Map を使うのは、constructor などのプロトタイプのキーを拾わないため
	return (typeof code === 'string' && AUTH_ERROR_MESSAGES.get(code)) || null;
};
