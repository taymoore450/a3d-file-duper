/**
 * main/index.js
 *
 * Electron Main Process - The "backbone" of the app
 *
 * This process:
 * - Creates and manages the application window
 * - Has full access to Node.js APIs (file system, etc.)
 * - Communicates with the renderer (UI) via IPC
 * - Runs in the background (not visible to user)
 */

const { app, BrowserWindow, Menu } = require('electron');
const path = require('path');
const { registerIPCHandlers } = require('./ipc-handlers');

// Keep a global reference to prevent garbage collection
let mainWindow;

/**
 * Creates the main application window.
 */
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1000,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      // Security: Enable context isolation (renderer can't access Node.js directly)
      contextIsolation: true,

      // Security: Disable Node.js integration in renderer (prevents accidental security holes)
      nodeIntegration: false,

      // Preload script: Secure bridge between main and renderer
      preload: path.join(__dirname, '../preload.js')
    },
    // Visual settings - A3D Dark Mode
    backgroundColor: '#282828', // Modern Carbon from A3D brand
    title: 'A3D File Duplicator',
    show: false // Don't show until ready (prevents flash)
  });

  // Load the UI (HTML file)
  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));

  // Show window when ready (smooth appearance)
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Open DevTools automatically in development
  if (process.env.NODE_ENV === 'development' || process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools();
  }

  // Clean up when window is closed
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Register IPC handlers for communication with renderer
  registerIPCHandlers(mainWindow);
}

/**
 * Creates the application menu.
 */
function createMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Quit',
          accelerator: 'CmdOrCtrl+Q',
          click: () => {
            app.quit();
          }
        }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' }
      ]
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'About',
          click: () => {
            const { dialog } = require('electron');
            dialog.showMessageBox({
              type: 'info',
              title: 'About A3D File Duplicator',
              message: 'A3D File Duplicator v1.0.0',
              detail: 'A precision file duplication and bulk-renaming tool by A3D Manufacturing.\n\n"Where Ideas Take Shape"\n\nBuilt with Electron + Node.js'
            });
          }
        }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

// ============================================================================
// APP LIFECYCLE EVENTS
// ============================================================================

/**
 * When Electron has finished initialization and is ready to create windows.
 */
app.whenReady().then(() => {
  createWindow();
  createMenu();

  // On macOS, re-create window when dock icon is clicked and no windows are open
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

/**
 * Quit when all windows are closed (except on macOS).
 */
app.on('window-all-closed', () => {
  // On macOS, apps typically stay open until user explicitly quits (Cmd+Q)
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

/**
 * Security: Prevent navigation to external websites.
 */
app.on('web-contents-created', (event, contents) => {
  contents.on('will-navigate', (event, navigationUrl) => {
    const parsedUrl = new URL(navigationUrl);

    // Only allow navigation to local files
    if (parsedUrl.protocol !== 'file:') {
      event.preventDefault();
      console.warn('Blocked navigation to external URL:', navigationUrl);
    }
  });
});

// ============================================================================
// DEVELOPMENT HELPERS
// ============================================================================

// Log startup info
console.log('===================================================');
console.log('  A3D File Duplicator - "Where Ideas Take Shape"');
console.log('===================================================');
console.log('Electron version:', process.versions.electron);
console.log('Node version:', process.versions.node);
console.log('Platform:', process.platform);
console.log('===================================================');
