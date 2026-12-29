import { describe, expect, it } from 'vitest';
import { getSafeCallbackUrl } from '@/utils/callbackUrl';

describe('getSafeCallbackUrl', () => {
	it('アプリ内のパスはクエリを含めてそのまま返す', () => {
		expect(getSafeCallbackUrl('/edit/abc?from=list')).toBe('/edit/abc?from=list');
	});

	it.each([
		['未指定', undefined],
		['空文字', ''],
		['配列（クエリの重複指定）', ['/completed', '/expired']],
		['相対パス', 'completed'],
		['外部の絶対 URL', 'https://evil.example/phish'],
		['プロトコル相対 URL', '//evil.example'],
		['バックスラッシュを使った外部指定', '/\\evil.example'],
		['正規化すると // で始まるパス', '/..//evil.example'],
		['URL として解析できない値（// のみ）', '//'],
		['URL として解析できない値（不正なポート）', '//evil.example:99999'],
		['ログインページ（戻り先にすると意味がない）', '/login?callbackUrl=%2F'],
		['新規登録ページ', '/signup'],
	])('%s は / にする', (_label, value) => {
		expect(getSafeCallbackUrl(value)).toBe('/');
	});
});
