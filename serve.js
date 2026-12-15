#!/usr/bin/env node
/**
 * 点读翻译 · 零依赖本地服务器
 * ------------------------------------------------------------
 * 用途：在本机启动一个静态服务器，让浏览器通过 http:// 访问应用。
 * 为什么需要它：直接用 file:// 打开时，浏览器会拦截本地词典的
 * 异步加载（CORS），且翻译接口在某些情况下受限。用 http:// 打开
 * 可获得完整功能（Kuromoji 精确拆句 + 在线翻译）。
 *
 * 特点：
 *   - 只用 Node.js 内置模块，不需要 npm install
 *   - 端口被占用时自动 +1 寻找可用端口
 *   - 启动后自动打开默认浏览器
 *   - 正确设置 MIME；词典 .dat.gzx 原样返回，绝不设置 Content-Encoding
 *
 * 用法：node serve.js [端口]
 * 停止：按 Ctrl+C
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const ROOT = __dirname;
const START_PORT = parseInt(process.argv[2], 10) || 8080;

// 常见 MIME 类型。词典 .dat.gzx 必须是 application/octet-stream，
// 且不能带 Content-Encoding， Kuromoji 会在前端自行 gunzip 解压。
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.gzx': 'application/octet-stream', // Kuromoji 词典（gzip 内容，前端解压）
  '.gz': 'application/octet-stream',
  '.dat': 'application/octet-stream',
};

function mimeOf(file) {
  const ext = path.extname(file).toLowerCase();
  return MIME[ext] || 'application/octet-stream';
}

// 防止路径穿越：解析后必须仍位于 ROOT 之内
function safePath(urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath.split('?')[0].split('#')[0]);
  } catch (_) {
    decoded = urlPath;
  }
  if (decoded === '/' || decoded === '') decoded = '/index.html';
  const full = path.resolve(ROOT, '.' + decoded);
  if (full !== ROOT && !full.startsWith(ROOT + path.sep)) return null;
  return full;
}

function openBrowser(url) {
  const platform = process.platform;
  let cmd;
  if (platform === 'win32') cmd = `start "" "${url}"`;
  else if (platform === 'darwin') cmd = `open "${url}"`;
  else cmd = `xdg-open "${url}" >/dev/null 2>&1 || true`;
  exec(cmd, () => {}); // 失败也不影响服务器运行
}

const server = http.createServer((req, res) => {
  const filePath = safePath(req.url || '/');
  if (!filePath) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('403 Forbidden');
  }
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('404 Not Found: ' + (req.url || ''));
    }
    const headers = {
      'Content-Type': mimeOf(filePath),
      'Content-Length': stat.size,
      'Cache-Control': 'no-cache',
      // 注意：绝不设置 Content-Encoding: gzip，
      // 否则浏览器会先解压一次，Kuromoji 再解压导致词典加载失败。
    };
    res.writeHead(200, headers);
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(filePath).pipe(res);
  });
});

function listen(port, triesLeft) {
  server.once('error', (err) => {
    if (err.code === 'EADDRINUSE' && triesLeft > 0) {
      console.log(`端口 ${port} 被占用，尝试 ${port + 1} ...`);
      listen(port + 1, triesLeft - 1);
    } else {
      console.error('启动失败：', err.message);
      process.exit(1);
    }
  });
  server.listen(port, () => {
    const url = `http://localhost:${port}/`;
    console.log('');
    console.log('  点读翻译 已启动');
    console.log('  ─────────────────────────────');
    console.log('  请在浏览器打开：' + url);
    console.log('  停止服务：按 Ctrl+C');
    console.log('');
    openBrowser(url);
  });
}

listen(START_PORT, 20);
