const { app, BrowserWindow, ipcMain, dialog, shell, Menu, nativeTheme, protocol, net } = require('electron');
const { pathToFileURL } = require('url');
const { Readable } = require('stream');
protocol.registerSchemesAsPrivileged([
  { scheme: 'pevo-img', privileges: { standard: true, secure: true, supportFetchAPI: true } },
  { scheme: 'pevo-vid', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }
]);
const fs = require('fs');
const path = require('path');

app.setName('P-Evo');
if (process.platform === 'win32') app.setAppUserModelId('com.ouz.pevo');

const pad = (n) => String(n).padStart(2, '0');
const stamp = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const KEEP_BACKUPS = 30;

// Veriler: Belgeler\P-Evo\p-evo-veriler.json (yazılamazsa uygulama veri klasörü)
let baseDir = null;
function dataDir() {
  if (baseDir) return baseDir;
  const candidates = [path.join(app.getPath('documents'), 'P-Evo'), path.join(app.getPath('userData'), 'Veriler')];
  for (const dir of candidates) {
    try {
      fs.mkdirSync(path.join(dir, 'yedekler'), { recursive: true });
      fs.accessSync(dir, fs.constants.W_OK);
      baseDir = dir;
      return dir;
    } catch (e) { /* sıradakini dene */ }
  }
  baseDir = app.getPath('userData');
  return baseDir;
}
const dataFile = () => path.join(dataDir(), 'p-evo-veriler.json');
const journalFile = () => path.join(dataDir(), 'gunluk.md');
const libFile = () => path.join(dataDir(), 'kutuphane.md');
const backupDir = () => path.join(dataDir(), 'yedekler');
const imgDir = () => { const d = path.join(dataDir(), 'resimler'); fs.mkdirSync(d, { recursive: true }); return d; };
const IMG_RE = /^[a-z0-9]{6,40}\.(png|jpg|jpeg|gif|webp)$/;
const vidDir = () => { const d = path.join(dataDir(), 'videolar'); fs.mkdirSync(d, { recursive: true }); return d; };
const VID_RE = /^[a-z0-9]{6,40}\.(mp4|webm|mov|m4v)$/;
const VID_TYPES = { mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime' };
const newName = (ext) => Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + '.' + ext;

function writeAtomic(file, text) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, text, 'utf8');
  fs.renameSync(tmp, file);
}

function validJson(text) {
  try { const o = JSON.parse(text); return o && o.C && Array.isArray(o.C.areas) ? o : null; } catch (e) { return null; }
}

function dailyBackup(json) {
  fs.mkdirSync(backupDir(), { recursive: true });
  writeAtomic(path.join(backupDir(), `p-evo-yedek-${stamp()}.json`), json);
  const files = fs.readdirSync(backupDir()).filter((f) => /^p-evo-yedek-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
  for (const f of files.slice(0, Math.max(0, files.length - KEEP_BACKUPS))) {
    try { fs.unlinkSync(path.join(backupDir(), f)); } catch (e) { /* önemli değil */ }
  }
}

function saveAll(json, md, lib) {
  if (!validJson(json)) throw new Error('Geçersiz veri');
  writeAtomic(dataFile(), json);
  if (typeof md === 'string') writeAtomic(journalFile(), md);
  if (typeof lib === 'string') writeAtomic(libFile(), lib);
  dailyBackup(json);
}

function migrateFromAdim() {
  try {
    const oldDir = path.join(app.getPath('documents'), 'Adim');
    const oldFile = path.join(oldDir, 'adim-veriler.json');
    if (fs.existsSync(dataFile()) || !fs.existsSync(oldFile)) return;
    const text = fs.readFileSync(oldFile, 'utf8');
    if (!validJson(text)) return;
    writeAtomic(dataFile(), text);
    const oldJournal = path.join(oldDir, 'gunluk.md');
    if (fs.existsSync(oldJournal)) fs.copyFileSync(oldJournal, journalFile());
  } catch (e) { /* taşınamazsa yeni başlar */ }
}

ipcMain.handle('load', () => {
  migrateFromAdim();
  try {
    const text = fs.readFileSync(dataFile(), 'utf8');
    if (validJson(text)) return { data: text, from: 'main' };
  } catch (e) { /* dosya yok ya da okunamadı */ }
  // Ana dosya bozuksa en yeni sağlam yedeği kullan
  try {
    const files = fs.readdirSync(backupDir()).filter((f) => f.endsWith('.json')).sort().reverse();
    for (const f of files) {
      const text = fs.readFileSync(path.join(backupDir(), f), 'utf8');
      if (validJson(text)) return { data: text, from: f };
    }
  } catch (e) { /* yedek yok */ }
  return { data: null, from: null };
});

ipcMain.handle('save', (e, json, md, lib) => {
  saveAll(json, md, lib);
  return { ok: true, at: Date.now() };
});

ipcMain.on('saveSync', (e, json, md, lib) => {
  try { saveAll(json, md, lib); e.returnValue = true; } catch (err) { e.returnValue = false; }
});

ipcMain.handle('export', async (e, json) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  const r = await dialog.showSaveDialog(win, {
    title: 'Verileri dışa aktar',
    defaultPath: path.join(app.getPath('documents'), `P-Evo-yedek-${stamp()}.json`),
    filters: [{ name: 'P-Evo yedeği', extensions: ['json'] }]
  });
  if (r.canceled || !r.filePath) return null;
  fs.writeFileSync(r.filePath, json, 'utf8');
  return r.filePath;
});

ipcMain.handle('import', async (e) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  const r = await dialog.showOpenDialog(win, {
    title: 'Yedekten geri yükle',
    defaultPath: backupDir(),
    filters: [{ name: 'P-Evo yedeği', extensions: ['json'] }],
    properties: ['openFile']
  });
  if (r.canceled || !r.filePaths[0]) return null;
  const text = fs.readFileSync(r.filePaths[0], 'utf8');
  if (!validJson(text)) return { error: 'Bu dosya bir P-Evo yedeği değil ya da bozuk.' };
  // Geri yüklemeden önce mevcut hali sakla
  try {
    const now = new Date();
    fs.copyFileSync(dataFile(), path.join(backupDir(), `geri-yukleme-oncesi-${stamp(now)}-${pad(now.getHours())}${pad(now.getMinutes())}.json`));
  } catch (err) { /* mevcut dosya yoksa sorun değil */ }
  return { data: text };
});

ipcMain.on('theme', (e, t) => {
  nativeTheme.themeSource = ['light', 'dark', 'system'].includes(t) ? t : 'system';
  const w = BrowserWindow.fromWebContents(e.sender);
  if (w) w.setBackgroundColor(nativeTheme.shouldUseDarkColors ? '#111317' : '#FAFAF8');
});

ipcMain.handle('saveImage', (e, bytes, ext) => {
  if (!['png', 'jpg', 'gif', 'webp'].includes(ext)) throw new Error('Desteklenmeyen resim türü');
  const buf = Buffer.from(bytes);
  if (!buf.length || buf.length > 25 * 1024 * 1024) throw new Error('Resim çok büyük');
  const name = Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + '.' + ext;
  fs.writeFileSync(path.join(imgDir(), name), buf);
  return name;
});
ipcMain.handle('deleteImages', (e, names) => {
  for (const n of Array.isArray(names) ? names : []) {
    if (typeof n !== 'string') continue;
    const dir = IMG_RE.test(n) ? imgDir() : VID_RE.test(n) ? vidDir() : null;
    if (dir) { try { fs.unlinkSync(path.join(dir, n)); } catch (err) { /* yoksa sorun değil */ } }
  }
  return true;
});
ipcMain.handle('saveVideoPath', async (e, src) => {
  if (typeof src !== 'string' || !src) throw new Error('Dosya yolu yok');
  const ext = path.extname(src).slice(1).toLowerCase();
  if (!VID_TYPES[ext]) throw new Error('type');
  const st = await fs.promises.stat(src);
  if (!st.isFile() || st.size > 4 * 1024 * 1024 * 1024) throw new Error('Video çok büyük');
  const name = newName(ext);
  await fs.promises.copyFile(src, path.join(vidDir(), name));
  return name;
});
ipcMain.handle('saveVideoBytes', async (e, bytes, ext) => {
  if (!VID_TYPES[ext]) throw new Error('type');
  const buf = Buffer.from(bytes);
  if (!buf.length || buf.length > 300 * 1024 * 1024) throw new Error('Video çok büyük');
  const name = newName(ext);
  await fs.promises.writeFile(path.join(vidDir(), name), buf);
  return name;
});

ipcMain.handle('openFolder', () => shell.openPath(dataDir()));
ipcMain.handle('info', () => ({ dir: dataDir(), file: dataFile() }));

// Pencere boyutunu hatırla
const boundsFile = () => path.join(app.getPath('userData'), 'pencere.json');
function loadBounds() {
  try { return JSON.parse(fs.readFileSync(boundsFile(), 'utf8')); } catch (e) { return null; }
}

function createWindow() {
  const b = loadBounds() || {};
  const win = new BrowserWindow({
    width: b.width || 1320,
    height: b.height || 880,
    x: b.x, y: b.y,
    minWidth: 900,
    minHeight: 600,
    title: 'P-Evo',
    icon: path.join(__dirname, 'icon.png'),
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#111317' : '#FAFAF8',
    autoHideMenuBar: true,
    show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false }
  });
  if (b.maximized) win.maximize();
  win.once('ready-to-show', () => win.show());
  win.on('close', () => {
    try { fs.writeFileSync(boundsFile(), JSON.stringify({ ...win.getNormalBounds(), maximized: win.isMaximized() })); } catch (e) { /* önemli değil */ }
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.loadFile(path.join(__dirname, 'index.html'));
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const w = BrowserWindow.getAllWindows()[0];
    if (w) { if (w.isMinimized()) w.restore(); w.focus(); }
  });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    protocol.handle('pevo-img', (req) => {
      let name = '';
      try { name = decodeURIComponent(new URL(req.url).pathname.replace(/^\//, '')); } catch (e) { /* geçersiz */ }
      if (!IMG_RE.test(name)) return new Response('', { status: 404 });
      return net.fetch(pathToFileURL(path.join(imgDir(), name)).toString());
    });
    protocol.handle('pevo-vid', async (req) => {
      let name = '';
      try { name = decodeURIComponent(new URL(req.url).pathname.replace(/^\//, '')); } catch (e) { /* geçersiz */ }
      if (!VID_RE.test(name)) return new Response('', { status: 404 });
      const file = path.join(vidDir(), name);
      let st;
      try { st = await fs.promises.stat(file); } catch (e) { return new Response('', { status: 404 }); }
      const type = VID_TYPES[path.extname(name).slice(1)] || 'application/octet-stream';
      const size = st.size, range = req.headers.get('range');
      if (range) {
        const m = /bytes=(\d*)-(\d*)/.exec(range);
        let start = 0, end = size - 1;
        if (m && m[1]) { start = +m[1]; if (m[2]) end = +m[2]; } else if (m && m[2]) { start = Math.max(0, size - +m[2]); }
        end = Math.min(end, size - 1);
        if (start > end || start >= size) return new Response('', { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
        return new Response(Readable.toWeb(fs.createReadStream(file, { start, end })), { status: 206, headers: { 'Content-Type': type, 'Content-Length': String(end - start + 1), 'Content-Range': `bytes ${start}-${end}/${size}`, 'Accept-Ranges': 'bytes' } });
      }
      return new Response(Readable.toWeb(fs.createReadStream(file)), { status: 200, headers: { 'Content-Type': type, 'Content-Length': String(size), 'Accept-Ranges': 'bytes' } });
    });
    createWindow();
  });
  app.on('window-all-closed', () => app.quit());
}
