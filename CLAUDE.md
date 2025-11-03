# A3D File Duplicator - Technical Documentation

## Project Overview

**A3D File Duplicator** is a precision file duplication and bulk-renaming tool created by A3D Manufacturing ("Where Ideas Take Shape"). The application allows users to duplicate a single file N times with flexible naming patterns using token-based templates.

**Current Status:** Electron desktop application
**Target Goal:** Convert to Node.js CLI application

---

## Core Features

1. **File Duplication**: Duplicate any file N times (1-1000 copies)
2. **Flexible Naming Patterns**: Token-based naming system with support for:
   - `{base}` - Original filename without extension
   - `{ext}` - File extension
   - `{seq:003}` - Sequential numbering with zero-padding
   - `{seq:003|start=7|step=2}` - Custom sequences (start, step options)
   - `{date:YYYY-MM-DD}` - Current date formatting
   - `{time:HHmm}` - Current time formatting
   - `{rand:5}` - Random alphanumeric strings

3. **Two Numbering Modes**:
   - **Sequential**: Automatic sequential numbering (001, 002, 003...)
   - **Non-Sequential**: Custom number lists (001, 005, 010, 025...)

4. **Validation & Preview**:
   - Pre-execution preview of all generated filenames
   - File name validation (OS compatibility, forbidden characters, reserved names)
   - Collision detection (warns if files already exist)
   - Path length validation (Windows MAX_PATH compatibility)

5. **Undo Functionality**:
   - Manifest-based tracking of created files
   - One-click undo to delete all files from last operation
   - Hidden `.file-dupe-manifest.json` file stores operation metadata

6. **Safety Features**:
   - Atomic operations with rollback on failure
   - Temporary file staging (`.tmp_` prefix)
   - Comprehensive error handling
   - Offline-only (no network dependencies)

---

## Architecture

### Current Structure (Electron App)

```
src/
├── main/                    # Node.js backend (Electron main process)
│   ├── core/               # Core business logic (platform-agnostic)
│   │   ├── duplicator.js   # File copying and renaming operations
│   │   ├── renamer.js      # Pattern parsing and name generation
│   │   ├── validator.js    # File name validation and collision detection
│   │   └── manifest.js     # Undo functionality via manifest tracking
│   ├── index.js            # Electron main process entry point
│   ├── ipc-handlers.js     # IPC communication handlers
│   └── test-cli.js         # CLI test harness (uses core modules)
├── renderer/               # Browser frontend (HTML/CSS/JS)
│   ├── index.html          # UI layout
│   ├── styles.css          # Styling
│   └── app.js              # UI logic and event handling
└── preload.js              # Security bridge (IPC exposure)
```

### Core Module Details

#### 1. `duplicator.js` - File Operations

**Purpose**: Handles physical file copying and renaming

**Key Functions**:
- `duplicateFile(sourceFilePath, count, outputDir)` → `Promise<string[]>`
  - Creates N copies of source file with temporary names (`.tmp_001_`, `.tmp_002_`, etc.)
  - Returns array of temporary file paths
  - Validates source file exists and is readable
  - Creates output directory if needed
  - Cleanup on failure (deletes partial copies)

- `renameFiles(operations)` → `Promise<string[]>`
  - Atomically renames temp files to final names
  - `operations` = array of `{tempPath, finalPath}` objects
  - Rollback mechanism: if any rename fails, reverts all completed renames
  - Returns array of final file paths created

- `cleanupTempFiles(tempPaths)` → `Promise<void>`
  - Helper to delete temporary files
  - Used during error recovery

- `fileExists(filePath)` → `Promise<boolean>`
  - Checks if file exists

**Error Handling**:
- Validates source file exists before copying
- Creates output directory recursively if missing
- Rolls back all changes if any operation fails
- Throws descriptive errors with context

---

#### 2. `renamer.js` - Pattern Parsing & Name Generation

**Purpose**: Parses naming patterns and generates file names using tokens

**Key Functions**:
- `generateNames(sourceFilePath, count, pattern, options)` → `string[]`
  - Main function to generate N file names from a pattern
  - Auto-appends extension if not explicitly in pattern
  - Returns array of file names (not full paths)

- `replaceTokens(pattern, context)` → `string`
  - Replaces all tokens in pattern with actual values
  - Context includes: `{base, ext, index, count}`
  - Uses regex to find tokens: `/\{([^}]+)\}/g`

- `parseToken(tokenContent)` → `{name, format, options}`
  - Parses token syntax: `"seq:003|start=7|step=2"`
  - Returns: `{name: 'seq', format: '003', options: {start: 7, step: 2}}`

- `generateSequence(index, format, options)` → `string`
  - Generates sequence numbers with zero-padding
  - Supports `start` and `step` options
  - Default: start=1, step=1

- `formatDate(format)` → `string`
  - Formats current date (YYYY, MM, DD)
  - Example: `YYYY-MM-DD` → `2025-10-31`

- `formatTime(format)` → `string`
  - Formats current time (HH, mm, ss)
  - Example: `HHmm` → `1445`

- `generateRandom(length)` → `string`
  - Generates random alphanumeric string
  - Uses A-Z, a-z, 0-9

- `validatePattern(pattern)` → `{valid, error, warning?}`
  - Validates pattern syntax
  - Checks for unmatched braces
  - Warns if pattern missing `{seq}` or `{rand}` (all names identical)

**Token System**:
```
{base}                     → "photo"
{ext}                      → "jpg"
{seq:003}                  → "001", "002", "003"...
{seq:003|start=5}          → "005", "006", "007"...
{seq:003|start=1|step=5}   → "001", "006", "011"...
{date:YYYY-MM-DD}          → "2025-10-31"
{time:HHmmss}              → "143025"
{rand:8}                   → "k3Jm9Xyz"
```

**Example Patterns**:
```
{base}_{seq:001}                → photo_001.jpg, photo_002.jpg
{base}_copy_{seq:003|start=7}   → photo_copy_007.jpg, photo_copy_008.jpg
{date:YYYY-MM-DD}_{base}        → 2025-10-31_photo.jpg (all same!)
{base}_{rand:5}                 → photo_k3Jm9.jpg, photo_Xy8pQ.jpg
```

---

#### 3. `validator.js` - File Name Validation

**Purpose**: Validates file names for OS compatibility and checks for collisions

**Key Functions**:
- `validateNames(names, outputDir)` → `Promise<Array>`
  - Validates array of file names
  - Returns detailed validation results for each name
  - Checks: forbidden chars, reserved names, length limits, collisions, duplicates

- `isValidFileName(name)` → `{valid, reason}`
  - Quick synchronous validation check
  - Basic validity test

- `findCollisions(names, outputDir)` → `Promise<string[]>`
  - Returns array of names that already exist in output directory

- `sanitizeFileName(name)` → `string`
  - Auto-corrects forbidden characters (replaces with `_`)
  - Removes trailing dots/spaces
  - Prefixes reserved Windows names with `_`

**Validation Result Object**:
```javascript
{
  name: "photo_001.jpg",
  valid: true,
  errors: [],           // Critical errors (prevent creation)
  warnings: [],         // Non-critical issues
  status: 'ok',         // 'ok' | 'warning' | 'error'
  exists: false,        // File collision detection
  fullPath: "/output/photo_001.jpg"
}
```

**Validation Checks**:
1. Empty name check
2. Forbidden characters: `< > : " | ? *` and control chars (`\x00-\x1F`)
3. Reserved Windows names: `CON, PRN, AUX, NUL, COM1-9, LPT1-9`
4. Trailing dots or spaces (Windows incompatible)
5. Filename length (max 255 chars)
6. Full path length (max 260 chars on Windows)
7. Duplicate names within generated set
8. File collision (already exists)
9. Non-ASCII characters (warning only)

**Constants**:
- `FORBIDDEN_CHARS`: `/[<>:"|?*\x00-\x1F]/`
- `FORBIDDEN_NAMES`: Set of Windows reserved names
- `MAX_PATH_LENGTH`: 260 (Windows MAX_PATH)
- `MAX_FILENAME_LENGTH`: 255 (most file systems)

---

#### 4. `manifest.js` - Undo Functionality

**Purpose**: Tracks created files for undo operations

**Key Functions**:
- `createManifest(sourceFile, createdFiles, pattern)` → `object`
  - Creates manifest object with metadata
  - Returns: `{version, timestamp, sourceFile, pattern, filesCreated, count}`

- `writeManifest(outputDir, manifest)` → `Promise<string>`
  - Writes manifest to `.file-dupe-manifest.json` in output directory
  - Pretty-formatted JSON (2-space indent)
  - Returns manifest path

- `readManifest(outputDir)` → `Promise<object|null>`
  - Reads manifest from directory
  - Returns null if not found

- `undoOperation(outputDir)` → `Promise<{deletedCount, failedCount, errors}>`
  - Deletes all files listed in manifest
  - Deletes manifest file itself
  - Returns statistics about deleted/failed files

- `manifestExists(outputDir)` → `Promise<boolean>`
  - Checks if manifest exists

- `getManifestSummary(outputDir)` → `Promise<object|null>`
  - Returns summary without reading full manifest
  - Returns: `{timestamp, count, pattern, sourceFile}`

**Manifest Structure**:
```json
{
  "version": "1.0",
  "timestamp": "2025-10-31T14:30:00.000Z",
  "sourceFile": "/source/photo.jpg",
  "pattern": "{base}_{seq:001}",
  "filesCreated": [
    "/output/photo_001.jpg",
    "/output/photo_002.jpg"
  ],
  "count": 2
}
```

---

## User Interface Flow (Current Electron App)

### Section 1: Select Source File
- Drag & drop zone or file picker
- Displays selected file path
- "Clear" button to reset

### Section 2: Configure Duplication

**Numbering Mode Toggle**:
- Sequential mode (default)
- Non-Sequential mode

**Number of Copies** (shared field):
- Input: 1-1000
- **Issue Fixed**: Now appears in both modes (was only in Sequential panel)

**Sequential Mode Panel**:
- Base Name input (defaults to source filename)
- Starting Number input (default: 1)
- Use Separator checkbox (adds `_` between name and number)
- Live preview: First and Last filename

**Non-Sequential Mode Panel**:
- Base Name input (synced with Sequential mode)
- Use Separator checkbox (synced with Sequential mode)
- Grid of number inputs (one per copy)
- "Validate Number Lengths" button
  - Success: Green checkmark, shows all numbers validated
  - Warning: Yellow warning, highlights mismatched lengths

**Output Directory**:
- Defaults to source file's directory
- "Browse" button to select custom directory
- "Reset" button to restore default

### Section 3: Preview
- "Generate Preview" button
- Preview table with columns:
  - `#` - File number
  - `File Name` - Generated name
  - `Status` - ✓ (ok) / ⚠ (warning) / ✗ (error)
  - `Issues` - List of errors/warnings
- Color-coded rows:
  - Green: OK
  - Yellow: Warning
  - Red: Error

### Section 4: Execute
- "Run Duplication" button (disabled until valid preview)
- "Undo Last Run" button
- "Open Output Folder" button

### Section 5: Status Log
- Timestamped log entries
- Color-coded: info (blue), success (green), warning (yellow), error (red)
- Auto-scrolls to bottom
- Max 100 entries (auto-prunes older entries)

---

## Operation Workflow

### Duplication Workflow

1. **User selects source file**
   - UI updates with file path
   - Base name auto-populated from filename

2. **User configures settings**
   - Choose numbering mode
   - Set number of copies
   - Enter base name and options
   - Select output directory (optional)

3. **User generates preview**
   - UI calls backend with parameters
   - Backend generates names using `renamer.generateNames()`
   - Backend validates names using `validator.validateNames()`
   - UI displays preview table
   - "Run" button enabled only if no errors

4. **User clicks "Run Duplication"**
   - Backend duplicates file with `duplicator.duplicateFile()` → temp files
   - Backend renames temps to final names with `duplicator.renameFiles()`
   - Backend writes manifest with `manifest.writeManifest()`
   - UI shows success message
   - "Open Folder" button enabled

5. **Error handling**
   - Any error triggers rollback
   - Temp files cleaned up
   - User notified with error message

### Undo Workflow

1. **User clicks "Undo Last Run"**
2. Backend checks for manifest with `manifest.readManifest()`
3. Backend deletes files with `manifest.undoOperation()`
4. Manifest deleted
5. UI shows success/failure statistics

---

## Sequential vs Non-Sequential Modes

### Sequential Mode
- Simple, automatic numbering
- Parameters:
  - Base name
  - Starting number (default: 1)
  - Number of copies
  - Use separator (adds `_`)
- Auto-calculates padding based on ending number
- Example: 5 copies starting at 7 → `007, 008, 009, 010, 011`

### Non-Sequential Mode
- Custom number for each copy
- Parameters:
  - Base name
  - Number of copies
  - Custom number inputs (one per file)
  - Use separator (adds `_`)
- Validation checks all numbers have consistent length
- Example: 3 copies with numbers `001, 005, 025`

**Shared State**:
- Base name syncs between modes
- Separator checkbox syncs between modes
- Number of copies shared (now fixed in UI)

---

## CLI Test Harness (test-cli.js)

The project already includes a CLI test script that uses all core modules. This demonstrates how to use the core logic without Electron.

### Usage

**Duplication**:
```bash
node src/main/test-cli.js <source-file> <count> <pattern> [output-dir]

# Examples:
node src/main/test-cli.js photo.jpg 5 "{base}_{seq:001}"
node src/main/test-cli.js doc.pdf 10 "{base}_copy_{seq:003|start=7|step=2}" ./output
```

**Undo**:
```bash
node src/main/test-cli.js --undo <output-dir>

# Example:
node src/main/test-cli.js --undo ./output
```

### CLI Workflow

1. Parse command-line arguments
2. Validate pattern with `validatePattern()`
3. Generate names with `generateNames()`
4. Validate names with `validateNames()`
5. If errors, exit
6. Duplicate files with `duplicateFile()`
7. Rename files with `renameFiles()`
8. Write manifest with `writeManifest()`
9. Display success message

---

## Node.js CLI Conversion Plan

### Goals

1. **Convert Electron app → standalone Node.js CLI**
2. **Preserve all core functionality** (duplicator, renamer, validator, manifest)
3. **Enhanced CLI interface** with:
   - Interactive prompts (using `inquirer` or similar)
   - Both interactive and non-interactive modes
   - Progress indicators
   - Better error messages
4. **Package as installable CLI tool** (`npm install -g`)

### Proposed CLI Interface

#### Interactive Mode (default)

```bash
$ file-dupe

? Select source file: [file picker]
? Number of copies: 5
? Numbering mode:
  ❯ Sequential
    Non-Sequential
? Base name: photo
? Starting number: 1
? Use separator: Yes
? Output directory: (same as source)

Preview:
  1. photo_1.jpg   ✓ OK
  2. photo_2.jpg   ✓ OK
  3. photo_3.jpg   ✓ OK
  4. photo_4.jpg   ✓ OK
  5. photo_5.jpg   ✓ OK

? Proceed with duplication? (Y/n)

✓ Created 5 files in /output/path
```

#### Non-Interactive Mode (flags)

```bash
$ file-dupe <source> -n 5 -p "{base}_{seq:001}" -o ./output
$ file-dupe photo.jpg --count 10 --pattern "{base}_copy_{seq:003}"
$ file-dupe --undo ./output
$ file-dupe --help
```

### Package Structure

```
file-dupe/
├── bin/
│   └── file-dupe.js         # CLI entry point (shebang)
├── lib/
│   ├── core/                # Existing core modules (unchanged)
│   │   ├── duplicator.js
│   │   ├── renamer.js
│   │   ├── validator.js
│   │   └── manifest.js
│   ├── cli/                 # New CLI-specific code
│   │   ├── interactive.js   # Interactive prompt flow
│   │   ├── commands.js      # Command handlers
│   │   └── display.js       # Terminal output formatting
│   └── index.js             # Main CLI logic
├── tests/                   # Unit tests
├── package.json             # CLI configuration
├── README.md
└── CLAUDE.md                # This file
```

### Dependencies Needed

**Required**:
- Core Node.js modules only (fs, path) - already used

**Recommended**:
- `commander` or `yargs` - CLI argument parsing
- `inquirer` or `prompts` - Interactive prompts
- `chalk` - Terminal colors
- `ora` - Spinners and progress
- `cli-table3` - Preview table formatting
- `boxen` - Pretty message boxes

**Optional**:
- `glob` - File pattern matching for source selection
- `update-notifier` - Check for CLI updates

### CLI Entry Point (bin/file-dupe.js)

```javascript
#!/usr/bin/env node

const { program } = require('commander');
const pkg = require('../package.json');
const commands = require('../lib/cli/commands');

program
  .name('file-dupe')
  .description('A3D File Duplicator - Precision file duplication tool')
  .version(pkg.version);

// Main duplication command
program
  .argument('[source]', 'Source file to duplicate')
  .option('-n, --count <number>', 'Number of copies', parseInt)
  .option('-p, --pattern <pattern>', 'Naming pattern')
  .option('-o, --output <dir>', 'Output directory')
  .option('-i, --interactive', 'Run in interactive mode')
  .action(commands.duplicate);

// Undo command
program
  .command('undo')
  .argument('[directory]', 'Directory containing manifest')
  .action(commands.undo);

program.parse();
```

### Interactive Flow (lib/cli/interactive.js)

Use `inquirer` or `prompts` to create step-by-step wizard:

1. File selection (file path input or picker)
2. Number of copies (number input, 1-1000)
3. Numbering mode (list choice: Sequential / Non-Sequential)
4. Mode-specific options:
   - Sequential: base name, starting number, separator
   - Non-Sequential: base name, separator, number inputs
5. Output directory (path input, default to source dir)
6. Generate preview (show table)
7. Confirmation (Y/n)
8. Execute duplication
9. Success message with undo instructions

### Non-Interactive Flow (lib/cli/commands.js)

```javascript
async function duplicate(source, options) {
  // Validate arguments
  if (!source || !options.count || !options.pattern) {
    console.error('Error: Missing required arguments');
    program.help();
  }

  // Use core modules
  const { generateNames } = require('../core/renamer');
  const { validateNames } = require('../core/validator');
  const { duplicateFile, renameFiles } = require('../core/duplicator');
  const { createManifest, writeManifest } = require('../core/manifest');

  // Execute workflow (same as test-cli.js)
  // 1. Validate pattern
  // 2. Generate names
  // 3. Validate names
  // 4. Show preview
  // 5. Duplicate files
  // 6. Rename files
  // 7. Write manifest
  // 8. Success message
}

async function undo(directory) {
  // Use manifest.undoOperation()
  // Show results
}
```

### Display Helpers (lib/cli/display.js)

```javascript
const chalk = require('chalk');
const Table = require('cli-table3');

function showPreviewTable(validationResults) {
  const table = new Table({
    head: ['#', 'File Name', 'Status', 'Issues'],
    style: { head: ['cyan'] }
  });

  validationResults.forEach((result, i) => {
    const statusIcon = result.status === 'ok' ? chalk.green('✓')
                     : result.status === 'warning' ? chalk.yellow('⚠')
                     : chalk.red('✗');

    const issues = [...result.errors, ...result.warnings].join(', ') || 'OK';

    table.push([i + 1, result.name, statusIcon, issues]);
  });

  console.log(table.toString());
}

function showSuccess(count, outputDir) {
  console.log(chalk.green(`\n✓ Success! Created ${count} files in ${outputDir}`));
  console.log(chalk.gray(`To undo: file-dupe undo "${outputDir}"\n`));
}

function showError(message) {
  console.log(chalk.red(`\n✗ Error: ${message}\n`));
}
```

### Package.json Configuration

```json
{
  "name": "@a3d/file-duplicator",
  "version": "1.0.0",
  "description": "A3D Manufacturing precision file duplication and bulk-renaming tool",
  "bin": {
    "file-dupe": "./bin/file-dupe.js"
  },
  "main": "lib/index.js",
  "scripts": {
    "test": "node --test tests/**/*.test.js",
    "prepublishOnly": "npm test"
  },
  "keywords": ["file", "duplicate", "rename", "bulk", "cli"],
  "author": "A3D Manufacturing",
  "license": "MIT",
  "engines": {
    "node": ">=18.0.0"
  },
  "dependencies": {
    "commander": "^11.0.0",
    "inquirer": "^9.0.0",
    "chalk": "^5.0.0",
    "ora": "^7.0.0",
    "cli-table3": "^0.6.3"
  },
  "devDependencies": {
    "@types/node": "^20.0.0"
  }
}
```

### Installation

```bash
# Local development
npm link

# Global install from npm
npm install -g @a3d/file-duplicator

# Run
file-dupe
```

---

## Testing Strategy

### Unit Tests (tests/)

Test each core module independently:

**duplicator.test.js**:
- Test file duplication with various counts
- Test temp file naming
- Test rollback on failure
- Test cleanup functions

**renamer.test.js**:
- Test pattern parsing
- Test token replacement for all token types
- Test sequence generation with options
- Test pattern validation

**validator.test.js**:
- Test forbidden character detection
- Test reserved name detection
- Test path length validation
- Test collision detection
- Test duplicate detection

**manifest.test.js**:
- Test manifest creation
- Test manifest read/write
- Test undo operation
- Test manifest summary

### Integration Tests

- Test full duplication workflow
- Test undo workflow
- Test error recovery
- Test edge cases (empty files, large counts, long names)

---

## Migration Checklist

- [x] Core modules already platform-agnostic (no Electron dependencies)
- [ ] Create CLI entry point (bin/file-dupe.js)
- [ ] Implement command-line argument parsing (commander/yargs)
- [ ] Implement interactive prompts (inquirer/prompts)
- [ ] Implement non-interactive mode (flags)
- [ ] Create display helpers (chalk, cli-table3, ora)
- [ ] Update package.json for CLI
- [ ] Add shebang to entry point
- [ ] Test on Windows, macOS, Linux
- [ ] Write comprehensive README
- [ ] Add examples and documentation
- [ ] Publish to npm (optional)

---

## Key Design Decisions

1. **Core modules are platform-agnostic**: All core logic (duplicator, renamer, validator, manifest) has zero dependencies on Electron. This makes CLI conversion straightforward.

2. **Atomic operations with rollback**: If any step fails, all changes are reverted. This prevents partial/corrupted operations.

3. **Temporary file staging**: Files are first copied with `.tmp_` prefix, then renamed atomically. This prevents naming conflicts during the operation.

4. **Manifest-based undo**: Simple, reliable undo by tracking all created files in a JSON manifest.

5. **Comprehensive validation**: Multiple validation layers prevent invalid file names, collisions, and OS incompatibilities.

6. **Token-based naming**: Flexible, extensible pattern system allows future additions (e.g., `{guid}`, `{hash}`, etc.)

---

## Future Enhancements

1. **Batch mode**: Process multiple source files at once
2. **Templates**: Save and load naming pattern templates
3. **File type filters**: Only duplicate certain file types in a directory
4. **Dry-run mode**: Preview without creating files
5. **Regex-based renaming**: More advanced pattern matching
6. **Custom token plugins**: User-defined token handlers
7. **GUI version**: Cross-platform Electron app (already exists!)
8. **Web version**: Browser-based tool (limited by file system access)

---

## Branding

**Company**: A3D Manufacturing
**Tagline**: "Where Ideas Take Shape"
**Product**: A3D File Duplicator
**Description**: Precision file duplication and bulk-renaming tool

**Colors** (from existing UI):
- Primary: Blue (#3b82f6)
- Success: Green (#10b981)
- Warning: Yellow (#f59e0b)
- Error: Red (#ef4444)
- Background: Light gray (#f3f4f6)
- Text: Dark gray (#1f2937)

**Logo**: A3D Manufacturing logo (stored in `src/renderer/a3d-logo.png`)

---

## Contact & Support

For questions or issues, refer to the README.md or project repository.

---

**Generated**: 2025-11-03
**Version**: 1.0
**Format**: Technical documentation for AI-assisted development
