/**
 * manifest.js
 *
 * Manages operation manifests for undo functionality.
 * Writes a JSON file tracking all created files so they can be deleted later.
 */

const fs = require('fs').promises;
const path = require('path');

const MANIFEST_FILENAME = '.file-dupe-manifest.json';

/**
 * Creates a manifest object for an operation.
 *
 * @param {string} sourceFile - Original source file path
 * @param {string[]} createdFiles - Array of file paths created
 * @param {string} pattern - Naming pattern used
 * @returns {object} - Manifest object
 */
function createManifest(sourceFile, createdFiles, pattern) {
  return {
    version: '1.0',
    timestamp: new Date().toISOString(),
    sourceFile,
    pattern,
    filesCreated: createdFiles,
    count: createdFiles.length
  };
}

/**
 * Writes a manifest file to the output directory.
 *
 * @param {string} outputDir - Directory where files were created
 * @param {object} manifest - Manifest object
 * @returns {Promise<string>} - Path to the manifest file created
 *
 * @example
 * await writeManifest('/output', {
 *   sourceFile: '/source/photo.jpg',
 *   filesCreated: ['/output/photo_001.jpg', '/output/photo_002.jpg'],
 *   pattern: '{base}_{seq:001}'
 * });
 */
async function writeManifest(outputDir, manifest) {
  const manifestPath = path.join(outputDir, MANIFEST_FILENAME);

  try {
    // Write manifest with pretty formatting (2-space indent)
    const json = JSON.stringify(manifest, null, 2);
    await fs.writeFile(manifestPath, json, 'utf8');
    return manifestPath;
  } catch (error) {
    throw new Error(`Failed to write manifest: ${error.message}`);
  }
}

/**
 * Reads a manifest file from a directory.
 *
 * @param {string} outputDir - Directory to read manifest from
 * @returns {Promise<object|null>} - Manifest object, or null if not found
 *
 * @example
 * const manifest = await readManifest('/output');
 * if (manifest) {
 *   console.log('Last operation created', manifest.count, 'files');
 * }
 */
async function readManifest(outputDir) {
  const manifestPath = path.join(outputDir, MANIFEST_FILENAME);

  try {
    const json = await fs.readFile(manifestPath, 'utf8');
    return JSON.parse(json);
  } catch (error) {
    if (error.code === 'ENOENT') {
      // File doesn't exist, return null
      return null;
    }
    throw new Error(`Failed to read manifest: ${error.message}`);
  }
}

/**
 * Undoes an operation by deleting files listed in the manifest.
 *
 * @param {string} outputDir - Directory containing the manifest
 * @returns {Promise<{deletedCount: number, failedCount: number, errors: string[]}>}
 *
 * @example
 * const result = await undoOperation('/output');
 * console.log(`Deleted ${result.deletedCount} files, ${result.failedCount} failed`);
 */
async function undoOperation(outputDir) {
  const manifest = await readManifest(outputDir);

  if (!manifest) {
    throw new Error('No manifest found in directory (nothing to undo)');
  }

  const result = {
    deletedCount: 0,
    failedCount: 0,
    errors: []
  };

  // Delete each file listed in the manifest
  for (const filePath of manifest.filesCreated) {
    try {
      await fs.unlink(filePath);
      result.deletedCount++;
    } catch (error) {
      result.failedCount++;
      result.errors.push(`Failed to delete ${filePath}: ${error.message}`);
    }
  }

  // Delete the manifest file itself
  const manifestPath = path.join(outputDir, MANIFEST_FILENAME);
  try {
    await fs.unlink(manifestPath);
  } catch (error) {
    // Don't count manifest deletion failure in stats
    console.warn('Could not delete manifest file:', error.message);
  }

  return result;
}

/**
 * Checks if a manifest exists in a directory.
 *
 * @param {string} outputDir - Directory to check
 * @returns {Promise<boolean>} - True if manifest exists
 */
async function manifestExists(outputDir) {
  const manifestPath = path.join(outputDir, MANIFEST_FILENAME);
  try {
    await fs.access(manifestPath, fs.constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

/**
 * Gets summary info from a manifest without reading all files.
 *
 * @param {string} outputDir - Directory containing manifest
 * @returns {Promise<object|null>} - Summary info or null
 *
 * @example
 * const summary = await getManifestSummary('/output');
 * // { timestamp: '2025-10-31T14:30:00.000Z', count: 5, pattern: '{base}_{seq:001}' }
 */
async function getManifestSummary(outputDir) {
  const manifest = await readManifest(outputDir);

  if (!manifest) {
    return null;
  }

  return {
    timestamp: manifest.timestamp,
    count: manifest.count,
    pattern: manifest.pattern,
    sourceFile: path.basename(manifest.sourceFile)
  };
}

module.exports = {
  createManifest,
  writeManifest,
  readManifest,
  undoOperation,
  manifestExists,
  getManifestSummary,
  MANIFEST_FILENAME
};
