const AUTH_PAGES = ['/login', '/signup'];
// 相対パスを解決するためだけの仮のオリジン
const DUMMY_ORIGIN = 'http://app.invalid';

// ログイン後の戻り先を、アプリ内のパスに限定する（オープンリダイレクトを防ぐ）。
// クエリパラメータやフォームの値はそのまま信用できないため、使えない値は / にする。
export const getSafeCallbackUrl = (value: unknown): string => {
	// '//' のような値は new URL() が例外を投げるため、先に解析できるかを確かめる
	if (typeof value !== 'string' || !value.startsWith('/') || !URL.canParse(value, DUMMY_ORIGIN)) {
		return '/';
	}

	// //host や /\host はブラウザが外部サイトとして解釈するため、解決後のオリジンで判定する
	const url = new URL(value, DUMMY_ORIGIN);
	if (url.origin !== DUMMY_ORIGIN || url.pathname.startsWith('//')) {
		return '/';
	}

	if (AUTH_PAGES.includes(url.pathname)) {
		return '/';
	}

	return `${url.pathname}${url.search}${url.hash}`;
};
