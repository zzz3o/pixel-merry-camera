// Local photo sharing for the pixel camera.
//
// The finished collage is POSTed to this machine's own dev/preview server and
// saved in ./shared. A phone on the same Wi-Fi scans a QR code pointing at
// http://<this PC's LAN address>:<port>/s/<id> and gets a small save page.
//
// Booth mode (`tunnel: true`) also opens a Cloudflare quick tunnel to the
// read-only save server, so the QR code works from any network (LTE/5G too).
// Only the /s/<id> pages are reachable through it; uploads stay on this PC.

import {spawn, type ChildProcess} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {createServer, type IncomingMessage, type Server, type ServerResponse} from 'node:http';
import {networkInterfaces} from 'node:os';
import {join} from 'node:path';
import type {Connect, Plugin} from 'vite';

const DIR = join(process.cwd(), 'shared');
const MAX_BYTES = 20 * 1024 * 1024;
const ID_RE = /^[a-z0-9]{10}$/;
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const VIRTUAL_IF = /(vethernet|virtualbox|vmware|wsl|docker|hyper-v|loopback|tailscale|zerotier|bluetooth)/i;

/** LAN IPv4 addresses, most likely home/office Wi-Fi first. */
export function lanAddresses(): string[] {
  const found: {ip: string; score: number}[] = [];
  for (const [name, list] of Object.entries(networkInterfaces())) {
    for (const a of list ?? []) {
      if (a.family !== 'IPv4' || a.internal) continue;
      let score = 0;
      if (a.address.startsWith('192.168.')) score += 3;
      else if (a.address.startsWith('10.')) score += 2;
      else if (/^172\.(1[6-9]|2\d|3[01])\./.test(a.address)) score += 1;
      else if (a.address.startsWith('169.254.')) score -= 5;
      if (VIRTUAL_IF.test(name)) score -= 4;
      if (/wi-?fi|wlan|wireless/i.test(name)) score += 1;
      found.push({ip: a.address, score});
    }
  }
  return found.sort((x, y) => y.score - x.score).map(f => f.ip);
}

function readBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > MAX_BYTES) {
        reject(new Error('too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function json(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function savePage(id: string) {
  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="theme-color" content="#0c1f17" />
<title>픽셀 메리 카메라 · 사진 저장</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; background: #0c1f17; color: #fbf6ea;
         font-family: ui-monospace, "Courier New", monospace; display: flex;
         flex-direction: column; align-items: center; gap: 18px; padding: 24px 16px 40px; }
  h1 { font-size: 20px; margin: 4px 0 0; letter-spacing: 1px; }
  p { margin: 0; color: #c9d8c5; font-size: 14px; text-align: center; line-height: 1.5; }
  img { width: 100%; max-width: 520px; image-rendering: pixelated; border: 3px solid #fbf6ea;
        box-shadow: 6px 6px 0 #06120c; background: #13301f; -webkit-touch-callout: default; }
  a.btn { display: inline-block; background: #d7263d; color: #fffaf0; text-decoration: none;
          padding: 14px 22px; font-size: 16px; font-weight: bold; box-shadow: 4px 4px 0 #06120c; }
  a.btn:active { transform: translate(2px, 2px); box-shadow: 2px 2px 0 #06120c; }
</style>
</head>
<body>
  <h1>★ MERRY PIXEL CHRISTMAS ★</h1>
  <img src="/s/${id}.png" alt="픽셀 크리스마스 콜라주" />
  <a class="btn" href="/s/${id}.png?download=1" download="pixel-merry-${id}.png">사진 저장하기</a>
  <p>버튼이 안 되면 사진을 길게 눌러<br />‘사진 앱에 저장’ 또는 ‘이미지 저장’을 선택하세요.</p>
</body>
</html>`;
}

/** Where the phone should open a saved collage. */
type SaveOrigin = () => {protocol: 'http' | 'https'; port: number | undefined};
/** Public tunnel base URL once it is up, e.g. https://a-b-c.trycloudflare.com */
type PublicBase = () => string | null;

function middleware(getOrigin: SaveOrigin, getPublic: PublicBase = () => null): Connect.NextHandleFunction {
  return (req, res, next) => {
    const url = new URL(req.url ?? '/', 'http://local');

    if (url.pathname === '/api/share' && req.method === 'POST') {
      readBody(req)
        .then(buf => {
          if (buf.length < 8 || !buf.subarray(0, 8).equals(PNG_MAGIC)) {
            json(res, 400, {error: 'PNG 이미지만 받을 수 있어요.'});
            return;
          }
          if (!existsSync(DIR)) mkdirSync(DIR, {recursive: true});
          let id = '';
          do {
            id = randomBytes(8).toString('base64url').toLowerCase().replace(/[^a-z0-9]/g, '').padEnd(10, '0').slice(0, 10);
          } while (existsSync(join(DIR, `${id}.png`)));
          writeFileSync(join(DIR, `${id}.png`), buf);
          const {protocol, port} = getOrigin();
          const hosts = lanAddresses();
          const base = getPublic();
          json(res, 200, {
            id,
            path: `/s/${id}`,
            publicUrl: base ? `${base}/s/${id}` : null,
            lanUrls: port ? hosts.map(h => `${protocol}://${h}:${port}/s/${id}`) : [],
          });
        })
        .catch(() => json(res, 413, {error: '사진이 너무 커요.'}));
      return;
    }

    const m = /^\/s\/([a-z0-9]+)(\.png)?$/.exec(url.pathname);
    if (m && req.method === 'GET') {
      const id = m[1];
      const file = join(DIR, `${id}.png`);
      if (!ID_RE.test(id) || !existsSync(file)) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.end('사진을 찾을 수 없어요.');
        return;
      }
      if (m[2]) {
        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        if (url.searchParams.has('download')) {
          res.setHeader('Content-Disposition', `attachment; filename="pixel-merry-${id}.png"`);
        }
        res.end(readFileSync(file));
      } else {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.end(savePage(id));
      }
      return;
    }
    next();
  };
}

export interface ShareOptions {
  /**
   * When the app itself runs on HTTPS with a self-signed certificate (tablet
   * mode), phones would hit a certificate warning. Serve the save pages on
   * this plain-HTTP port instead; it only answers /s/<id> routes.
   */
  savePort?: number;
  /**
   * Expose the save server (savePort) through a Cloudflare quick tunnel so
   * phones on any network can open the QR link. Needs `cloudflared`: on PATH,
   * at ./tools/cloudflared.exe, or named by the CLOUDFLARED env variable.
   */
  tunnel?: boolean;
}

const TUNNEL_URL = /https:\/\/[a-z0-9]+(?:-[a-z0-9]+)+\.trycloudflare\.com/;

function cloudflaredBin() {
  if (process.env.CLOUDFLARED) return process.env.CLOUDFLARED;
  const local = join(process.cwd(), 'tools', process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared');
  return existsSync(local) ? local : 'cloudflared';
}

export function sharePlugin(options: ShareOptions = {}): Plugin {
  let saveServer: Server | null = null;
  let tunnel: ChildProcess | null = null;
  let publicBase: string | null = null;
  const getPublic = () => publicBase;

  const startTunnel = (log: (msg: string) => void) => {
    if (!options.tunnel || !options.savePort || tunnel) return;
    const child = spawn(cloudflaredBin(), ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${options.savePort}`], {
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    tunnel = child;
    const onOutput = (chunk: Buffer) => {
      if (publicBase) return;
      const m = TUNNEL_URL.exec(chunk.toString());
      if (!m) return;
      publicBase = m[0];
      log(`\n  🌐 QR 저장 페이지 공개 주소: ${publicBase}  (어떤 네트워크에서든 열려요)\n`);
    };
    child.stdout?.on('data', onOutput);
    child.stderr?.on('data', onOutput);
    child.on('error', err => {
      tunnel = null;
      log(
        (err as NodeJS.ErrnoException).code === 'ENOENT'
          ? '  cloudflared를 찾지 못해서 QR은 같은 Wi-Fi에서만 열려요. (tools/cloudflared.exe 에 두거나 설치해 주세요)'
          : `  공개 터널을 열지 못했어요: ${err.message}`,
      );
    });
    child.on('exit', () => {
      if (tunnel === child) tunnel = null;
      if (publicBase) log('  공개 터널이 닫혔어요. 이제 QR은 같은 Wi-Fi에서만 열려요.');
      publicBase = null;
    });
    process.once('exit', () => child.kill());
  };

  const startSaveServer = (log: (msg: string) => void) => {
    if (!options.savePort || saveServer) return;
    const handle = middleware(() => ({protocol: 'http', port: options.savePort}), getPublic);
    saveServer = createServer((req, res) => {
      const path = new URL(req.url ?? '/', 'http://local').pathname;
      // Only the read-only save pages are reachable here; no uploads.
      if (!path.startsWith('/s/') || req.method !== 'GET') {
        res.statusCode = 404;
        res.end();
        return;
      }
      handle(req as Connect.IncomingMessage, res, () => {
        res.statusCode = 404;
        res.end();
      });
    });
    saveServer.on('error', err => log(`  사진 저장 서버를 켜지 못했어요 (포트 ${options.savePort}): ${err.message}`));
    saveServer.listen(options.savePort, '0.0.0.0', () => startTunnel(log));
  };

  const announce = (protocol: string, port: number | undefined, log: (msg: string) => void) => {
    if (options.tunnel && port) {
      log(`\n  🎄 이 노트북에서 열기: ${protocol}://localhost:${port}\n`);
      return;
    }
    const ip = lanAddresses()[0];
    if (!ip || !port) return;
    log(`\n  🎄 태블릿에서 열기: ${protocol}://${ip}:${port}\n`);
  };

  const origin = (https: boolean, port: number | undefined): ReturnType<SaveOrigin> =>
    options.savePort ? {protocol: 'http', port: options.savePort} : {protocol: https ? 'https' : 'http', port};

  return {
    name: 'pixel-camera-share',
    configureServer(server) {
      server.middlewares.use(middleware(() => origin(!!server.config.server.https, server.config.server.port), getPublic));
      startSaveServer(msg => server.config.logger.info(msg));
      server.httpServer?.once('listening', () =>
        announce(server.config.server.https ? 'https' : 'http', server.config.server.port, msg => server.config.logger.info(msg)),
      );
      server.httpServer?.once('close', () => {
        saveServer?.close();
        tunnel?.kill();
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware(() => origin(!!server.config.preview.https, server.config.preview.port), getPublic));
      startSaveServer(msg => server.config.logger.info(msg));
      server.httpServer?.once('listening', () =>
        announce(server.config.preview.https ? 'https' : 'http', server.config.preview.port, msg => server.config.logger.info(msg)),
      );
      server.httpServer?.once('close', () => {
        saveServer?.close();
        tunnel?.kill();
      });
    },
  };
}
