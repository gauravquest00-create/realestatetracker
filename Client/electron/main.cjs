const { app, BrowserWindow, shell, ipcMain, Notification } = require('electron');
const path = require('path');

const APP_URL = process.env.ELECTRON_START_URL || 'http://localhost:3000/login';
let mainWindow = null;

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 880,
    minWidth: 1024,
    minHeight: 700,
    title: 'Real Estate Tracker',
    icon: path.join(__dirname, '../public/icons/icon-512.png'),
    backgroundColor: '#0F1D3A',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  mainWindow.loadURL(APP_URL);

  // Open external links safely in the user's default browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      if (!url.startsWith(APP_URL.split('/').slice(0, 3).join('/'))) {
        shell.openExternal(url);
        return { action: 'deny' };
      }
    }
    return { action: 'allow' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

ipcMain.handle('desktop:notify', (_event, { title, body }) => {
  if (Notification.isSupported()) {
    new Notification({ title: String(title || 'Real Estate Tracker'), body: String(body || '') }).show();
    return { sent: true };
  }
  return { sent: false };
});

app.whenReady().then(() => {
  createMainWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
