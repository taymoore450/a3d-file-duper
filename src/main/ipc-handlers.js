/**
 * ipc-handlers.js
 *
 * IPC (Inter-Process Communication) handlers
 * These functions handle requests from the renderer (GUI) and call core modules
 */

const { ipcMain, dialog, shell } = require('electron');
const path = require('path');
const { duplicateFile, renameFiles, fileExists } = require('./core/duplicator');
const { generateNames, validatePattern } = require('./core/renamer');
const { validateNames } = require('./core/validator');
const { createManifest, writeManifest, undoOperation, manifestExists, getManifestSummary } = require('./core/manifest');

/**
 * Register all IPC handlers
 * Call this from main/index.js after app is ready
 */
function registerIPCHandlers(mainWindow) {

  // ============================================================================
  // FILE & FOLDER DIALOGS
  // ============================================================================

  /**
   * Opens file picker dialog
   */
  ipcMain.handle('dialog:selectFile', async () => {
    const result = await dialog.showOpenDialog({
      title: 'Select File to Duplicate',
      properties: ['openFile'],
      filters: [
        { name: 'All Files', extensions: ['*'] }
      ]
    });

    if (result.canceled) {
      return null;
    }

    return result.filePaths[0];
  });

  /**
   * Opens folder picker dialog
   */
  ipcMain.handle('dialog:selectFolder', async () => {
    const result = await dialog.showOpenDialog({
      title: 'Select Output Folder',
      properties: ['openDirectory']
    });

    if (result.canceled) {
      return null;
    }

    return result.filePaths[0];
  });

  /**
   * Shows confirmation dialog
   */
  ipcMain.handle('dialog:confirm', async (event, options) => {
    const result = await dialog.showMessageBox({
      type: 'question',
      buttons: ['Cancel', 'OK'],
      defaultId: 1,
      title: options.title || 'Confirm',
      message: options.message || 'Are you sure?',
      detail: options.detail || ''
    });

    return result.response === 1; // True if OK was clicked
  });

  /**
   * Shows collision resolution dialog
   */
  ipcMain.handle('dialog:collision', async (event, fileName) => {
    const result = await dialog.showMessageBox({
      type: 'warning',
      buttons: ['Skip', 'Rename', 'Overwrite'],
      defaultId: 0,
      title: 'File Collision Detected',
      message: `The file "${fileName}" already exists.`,
      detail: 'What would you like to do?'
    });

    const actions = ['skip', 'rename', 'overwrite'];
    return actions[result.response];
  });

  // ============================================================================
  // PREVIEW GENERATION
  // ============================================================================

  /**
   * Generates preview of file names with validation
   */
  ipcMain.handle('duplication:preview', async (event, params) => {
    try {
      const { sourceFile, count, mode, config, outputDir } = params;

      // Determine output directory
      const targetDir = outputDir || path.dirname(sourceFile);

      // Generate names based on mode
      let names;

      if (mode === 'sequential') {
        // Sequential mode: use pattern
        const { baseName, startNumber, useSeparator = false } = config;
        const ext = path.extname(sourceFile);
        const endNum = startNumber + count - 1;
        const padding = String(endNum).length;
        const separator = useSeparator ? '_' : '';

        names = [];
        for (let i = 0; i < count; i++) {
          const num = startNumber + i;
          const paddedNum = String(num).padStart(padding, '0');
          const fileName = `${baseName}${separator}${paddedNum}${ext}`;
          names.push(fileName);
        }
      } else {
        // Non-sequential mode: use custom numbers
        const { baseName, numbers, useSeparator = false } = config;
        const ext = path.extname(sourceFile);
        const separator = useSeparator ? '_' : '';

        names = numbers.map(num => `${baseName}${separator}${num}${ext}`);
      }

      // Validate the generated names
      const validationResults = await validateNames(names, targetDir);

      // Return preview data
      return {
        success: true,
        names,
        validationResults,
        outputDir: targetDir
      };

    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  });

  // ============================================================================
  // FILE DUPLICATION
  // ============================================================================

  /**
   * Executes file duplication and renaming
   */
  ipcMain.handle('duplication:run', async (event, params) => {
    try {
      const { sourceFile, names, outputDir } = params;

      // Send progress update
      mainWindow.webContents.send('duplication:progress', {
        current: 0,
        total: names.length,
        status: 'Starting duplication...'
      });

      // Step 1: Duplicate files to temp names
      const tempPaths = await duplicateFile(sourceFile, names.length, outputDir);

      mainWindow.webContents.send('duplication:progress', {
        current: names.length / 2,
        total: names.length,
        status: 'Files duplicated, renaming...'
      });

      // Step 2: Prepare rename operations
      const renameOps = tempPaths.map((tempPath, i) => ({
        tempPath,
        finalPath: path.join(outputDir, names[i])
      }));

      // Step 3: Handle collisions if any
      const collisions = [];
      for (const op of renameOps) {
        if (await fileExists(op.finalPath)) {
          collisions.push(path.basename(op.finalPath));
        }
      }

      if (collisions.length > 0) {
        // Ask user what to do about collisions
        const action = await dialog.showMessageBox({
          type: 'warning',
          buttons: ['Cancel', 'Skip Collisions', 'Overwrite All'],
          defaultId: 0,
          title: 'File Collisions Detected',
          message: `${collisions.length} file(s) already exist.`,
          detail: collisions.slice(0, 5).join('\n') + (collisions.length > 5 ? `\n...and ${collisions.length - 5} more` : '')
        });

        if (action.response === 0) {
          // Cancel - clean up temp files
          const { cleanupTempFiles } = require('./core/duplicator');
          await cleanupTempFiles(tempPaths);
          return {
            success: false,
            error: 'Operation cancelled by user'
          };
        }

        if (action.response === 1) {
          // Skip collisions - filter out existing files
          const filteredOps = [];
          const filteredNames = [];
          for (let i = 0; i < renameOps.length; i++) {
            if (!await fileExists(renameOps[i].finalPath)) {
              filteredOps.push(renameOps[i]);
              filteredNames.push(names[i]);
            }
          }
          // Update operations and names
          renameOps.length = 0;
          renameOps.push(...filteredOps);
          names.length = 0;
          names.push(...filteredNames);
        }
        // If response === 2 (Overwrite), continue with all operations
      }

      // Step 4: Rename files atomically
      const finalPaths = await renameFiles(renameOps);

      mainWindow.webContents.send('duplication:progress', {
        current: names.length,
        total: names.length,
        status: 'Writing manifest...'
      });

      // Step 5: Write manifest for undo
      const manifest = createManifest(sourceFile, finalPaths, 'custom');
      await writeManifest(outputDir, manifest);

      mainWindow.webContents.send('duplication:progress', {
        current: names.length,
        total: names.length,
        status: 'Complete!'
      });

      return {
        success: true,
        filesCreated: finalPaths.length,
        outputDir
      };

    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  });

  // ============================================================================
  // UNDO OPERATION
  // ============================================================================

  /**
   * Undoes the last duplication operation
   */
  ipcMain.handle('duplication:undo', async (event, outputDir) => {
    try {
      // Check if manifest exists
      const hasManifest = await manifestExists(outputDir);

      if (!hasManifest) {
        return {
          success: false,
          error: 'No operation found to undo in this directory'
        };
      }

      // Get manifest summary for confirmation
      const summary = await getManifestSummary(outputDir);

      // Ask for confirmation
      const confirmed = await dialog.showMessageBox({
        type: 'warning',
        buttons: ['Cancel', 'Undo'],
        defaultId: 0,
        title: 'Confirm Undo',
        message: `This will delete ${summary.count} file(s)`,
        detail: `Operation from: ${new Date(summary.timestamp).toLocaleString()}\nSource: ${summary.sourceFile}\n\nThis action cannot be undone.`
      });

      if (confirmed.response === 0) {
        return {
          success: false,
          error: 'Undo cancelled by user'
        };
      }

      // Perform undo
      const result = await undoOperation(outputDir);

      return {
        success: true,
        deletedCount: result.deletedCount,
        failedCount: result.failedCount,
        errors: result.errors
      };

    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  });

  // ============================================================================
  // SYSTEM OPERATIONS
  // ============================================================================

  /**
   * Opens a folder in the system file explorer
   */
  ipcMain.handle('system:openFolder', async (event, folderPath) => {
    try {
      await shell.openPath(folderPath);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  });
}

module.exports = { registerIPCHandlers };
