// server-only パッケージの Vitest 用スタブ。
// 本物は「Server Component からのみ import 可」を強制するためクライアント
// バンドルで例外を投げる仕組みだが、Vitest（Node環境）では解決できない・
// 解決できても例外を投げる可能性があるため、何もしない空モジュールに
// 差し替える（vitest.config.ts の resolve.alias で指定）。
export {};
