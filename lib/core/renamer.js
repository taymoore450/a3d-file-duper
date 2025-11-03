/**
 * renamer.js
 *
 * Parses naming patterns with tokens and generates file names.
 * Supports: {base}, {ext}, {seq}, {date}, {time}, {rand}
 */

const path = require('path');

/**
 * Generates an array of file names based on a pattern.
 *
 * @param {string} sourceFilePath - Original file path
 * @param {number} count - Number of names to generate
 * @param {string} pattern - Naming pattern with tokens (e.g., "{base}_{seq:003}")
 * @param {object} options - Optional settings
 * @param {string} options.outputDir - Output directory (defaults to source file's directory)
 * @returns {string[]} - Array of generated file names (not full paths)
 *
 * @example
 * generateNames('/path/photo.jpg', 3, '{base}_{seq:001}')
 * // Returns: ['photo_001.jpg', 'photo_002.jpg', 'photo_003.jpg']
 */
function generateNames(sourceFilePath, count, pattern, options = {}) {
  const { outputDir } = options;

  // Parse the source file
  const parsedPath = path.parse(sourceFilePath);
  const base = parsedPath.name; // filename without extension
  const ext = parsedPath.ext.slice(1); // extension without the dot

  const names = [];

  for (let i = 0; i < count; i++) {
    let name = pattern;

    // Replace all tokens in the pattern
    name = replaceTokens(name, {
      base,
      ext,
      index: i,
      count
    });

    // Auto-append extension if not explicitly included in pattern
    // (unless the pattern already contains {ext} token)
    if (ext && !pattern.includes('{ext}') && !name.endsWith(`.${ext}`)) {
      name = `${name}.${ext}`;
    }

    names.push(name);
  }

  return names;
}

/**
 * Replaces all tokens in a pattern string.
 *
 * @param {string} pattern - Pattern with tokens
 * @param {object} context - Context data (base, ext, index, count)
 * @returns {string} - Pattern with tokens replaced
 *
 * Token syntax: {token:format|option=value|option=value}
 */
function replaceTokens(pattern, context) {
  const { base, ext, index, count } = context;

  // Match tokens like {base}, {seq:003}, {seq:003|start=7|step=2}, etc.
  const tokenRegex = /\{([^}]+)\}/g;

  return pattern.replace(tokenRegex, (match, tokenContent) => {
    // Parse the token: "seq:003|start=7|step=2" → {name: "seq", format: "003", options: {start: 7, step: 2}}
    const parsed = parseToken(tokenContent);

    switch (parsed.name) {
      case 'base':
        return base;

      case 'ext':
        return ext;

      case 'seq':
        return generateSequence(index, parsed.format, parsed.options);

      case 'date':
        return formatDate(parsed.format || 'YYYY-MM-DD');

      case 'time':
        return formatTime(parsed.format || 'HHmm');

      case 'rand':
        const length = parseInt(parsed.format) || 5;
        return generateRandom(length);

      default:
        // Unknown token, leave as-is
        return match;
    }
  });
}

/**
 * Parses a token string into name, format, and options.
 *
 * @param {string} tokenContent - Content inside braces (e.g., "seq:003|start=7|step=2")
 * @returns {{name: string, format: string|null, options: object}}
 *
 * @example
 * parseToken('seq:003|start=7|step=2')
 * // Returns: { name: 'seq', format: '003', options: { start: 7, step: 2 } }
 */
function parseToken(tokenContent) {
  const parts = tokenContent.split('|');
  const mainPart = parts[0]; // e.g., "seq:003"
  const optionParts = parts.slice(1); // e.g., ["start=7", "step=2"]

  // Split main part into name and format
  const [name, format] = mainPart.split(':');

  // Parse options
  const options = {};
  for (const opt of optionParts) {
    const [key, value] = opt.split('=');
    // Try to parse as number, fallback to string
    options[key.trim()] = isNaN(value) ? value.trim() : Number(value);
  }

  return {
    name: name.trim(),
    format: format ? format.trim() : null,
    options
  };
}

/**
 * Generates a sequence number with optional formatting.
 *
 * @param {number} index - Current index (0-based)
 * @param {string|null} format - Format string (e.g., "003" for zero-padding)
 * @param {object} options - Options (start, step)
 * @returns {string} - Formatted sequence number
 *
 * @example
 * generateSequence(0, '003', { start: 7, step: 2 }) // "007"
 * generateSequence(1, '003', { start: 7, step: 2 }) // "009"
 */
function generateSequence(index, format, options) {
  const start = options.start !== undefined ? options.start : 1;
  const step = options.step !== undefined ? options.step : 1;

  const number = start + (index * step);

  // If format is provided (e.g., "003"), use it for zero-padding
  if (format && /^\d+$/.test(format)) {
    const paddingLength = format.length;
    return String(number).padStart(paddingLength, '0');
  }

  return String(number);
}

/**
 * Formats the current date.
 *
 * @param {string} format - Date format string (YYYY, MM, DD)
 * @returns {string} - Formatted date
 *
 * @example
 * formatDate('YYYY-MM-DD') // "2025-10-31"
 */
function formatDate(format) {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');

  return format
    .replace('YYYY', year)
    .replace('MM', month)
    .replace('DD', day);
}

/**
 * Formats the current time.
 *
 * @param {string} format - Time format string (HH, mm, ss)
 * @returns {string} - Formatted time
 *
 * @example
 * formatTime('HHmm') // "1445"
 */
function formatTime(format) {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');

  return format
    .replace('HH', hours)
    .replace('mm', minutes)
    .replace('ss', seconds);
}

/**
 * Generates a random alphanumeric string.
 *
 * @param {number} length - Length of random string
 * @returns {string} - Random string
 *
 * @example
 * generateRandom(5) // "k3Jm9"
 */
function generateRandom(length) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * Validates a naming pattern (checks for syntax errors).
 *
 * @param {string} pattern - Pattern to validate
 * @returns {{valid: boolean, error: string|null}}
 *
 * @example
 * validatePattern('{base}_{seq:003}') // { valid: true, error: null }
 * validatePattern('{base_{seq}') // { valid: false, error: 'Unmatched braces' }
 */
function validatePattern(pattern) {
  // Check for unmatched braces
  const openCount = (pattern.match(/\{/g) || []).length;
  const closeCount = (pattern.match(/\}/g) || []).length;

  if (openCount !== closeCount) {
    return { valid: false, error: 'Unmatched braces in pattern' };
  }

  // Check for empty pattern
  if (pattern.trim() === '') {
    return { valid: false, error: 'Pattern cannot be empty' };
  }

  // Check if pattern contains at least {seq} or {rand} (or will produce unique names)
  if (!pattern.match(/\{seq[:\}]/) && !pattern.match(/\{rand[:\}]/)) {
    // Warning: all names will be identical (not an error, but worth flagging)
    return {
      valid: true,
      error: null,
      warning: 'Pattern does not include {seq} or {rand} - all names will be identical'
    };
  }

  return { valid: true, error: null };
}

module.exports = {
  generateNames,
  replaceTokens,
  parseToken,
  validatePattern
};
