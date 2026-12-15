'use strict';
const { app, BrowserWindow, shell, Menu } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');

// 打包后：应用静态文件放在 resources/app/ 下（跟随 main.js 所在目录）
const ROOT = __dirname;

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
  '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.gzx': 'application/octet-stream', '.gz': 'application/octet-stream',
  '.dat': 'application/octet-stream',
};
function mimeOf(f) { return MIME[path.extname(f).toLowerCase()] || 'application/octet-stream'; }
function safePath(u) {
  let d; try { d = decodeURIComponent((u || '/').split('?')[0].split('#')[0]); } catch (_) { d = u; }
  if (d === '/' || d === '') d = '/index.html';
  const full = path.resolve(ROOT, '.' + d);
  if (full !== ROOT && !full.startsWith(ROOT + path.sep)) return null;
  return full;
}

let server = null;
function startServer() {
  return new Promise((resolve) => {
    server = http.createServer((req, res) => {
      const fp = safePath(req.url);
      if (!fp) { res.writeHead(403); return res.end('403'); }
      fs.stat(fp, (err, st) => {
        if (err || !st.isFile()) { res.writeHead(404); return res.end('404 ' + req.url); }
        res.writeHead(200, { 'Content-Type': mimeOf(fp), 'Content-Length': st.size, 'Cache-Control': 'no-cache' });
        if (req.method === 'HEAD') return res.end();
        fs.createReadStream(fp).pipe(res);
      });
    });
    // 端口 0 = 系统分配空闲端口，避免和其他程序冲突
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  });
}

async function createWindow() {
  const port = await startServer();
  const win = new BrowserWindow({
    width: 1100, height: 780, minWidth: 720, minHeight: 520,
    title: '点读翻译',
    icon: path.join(__dirname, 'build', 'icon.ico'),
    backgroundColor: '#eaf2fb',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      spellcheck: false,
    },
  });
  Menu.setApplicationMenu(null);
  win.loadURL('http://127.0.0.1:' + port + '/');

  // 外部链接用系统浏览器打开，不在应用内跳转
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => { if (server) server.close(); if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
