/**
 * duplicator.js
 *
 * Core module for duplicating files.
 * Handles the physical file copying operations.
 */

const fs = require('fs').promises; // Promise-based async file operations
const path = require('path');

/**
 * Duplicates a source file N times with temporary names.
 *
 * @param {string} sourceFilePath - Absolute path to the source file
 * @param {number} count - Number of duplicates to create
 * @param {string} outputDir - Directory where duplicates will be created
 * @returns {Promise<string[]>} - Array of temporary file paths created
 *
 * @throws {Error} If source file doesn't exist
 * @throws {Error} If count is not a positive integer
 * @throws {Error} If output directory is not writable
 *
 * @example
 * const tempPaths = await duplicateFile('/path/to/photo.jpg', 5, '/path/to/output');
 * // Returns: ['/path/to/output/.tmp_001_photo.jpg', '/path/to/output/.tmp_002_photo.jpg', ...]
 */
async function duplicateFile(sourceFilePath, count, outputDir) {
  // === VALIDATION ===

  // Check if source file exists
  try {
    await fs.access(sourceFilePath, fs.constants.R_OK);
  } catch (error) {
    throw new Error(`Source file not found or not readable: ${sourceFilePath}`);
  }

  // Validate count
  if (!Number.isInteger(count) || count < 1) {
    throw new Error(`Count must be a positive integer, got: ${count}`);
  }

  // Check if output directory exists; create if it doesn't
  try {
    await fs.mkdir(outputDir, { recursive: true });
  } catch (error) {
    throw new Error(`Cannot create output directory: ${outputDir}`);
  }

  // === DUPLICATION ===

  const tempPaths = [];
  const sourceFileName = path.basename(sourceFilePath);

  // Copy the file N times with temporary names
  // We use .tmp_ prefix to avoid collisions and make cleanup easy
  for (let i = 0; i < count; i++) {
    const tempName = `.tmp_${String(i + 1).padStart(3, '0')}_${sourceFileName}`;
    const tempPath = path.join(outputDir, tempName);

    try {
      await fs.copyFile(sourceFilePath, tempPath);
      tempPaths.push(tempPath);
    } catch (error) {
      // If any copy fails, clean up partial copies
      await cleanupTempFiles(tempPaths);
      throw new Error(`Failed to copy file (iteration ${i + 1}): ${error.message}`);
    }
  }

  return tempPaths;
}

/**
 * Renames temp files to their final names atomically.
 * If any rename fails, rolls back all changes.
 *
 * @param {Array<{tempPath: string, finalPath: string}>} operations - Array of rename operations
 * @returns {Promise<string[]>} - Array of final file paths created
 *
 * @throws {Error} If any rename fails (and rolls back all changes)
 *
 * @example
 * await renameFiles([
 *   { tempPath: '/path/.tmp_001_photo.jpg', finalPath: '/path/photo_001.jpg' },
 *   { tempPath: '/path/.tmp_002_photo.jpg', finalPath: '/path/photo_002.jpg' }
 * ]);
 */
async function renameFiles(operations) {
  const completed = [];

  try {
    for (const { tempPath, finalPath } of operations) {
      await fs.rename(tempPath, finalPath);
      completed.push(finalPath);
    }
    return completed;
  } catch (error) {
    // Rollback: rename completed files back to temp names
    for (let i = 0; i < completed.length; i++) {
      const finalPath = completed[i];
      const tempPath = operations[i].tempPath;
      try {
        await fs.rename(finalPath, tempPath);
      } catch (rollbackError) {
        console.error(`Rollback failed for ${finalPath}:`, rollbackError);
      }
    }
    throw new Error(`Rename failed, rolled back changes: ${error.message}`);
  }
}

/**
 * Deletes temporary files (cleanup helper).
 *
 * @param {string[]} tempPaths - Array of temp file paths to delete
 * @returns {Promise<void>}
 */
async function cleanupTempFiles(tempPaths) {
  for (const tempPath of tempPaths) {
    try {
      await fs.unlink(tempPath);
    } catch (error) {
      // Ignore errors (file might not exist)
      console.warn(`Could not delete temp file ${tempPath}:`, error.message);
    }
  }
}

/**
 * Checks if a file exists at the given path.
 *
 * @param {string} filePath - Path to check
 * @returns {Promise<boolean>} - True if file exists
 */
async function fileExists(filePath) {
  try {
    await fs.access(filePath, fs.constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

// Export functions for use in other modules
module.exports = {
  duplicateFile,
  renameFiles,
  cleanupTempFiles,
  fileExists
};
