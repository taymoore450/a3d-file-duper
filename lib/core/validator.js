/**
 * validator.js
 *
 * Validates file names for OS compatibility, checks for collisions,
 * and provides detailed validation results for preview.
 */

const fs = require('fs').promises;
const path = require('path');

// Windows forbidden characters (strictest rules, works across all platforms)
const FORBIDDEN_CHARS = /[<>:"|?*\x00-\x1F]/;
const FORBIDDEN_NAMES = new Set([
  'CON', 'PRN', 'AUX', 'NUL',
  'COM1', 'COM2', 'COM3', 'COM4', 'COM5', 'COM6', 'COM7', 'COM8', 'COM9',
  'LPT1', 'LPT2', 'LPT3', 'LPT4', 'LPT5', 'LPT6', 'LPT7', 'LPT8', 'LPT9'
]);

const MAX_PATH_LENGTH = 260; // Windows MAX_PATH limit
const MAX_FILENAME_LENGTH = 255; // Most file systems

/**
 * Validates an array of file names and returns detailed results.
 *
 * @param {string[]} names - Array of file names to validate
 * @param {string} outputDir - Target output directory
 * @returns {Promise<Array>} - Array of validation results
 *
 * Each result object contains:
 * - name: string - The file name
 * - valid: boolean - Overall validity
 * - errors: string[] - Critical errors (prevent creation)
 * - warnings: string[] - Non-critical issues
 * - status: 'ok' | 'warning' | 'error'
 * - exists: boolean - Whether file already exists (collision)
 *
 * @example
 * const results = await validateNames(['photo_001.jpg', 'photo_002.jpg'], '/output');
 * // Returns: [
 * //   { name: 'photo_001.jpg', valid: true, errors: [], warnings: [], status: 'ok', exists: false },
 * //   { name: 'photo_002.jpg', valid: true, errors: [], warnings: [], status: 'ok', exists: false }
 * // ]
 */
async function validateNames(names, outputDir) {
  const results = [];
  const nameSet = new Set(); // Track duplicates within the generated set

  for (const name of names) {
    const result = {
      name,
      valid: true,
      errors: [],
      warnings: [],
      status: 'ok',
      exists: false,
      fullPath: path.join(outputDir, name)
    };

    // === VALIDATION CHECKS ===

    // 1. Check for empty name
    if (!name || name.trim() === '') {
      result.errors.push('File name is empty');
      result.valid = false;
    }

    // 2. Check for forbidden characters
    if (FORBIDDEN_CHARS.test(name)) {
      result.errors.push('Contains forbidden characters (< > : " | ? * or control chars)');
      result.valid = false;
    }

    // 3. Check for forbidden Windows names
    const baseName = path.parse(name).name.toUpperCase();
    if (FORBIDDEN_NAMES.has(baseName)) {
      result.errors.push(`"${baseName}" is a reserved Windows name`);
      result.valid = false;
    }

    // 4. Check for trailing dots or spaces (Windows doesn't allow)
    if (name.endsWith('.') || name.endsWith(' ')) {
      result.errors.push('File name cannot end with a dot or space');
      result.valid = false;
    }

    // 5. Check filename length
    if (name.length > MAX_FILENAME_LENGTH) {
      result.errors.push(`File name too long (${name.length} > ${MAX_FILENAME_LENGTH} chars)`);
      result.valid = false;
    }

    // 6. Check full path length
    const fullPath = path.join(outputDir, name);
    if (fullPath.length > MAX_PATH_LENGTH) {
      result.warnings.push(`Full path length (${fullPath.length} chars) may exceed Windows limit (${MAX_PATH_LENGTH})`);
    }

    // 7. Check for duplicate names within the set
    if (nameSet.has(name)) {
      result.errors.push('Duplicate name in generated set');
      result.valid = false;
    } else {
      nameSet.add(name);
    }

    // 8. Check if file already exists (collision)
    try {
      await fs.access(fullPath, fs.constants.F_OK);
      result.exists = true;
      result.warnings.push('File already exists (collision)');
    } catch {
      // File doesn't exist, which is good
      result.exists = false;
    }

    // 9. Check for unusual characters (not errors, but warnings)
    if (/[^\x20-\x7E]/.test(name)) {
      result.warnings.push('Contains non-ASCII characters (may cause issues on some systems)');
    }

    // === DETERMINE STATUS ===

    if (result.errors.length > 0) {
      result.status = 'error';
      result.valid = false;
    } else if (result.warnings.length > 0) {
      result.status = 'warning';
    } else {
      result.status = 'ok';
    }

    results.push(result);
  }

  return results;
}

/**
 * Checks if a single file name is valid (synchronous, basic check).
 *
 * @param {string} name - File name to check
 * @returns {{valid: boolean, reason: string|null}}
 */
function isValidFileName(name) {
  if (!name || name.trim() === '') {
    return { valid: false, reason: 'File name is empty' };
  }

  if (FORBIDDEN_CHARS.test(name)) {
    return { valid: false, reason: 'Contains forbidden characters' };
  }

  const baseName = path.parse(name).name.toUpperCase();
  if (FORBIDDEN_NAMES.has(baseName)) {
    return { valid: false, reason: 'Reserved Windows name' };
  }

  if (name.endsWith('.') || name.endsWith(' ')) {
    return { valid: false, reason: 'Cannot end with dot or space' };
  }

  if (name.length > MAX_FILENAME_LENGTH) {
    return { valid: false, reason: 'File name too long' };
  }

  return { valid: true, reason: null };
}

/**
 * Finds collisions (existing files) in the target directory.
 *
 * @param {string[]} names - File names to check
 * @param {string} outputDir - Directory to check in
 * @returns {Promise<string[]>} - Array of names that already exist
 */
async function findCollisions(names, outputDir) {
  const collisions = [];

  for (const name of names) {
    const fullPath = path.join(outputDir, name);
    try {
      await fs.access(fullPath, fs.constants.F_OK);
      collisions.push(name);
    } catch {
      // File doesn't exist, not a collision
    }
  }

  return collisions;
}

/**
 * Sanitizes a file name by removing forbidden characters.
 * Useful for auto-correcting user input.
 *
 * @param {string} name - File name to sanitize
 * @returns {string} - Sanitized file name
 *
 * @example
 * sanitizeFileName('photo<test>.jpg') // "phototest.jpg"
 */
function sanitizeFileName(name) {
  // Replace forbidden chars with underscore
  let sanitized = name.replace(FORBIDDEN_CHARS, '_');

  // Remove trailing dots and spaces
  sanitized = sanitized.replace(/[\. ]+$/, '');

  // If it's a forbidden name, add underscore prefix
  const baseName = path.parse(sanitized).name.toUpperCase();
  if (FORBIDDEN_NAMES.has(baseName)) {
    const ext = path.extname(sanitized);
    sanitized = `_${baseName}${ext}`;
  }

  return sanitized;
}

module.exports = {
  validateNames,
  isValidFileName,
  findCollisions,
  sanitizeFileName,
  FORBIDDEN_CHARS,
  FORBIDDEN_NAMES,
  MAX_PATH_LENGTH,
  MAX_FILENAME_LENGTH
};
