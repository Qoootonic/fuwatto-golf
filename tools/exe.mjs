// npm run exe … Windows 用の exe を 1 つ作る（release/FuwattoGOLF.exe）。Go が要る。Windows でも Linux でも作れる
import { execFileSync } from 'node:child_process';
import { cpSync, rmSync, mkdirSync, existsSync, statSync } from 'node:fs';
const R = new URL('../', import.meta.url), P = (s) => new URL(s, R), run = (c, a, env = {}) => execFileSync(c, a, { cwd: P('win/'), stdio: 'inherit', env: { ...process.env, ...env } });
if (!existsSync(P('dist/index.html'))) { console.error('先に npm run build をしてください'); process.exit(1); }
rmSync(P('win/web'), { recursive: true, force: true }); cpSync(P('dist/'), P('win/web/'), { recursive: true }); mkdirSync(P('release/'), { recursive: true });
run('go', ['run', 'github.com/akavel/rsrc@v0.10.2', '-arch', 'amd64', '-ico', 'icon.ico', '-o', 'icon_windows_amd64.syso'], { GOFLAGS: '-mod=mod' });
run('go', ['build', '-trimpath', '-ldflags', '-s -w -H windowsgui', '-o', '../release/FuwattoGOLF.exe', '.'], { GOOS: 'windows', GOARCH: 'amd64', CGO_ENABLED: '0' });
console.log(`release/FuwattoGOLF.exe … ${(statSync(P('release/FuwattoGOLF.exe')).size / 1e6).toFixed(0)} MB`);
