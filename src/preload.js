/**
 * preload.js
 *
 * Preload Script - The "security bridge" between main and renderer
 *
 * This script runs in a special context that has access to both:
 * - Node.js APIs (like `require`)
 * - Browser APIs (like `window`, `document`)
 *
 * It uses contextBridge to expose ONLY safe, controlled APIs to the renderer.
 * This prevents the renderer from directly accessing Node.js (security risk).
 *
 * Think of it as a bouncer: renderer can only do what we explicitly allow here.
 */

const { contextBridge, ipcRenderer, webUtils } = require('electron');

/**
 * Expose safe APIs to the renderer process.
 * These will be available as `window.electronAPI` in the renderer.
 */
contextBridge.exposeInMainWorld('electronAPI', {
  /**
   * Gets the file system path for a File object (used for drag-and-drop).
   * @param {File} file - File object from drag-and-drop
   * @returns {string} - Full file system path
   */
  getPathForFile: (file) => webUtils.getPathForFile(file),

  /**
   * Opens a file picker dialog and returns the selected file path.
   * @returns {Promise<string|null>} - File path or null if canceled
   */
  selectFile: () => ipcRenderer.invoke('dialog:selectFile'),

  /**
   * Opens a folder picker dialog and returns the selected folder path.
   * @returns {Promise<string|null>} - Folder path or null if canceled
   */
  selectFolder: () => ipcRenderer.invoke('dialog:selectFolder'),

  /**
   * Generates a preview of file names based on pattern.
   * @param {object} params - { sourceFile, count, pattern, outputDir }
   * @returns {Promise<object>} - Preview results with validation
   */
  generatePreview: (params) => ipcRenderer.invoke('duplication:preview', params),

  /**
   * Executes the file duplication and renaming operation.
   * @param {object} params - { sourceFile, count, pattern, outputDir }
   * @returns {Promise<object>} - Operation result
   */
  runDuplication: (params) => ipcRenderer.invoke('duplication:run', params),

  /**
   * Undoes the last operation in a directory.
   * @param {string} outputDir - Directory containing the manifest
   * @returns {Promise<object>} - Undo result
   */
  undoOperation: (outputDir) => ipcRenderer.invoke('duplication:undo', outputDir),

  /**
   * Opens a folder in the system file explorer.
   * @param {string} folderPath - Path to folder to open
   */
  openFolder: (folderPath) => ipcRenderer.invoke('system:openFolder', folderPath),

  /**
   * Shows a confirmation dialog.
   * @param {object} options - { title, message, detail }
   * @returns {Promise<boolean>} - True if confirmed
   */
  showConfirmDialog: (options) => ipcRenderer.invoke('dialog:confirm', options),

  /**
   * Shows a collision resolution dialog (Skip / Rename / Overwrite).
   * @param {string} fileName - Name of the conflicting file
   * @returns {Promise<string>} - 'skip' | 'rename' | 'overwrite'
   */
  showCollisionDialog: (fileName) => ipcRenderer.invoke('dialog:collision', fileName),

  /**
   * Listens for progress updates during duplication.
   * @param {function} callback - Called with progress data
   */
  onProgress: (callback) => {
    ipcRenderer.on('duplication:progress', (event, data) => callback(data));
  },

  /**
   * Removes the progress listener.
   */
  removeProgressListener: () => {
    ipcRenderer.removeAllListeners('duplication:progress');
  }
});

// Log that preload script loaded successfully
console.log('Preload script loaded. electronAPI available in renderer.');
