import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
	plugins: [tsconfigPaths()],
	resolve: {
		alias: {
			// server-only は Next.js のビルド時にのみ解決される前提のマーカーパッケージで、
			// Vitest（Node 環境）では解決できない・例外を投げる可能性があるため空モジュールに差し替える
			'server-only': path.resolve(__dirname, './src/test/mocks/server-only.ts'),
		},
	},
	test: {
		environment: 'node',
		// mongodb-memory-server が初回に MongoDB バイナリをダウンロードするため長めに取る
		// （ダウンロード後はローカルにキャッシュされ、以降の実行は速くなる）
		hookTimeout: 300000,
		testTimeout: 60000,
	},
});
