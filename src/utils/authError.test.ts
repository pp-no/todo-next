import { describe, expect, it } from 'vitest';
import { getAuthErrorMessage } from '@/utils/authError';

describe('getAuthErrorMessage', () => {
	it.each([
		[
			'OAuthAccountNotLinked',
			'このメールアドレスは別の方法で登録済みです。パスワード、または登録時に使ったサービスでログインしてください',
		],
		['OAuthCallbackError', '外部サービスでのログインが完了しませんでした。もう一度お試しください'],
		[
			'AccessDenied',
			'外部サービスからメールアドレスを取得できなかったため、ログインできませんでした',
		],
		['Configuration', 'ログイン中に問題が発生しました。時間をおいてもう一度お試しください'],
	])('%s は固定の案内文にする', (code, message) => {
		expect(getAuthErrorMessage(code)).toBe(message);
	});

	it.each([
		['未指定', undefined],
		['未知のコード', 'Unknown'],
		['スクリプト', '<script>alert(1)</script>'],
		['プロトタイプのキー', 'constructor'],
		['__proto__', '__proto__'],
		['配列', ['Configuration']],
	])('%s は表示しない', (_label, code) => {
		expect(getAuthErrorMessage(code)).toBeNull();
	});
});
