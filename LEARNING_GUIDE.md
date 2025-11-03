# File Dupe - Learning Guide & Reference

This document contains all the key concepts, patterns, and explanations from building this project. Use it as a reference when troubleshooting or revisiting the code.

---

## Table of Contents

1. [Project Architecture](#project-architecture)
2. [Node.js Fundamentals](#nodejs-fundamentals)
3. [JavaScript Concepts](#javascript-concepts)
4. [Core Modules Explained](#core-modules-explained)
5. [Common Patterns & Why We Use Them](#common-patterns--why-we-use-them)
6. [Debugging Tips](#debugging-tips)
7. [Electron Concepts (M3+)](#electron-concepts-m3)

---

## Project Architecture

### Why This Structure?

```
src/
├── main/              # Backend (Node.js, file operations)
│   ├── core/          # Pure logic (no GUI, testable)
│   └── ipc-handlers.js # Bridge between GUI and core
├── renderer/          # Frontend (HTML/CSS/JS)
└── preload.js         # Security bridge
```

**Design Principle: Separation of Concerns**
- **Core modules** = "brain" (logic only, no GUI)
- **Main process** = "backbone" (Electron, file system access)
- **Renderer process** = "face" (UI that users see)

**Why separate core from GUI?**
- ✅ Easier to test (run logic without opening windows)
- ✅ Reusable (could add CLI, web version, etc.)
- ✅ Faster debugging (no GUI startup time)
- ✅ Clear responsibilities (each file has one job)

---

## Node.js Fundamentals

### 1. Modules: Sharing Code Between Files

**Exporting (bottom of a file):**
```javascript
function duplicateFile(source, count) {
  // ... logic
}

module.exports = { duplicateFile };
```

**Importing (top of another file):**
```javascript
const { duplicateFile } = require('./duplicator.js');
```

**Why:** JavaScript files are isolated by default. `module.exports` makes functions available to other files.

---

### 2. Async/Await: Non-Blocking Code

**The Problem:**
```javascript
// BAD: Blocks the entire app for 5 seconds
fs.copyFileSync('big-file.mp4', 'copy.mp4'); // Freezes UI
console.log('Done'); // Won't run until copy finishes
```

**The Solution:**
```javascript
// GOOD: Doesn't block, UI stays responsive
async function copyFile() {
  await fs.promises.copyFile('big-file.mp4', 'copy.mp4');
  console.log('Done');
}
```

**Key Rules:**
- Functions that use `await` must be marked `async`
- `await` pauses *only that function*, not the whole app
- Use for: file operations, network requests, anything slow

**Example from duplicator.js:29**
```javascript
await fs.copyFile(sourceFilePath, tempPath);
```
This waits for the copy to finish before continuing, but other code can run in parallel.

---

### 3. Promises: "I'll Get Back to You"

**What is a Promise?**
A Promise is an object that represents a future value:
```javascript
const promise = fs.promises.readFile('file.txt');
// Promise is "pending" (file is being read)

const content = await promise;
// Now Promise is "fulfilled" (file read successfully)
```

**Why Use Them?**
- Old way (callbacks): Hard to read, "callback hell"
- New way (async/await): Reads like synchronous code

---

### 4. Error Handling: Try/Catch

**Pattern:**
```javascript
try {
  await riskyOperation();
  // If this throws an error, jump to catch
} catch (error) {
  // Handle the error
  console.error('Something went wrong:', error.message);
}
```

**Example from duplicator.js:34-41:**
```javascript
try {
  await fs.access(sourceFilePath, fs.constants.R_OK);
} catch (error) {
  throw new Error(`Source file not found: ${sourceFilePath}`);
}
```

**Why:** Instead of crashing, we catch errors and show user-friendly messages.

---

### 5. File System Module (fs)

**Two Styles:**

**Synchronous (blocking):**
```javascript
const fs = require('fs');
const data = fs.readFileSync('file.txt', 'utf8'); // Waits here
```

**Asynchronous (non-blocking, preferred):**
```javascript
const fs = require('fs').promises;
const data = await fs.readFile('file.txt', 'utf8'); // Doesn't block
```

**Common Methods:**
- `fs.copyFile(source, dest)` - Copy a file
- `fs.rename(oldPath, newPath)` - Move/rename a file
- `fs.unlink(path)` - Delete a file
- `fs.access(path, mode)` - Check if file exists
- `fs.readFile(path)` - Read file contents
- `fs.writeFile(path, data)` - Write file contents

---

## JavaScript Concepts

### 1. Regular Expressions (Regex)

**What:** Patterns for matching text.

**Example from renamer.js:75:**
```javascript
const tokenRegex = /\{([^}]+)\}/g;
```

**Breaking it down:**
- `/` ... `/` - Start and end of pattern
- `\{` - Literal `{` (escaped because `{` has special meaning)
- `([^}]+)` - **Capture group**: One or more characters that are NOT `}`
- `\}` - Literal `}`
- `g` - **Global flag**: Find all matches, not just first

**In English:** "Find all text inside curly braces"

**Testing:**
```javascript
const pattern = 'file_{base}_{seq:001}';
const matches = pattern.match(tokenRegex);
// Returns: ['{base}', '{seq:001}']
```

**Common Regex Symbols:**
- `.` - Any character
- `*` - Zero or more
- `+` - One or more
- `?` - Optional
- `[abc]` - Any of a, b, or c
- `[^abc]` - Anything EXCEPT a, b, or c
- `\d` - Any digit (0-9)
- `\w` - Any word character (a-z, A-Z, 0-9, _)
- `^` - Start of string
- `$` - End of string

---

### 2. String Methods

**From renamer.js and validator.js:**

```javascript
// Split string into array
'seq:003|start=7'.split('|') // ['seq:003', 'start=7']

// Replace patterns
'hello world'.replace('world', 'friend') // 'hello friend'

// Padding
'7'.padStart(3, '0') // '007'

// Remove whitespace
'  hello  '.trim() // 'hello'

// Check if contains
'photo.jpg'.includes('.jpg') // true

// Check if starts/ends with
'photo.jpg'.endsWith('.jpg') // true

// Extract part of string
'photo.jpg'.slice(0, 5) // 'photo'
```

---

### 3. Array Methods

**Common patterns used:**

```javascript
const numbers = [1, 2, 3, 4, 5];

// Transform each item (map)
const doubled = numbers.map(n => n * 2); // [2, 4, 6, 8, 10]

// Filter items (filter)
const evens = numbers.filter(n => n % 2 === 0); // [2, 4]

// Check if any match (some)
const hasLarge = numbers.some(n => n > 3); // true

// Check if all match (every)
const allPositive = numbers.every(n => n > 0); // true

// Loop through (forEach)
numbers.forEach(n => console.log(n));
```

**Example from test-cli.js:127:**
```javascript
const renameOps = tempPaths.map((tempPath, i) => ({
  tempPath,
  finalPath: path.join(outputDir, names[i])
}));
```
This converts `['/path/.tmp_001', '/path/.tmp_002']` into:
```javascript
[
  { tempPath: '/path/.tmp_001', finalPath: '/path/photo_001.jpg' },
  { tempPath: '/path/.tmp_002', finalPath: '/path/photo_002.jpg' }
]
```

---

### 4. Objects and Destructuring

**Creating objects:**
```javascript
const person = {
  name: 'Taylor',
  age: 25
};
```

**Accessing properties:**
```javascript
person.name // 'Taylor'
person['age'] // 25
```

**Destructuring (extracting values):**
```javascript
const { name, age } = person;
// Now: name = 'Taylor', age = 25
```

**Example from renamer.js:25:**
```javascript
const { outputDir } = options;
// Extracts options.outputDir into a variable
```

**Shorthand property names:**
```javascript
const name = 'photo.jpg';
const size = 1024;

// Old way
const file = { name: name, size: size };

// New way (same variable and property name)
const file = { name, size };
```

---

### 5. Sets: Unique Collections

**What:** Like an array, but automatically prevents duplicates.

**Example from validator.js:37:**
```javascript
const nameSet = new Set();
nameSet.add('photo.jpg');
nameSet.add('photo.jpg'); // Ignored (already exists)
nameSet.has('photo.jpg'); // true
nameSet.size; // 1 (not 2)
```

**Why we use it:**
To detect duplicate file names efficiently:
```javascript
const names = ['file1.txt', 'file2.txt', 'file1.txt']; // Duplicate!
const nameSet = new Set();

for (const name of names) {
  if (nameSet.has(name)) {
    console.log('Duplicate found:', name);
  }
  nameSet.add(name);
}
```

---

### 6. Template Strings

**Old way (concatenation):**
```javascript
const name = 'Taylor';
const message = 'Hello, ' + name + '!';
```

**New way (template strings):**
```javascript
const message = `Hello, ${name}!`;
```

**Multi-line:**
```javascript
const html = `
  <div>
    <h1>${title}</h1>
    <p>${content}</p>
  </div>
`;
```

---

## Core Modules Explained

### duplicator.js - File Copying & Atomic Operations

**Location:** `src/main/core/duplicator.js`

**What it does:**
1. Copies a file N times to temporary names (`.tmp_001_filename.ext`)
2. Renames all temps to final names in one batch
3. If any step fails, rolls back changes

**Key Function: duplicateFile() (line 24)**
```javascript
async function duplicateFile(sourceFilePath, count, outputDir)
```

**Flow:**
1. **Validate** source exists, count is positive, output dir is writable
2. **Loop** N times, copying source → `.tmp_XXX_filename`
3. **Return** array of temp paths

**Why temp names?**
- If we rename directly and crash halfway, we've corrupted the operation
- Temp names let us prepare everything, then rename all at once (atomic)

**Key Function: renameFiles() (line 85)**
```javascript
async function renameFiles(operations)
```

**Atomic Rename Pattern:**
```javascript
try {
  // Rename all files
  for (const op of operations) {
    await fs.rename(op.tempPath, op.finalPath);
  }
} catch (error) {
  // If any fail, undo all successful renames
  // (This is called a "rollback" or "transaction")
}
```

**Real-world analogy:** Like a bank transfer - either both accounts update, or neither does. No half-finished state.

---

### renamer.js - Pattern Parsing & Name Generation

**Location:** `src/main/core/renamer.js`

**What it does:**
Converts patterns like `{base}_{seq:003|start=7|step=2}` into actual file names.

**Key Function: generateNames() (line 24)**

**Flow:**
1. Parse source file: `photo.jpg` → base=`photo`, ext=`jpg`
2. Loop N times, replacing tokens in pattern
3. Auto-append extension if not in pattern

**Key Function: replaceTokens() (line 58)**

**How token parsing works:**
```javascript
const pattern = '{base}_{seq:003|start=7|step=2}';

// Step 1: Find all tokens with regex
const tokens = pattern.match(/\{([^}]+)\}/g);
// → ['{base}', '{seq:003|start=7|step=2}']

// Step 2: For each token, parse it
parseToken('seq:003|start=7|step=2')
// → { name: 'seq', format: '003', options: { start: 7, step: 2 } }

// Step 3: Generate value based on token name
switch (name) {
  case 'seq':
    return generateSequence(index, '003', { start: 7, step: 2 });
    // For index=0: start=7 + (0 * step=2) = 7, padded to '007'
}
```

**Supported Tokens:**
- `{base}` - Filename without extension
- `{ext}` - Extension only
- `{seq:003}` - Sequence with zero-padding
- `{seq:003|start=7|step=2}` - Custom sequence
- `{date:YYYY-MM-DD}` - Current date
- `{time:HHmm}` - Current time
- `{rand:5}` - Random 5-char string

**Example:**
```javascript
generateNames('photo.jpg', 3, '{base}_{seq:001}')
// → ['photo_001.jpg', 'photo_002.jpg', 'photo_003.jpg']
```

---

### validator.js - Safety Checks

**Location:** `src/main/core/validator.js`

**What it does:**
Checks if file names are safe to create on Windows (strictest OS).

**Key Function: validateNames() (line 30)**

**Checks performed:**
1. ❌ Empty name
2. ❌ Forbidden characters: `< > : " | ? *` or control chars (`\x00-\x1F`)
3. ❌ Reserved Windows names: `CON`, `PRN`, `AUX`, `NUL`, `COM1-9`, `LPT1-9`
4. ❌ Trailing dots or spaces (Windows doesn't allow)
5. ❌ Filename > 255 characters
6. ⚠️  Full path > 260 characters (Windows MAX_PATH)
7. ❌ Duplicate names in the generated set
8. ⚠️  File already exists (collision)
9. ⚠️  Non-ASCII characters (may cause issues on some systems)

**Return format:**
```javascript
{
  name: 'photo_001.jpg',
  valid: true,
  errors: [],          // Critical issues (prevent creation)
  warnings: [],        // Non-critical (allow but warn)
  status: 'ok',        // 'ok' | 'warning' | 'error'
  exists: false,       // File collision?
  fullPath: '/path/to/photo_001.jpg'
}
```

**Why Windows rules?**
- Windows is the strictest OS for file names
- Mac and Linux allow more, so Windows rules work everywhere
- Ensures cross-platform compatibility

---

### manifest.js - Undo Functionality

**Location:** `src/main/core/manifest.js`

**What it does:**
Records every operation in a JSON file so we can reverse it later.

**Key Function: writeManifest() (line 40)**

**Manifest structure:**
```json
{
  "version": "1.0",
  "timestamp": "2025-10-31T14:30:00.000Z",
  "sourceFile": "/path/photo.jpg",
  "pattern": "{base}_{seq:001}",
  "filesCreated": [
    "/path/photo_001.jpg",
    "/path/photo_002.jpg",
    "/path/photo_003.jpg"
  ],
  "count": 3
}
```

**Key Function: undoOperation() (line 77)**

**Undo flow:**
1. Read manifest from output directory
2. Loop through `filesCreated` array
3. Delete each file with `fs.unlink()`
4. Track successes and failures
5. Delete manifest itself

**Why store in output folder?**
- Simple: manifest stays with the files
- Portable: folder can be moved, undo still works
- No hidden state: user can see `.file-dupe-manifest.json`

**Limitation:**
- If files are moved/renamed manually, undo may fail (not critical)
- Only tracks the last operation per folder

---

## Common Patterns & Why We Use Them

### 1. Validation Before Action

**Pattern:**
```javascript
// ❌ BAD: Do first, handle errors later
try {
  await fs.copyFile(source, dest);
} catch (error) {
  console.error('Oops, source didn't exist');
}

// ✅ GOOD: Validate first, then act
if (!await fileExists(source)) {
  throw new Error('Source file not found');
}
await fs.copyFile(source, dest);
```

**Why:** Catching errors is slower and messier than preventing them.

**Used in:** duplicator.js:34, validator.js:30

---

### 2. Early Returns (Guard Clauses)

**Pattern:**
```javascript
function processFile(file) {
  // Check conditions first, exit early if invalid
  if (!file) return null;
  if (file.size === 0) return null;
  if (!file.hasExtension()) return null;

  // Main logic only runs if all checks pass
  return doComplexProcessing(file);
}
```

**Why:** Reduces nesting, easier to read.

**Used in:** validator.js:43-56

---

### 3. Pure Functions

**Definition:** Output depends ONLY on input, no side effects.

**Pure (good):**
```javascript
function addNumbers(a, b) {
  return a + b; // Same input = same output, always
}
```

**Impure (avoid in core logic):**
```javascript
let total = 0;
function addToTotal(n) {
  total += n; // Side effect: modifies external state
}
```

**Why:** Pure functions are easier to test, debug, and reason about.

**Used in:** All of renamer.js (no side effects, just input → output)

---

### 4. Separation of Concerns

**Principle:** Each module/function has ONE job.

**Example:**
- ❌ `duplicateAndRenameFiles()` - Does too much (violates SRP)
- ✅ `duplicateFile()` + `renameFiles()` - Each has one responsibility

**Benefits:**
- Easier to test (test each piece separately)
- Easier to change (modify one without affecting others)
- Easier to understand (clear purpose)

---

### 5. Error Messages for Humans

**Pattern:**
```javascript
// ❌ BAD: Technical jargon
throw new Error('ENOENT');

// ✅ GOOD: Explain what happened and why
throw new Error(`Source file not found or not readable: ${sourceFilePath}`);
```

**Why:** Users (including you in 6 months) need context to fix issues.

**Used in:** All core modules

---

## Debugging Tips

### 1. console.log() is Your Friend

**Quick checks:**
```javascript
console.log('sourceFilePath:', sourceFilePath);
console.log('names:', names);
console.log('validationResults:', validationResults);
```

**In Node.js:**
- Output appears in terminal
- Use `JSON.stringify(obj, null, 2)` for pretty-printed objects

**In Electron renderer:**
- Open Dev Tools (F12) → Console tab
- Same as browser console

---

### 2. Read Error Messages from Bottom to Top

**Example error:**
```
Error: Source file not found: /path/missing.jpg
    at duplicateFile (/src/core/duplicator.js:37)
    at runDuplication (/src/test-cli.js:89)
    at main (/src/test-cli.js:30)
```

**Read this way:**
1. **Top line** = what went wrong
2. **Stack trace** = where it happened (bottom = entry point, top = error location)
3. **First line of stack** = the file and line number to check

---

### 3. Use Node.js Built-in Debugger

**Add breakpoint:**
```javascript
debugger; // Code pauses here when debugging
```

**Run with debugger:**
```bash
node inspect src/main/test-cli.js photo.jpg 5 "{base}_{seq:001}"
```

**Commands:**
- `cont` or `c` - Continue to next breakpoint
- `next` or `n` - Step to next line
- `step` or `s` - Step into function
- `repl` - Open console to inspect variables

---

### 4. Check File System State

**Common issues:**
- File path wrong (Windows: `\`, Linux/Mac: `/`)
- File doesn't exist (typo in path?)
- Permissions issue (can't write to folder?)

**Quick checks:**
```bash
# Does file exist?
ls -la /path/to/file.txt

# What's my current directory?
pwd

# What files are in this directory?
ls -la

# Check if Node.js can access it
node -e "console.log(require('fs').existsSync('/path/to/file.txt'))"
```

---

### 5. Common Error Codes

**Node.js file system errors:**
- `ENOENT` - File or directory doesn't exist
- `EACCES` - Permission denied
- `EISDIR` - Expected file, got directory
- `ENOTDIR` - Expected directory, got file
- `EEXIST` - File already exists (when creating)

**Example check:**
```javascript
try {
  await fs.readFile(path);
} catch (error) {
  if (error.code === 'ENOENT') {
    console.log('File not found');
  }
}
```

---

## Electron Concepts (M3+)

### What is Electron?

Electron is a framework for building desktop apps using web technologies (HTML/CSS/JavaScript). It combines:
- **Chromium** (the browser engine from Chrome) - renders the UI
- **Node.js** - provides file system access, OS integration, etc.

**Famous apps built with Electron:** VS Code, Slack, Discord, Figma, Notion

---

### The Two-Process Model

Electron apps have two types of processes:

#### 1. Main Process (`src/main/index.js`)

**What it does:**
- Creates and manages windows
- Has full access to Node.js APIs (file system, etc.)
- Runs in the background (user doesn't see it)
- Controls app lifecycle (startup, quit)

**Think of it as:** The "backend" or "server" of your desktop app

**Code example:**
```javascript
const { app, BrowserWindow } = require('electron');

// Create a window
const win = new BrowserWindow({
  width: 800,
  height: 600
});

// Load HTML
win.loadFile('index.html');
```

**File:** `src/main/index.js`

---

#### 2. Renderer Process (`src/renderer/`)

**What it does:**
- Runs the HTML/CSS/JS UI
- Same as a web page in Chrome
- Has NO direct access to Node.js (for security)
- Can have multiple instances (one per window)

**Think of it as:** The "frontend" or "client" that the user sees

**Code example:**
```javascript
// This runs in the browser context
document.getElementById('button').addEventListener('click', () => {
  console.log('Button clicked!');
});
```

**Files:** `src/renderer/index.html`, `styles.css`, `app.js`

---

### Security: Why Two Processes?

**The Problem:**
If the renderer could access Node.js directly, a malicious website or XSS attack could:
- Read/delete files on your computer
- Execute system commands
- Steal sensitive data

**The Solution: Preload Script + contextBridge**

The preload script (`src/preload.js`) runs in a special context that can access both Node.js AND the renderer's `window` object. It exposes ONLY safe, controlled APIs using `contextBridge`.

**Example:**

```javascript
// preload.js (runs in isolated context)
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // Safe: Controlled function
  selectFile: () => ipcRenderer.invoke('dialog:selectFile'),

  // UNSAFE: Would expose entire Node.js to renderer
  // fs: require('fs') ❌ NEVER DO THIS
});
```

```javascript
// app.js (renderer) can now use it
const filePath = await window.electronAPI.selectFile();
```

**Security Settings (from main/index.js:26-31):**
```javascript
webPreferences: {
  contextIsolation: true,   // Renderer can't access Node.js directly
  nodeIntegration: false,   // Disable legacy Node.js in renderer
  preload: path.join(__dirname, '../preload.js')
}
```

**Why this matters:**
- **contextIsolation: true** → Renderer and preload have separate contexts
- **nodeIntegration: false** → Renderer can't use `require()`, `fs`, etc.
- **preload script** → The ONLY way to safely expose Node.js to renderer

---

### IPC (Inter-Process Communication)

**The Problem:** Main and renderer are separate processes. How do they talk?

**The Solution:** IPC (like sending messages between processes)

#### Pattern 1: Renderer → Main (Invoke/Handle)

**Renderer asks main to do something:**
```javascript
// Renderer (app.js)
const filePath = await window.electronAPI.selectFile();
```

**Preload exposes the API:**
```javascript
// preload.js
contextBridge.exposeInMainWorld('electronAPI', {
  selectFile: () => ipcRenderer.invoke('dialog:selectFile')
});
```

**Main handles the request:**
```javascript
// main/index.js or ipc-handlers.js
ipcMain.handle('dialog:selectFile', async () => {
  const result = await dialog.showOpenDialog({ ... });
  return result.filePaths[0];
});
```

**Flow:**
```
Renderer: "Hey main, I need a file path"
  ↓ (ipcRenderer.invoke)
Preload: (forwards securely)
  ↓
Main: (opens file dialog, gets path)
  ↓ (returns result)
Renderer: (receives file path)
```

#### Pattern 2: Main → Renderer (Send/On)

**Main sends updates to renderer (e.g., progress):**
```javascript
// Main
win.webContents.send('progress', { current: 5, total: 100 });
```

**Renderer listens:**
```javascript
// preload.js
contextBridge.exposeInMainWorld('electronAPI', {
  onProgress: (callback) => {
    ipcRenderer.on('progress', (event, data) => callback(data));
  }
});

// app.js (renderer)
window.electronAPI.onProgress((data) => {
  console.log(`Progress: ${data.current} / ${data.total}`);
});
```

**When to use:**
- **Invoke/Handle** - Renderer asks, main responds (like an API call)
- **Send/On** - Main pushes updates to renderer (like a WebSocket)

---

### File Structure Explained

```
src/
├── main/
│   ├── index.js           # Electron entry point, creates window
│   ├── ipc-handlers.js    # IPC request handlers (will create in M4)
│   └── core/              # Pure Node.js logic (no Electron)
│       ├── duplicator.js
│       ├── renamer.js
│       ├── validator.js
│       └── manifest.js
│
├── renderer/
│   ├── index.html         # UI structure
│   ├── styles.css         # UI styling
│   └── app.js             # UI logic (event listeners, DOM updates)
│
└── preload.js             # Security bridge
```

**Why this structure?**
- **Main** controls the backend (file operations, window management)
- **Renderer** controls the frontend (UI, user input)
- **Preload** is the secure bridge between them
- **Core** modules are pure Node.js (reusable, testable, no Electron dependency)

---

### Development Tools

**Opening DevTools (like Chrome's Inspect Element):**
- In `main/index.js:52`, we auto-open DevTools in development
- Or press `Ctrl+Shift+I` / `Cmd+Option+I` in the app
- Use the Console tab to see `console.log()` from renderer

**Console locations:**
- **Main process logs** → Terminal where you ran `npm start`
- **Renderer process logs** → DevTools Console (F12)

**Hot reload:**
- Electron doesn't have hot reload by default
- To see changes: Close app, edit code, run `npm start` again
- (Or install `electron-reloader` package - not needed for learning)

---

### Common Electron APIs

**From main process:**

```javascript
const { app, BrowserWindow, dialog, shell, Menu } = require('electron');

// App lifecycle
app.whenReady().then(() => { ... });
app.quit();

// Create window
const win = new BrowserWindow({ ... });
win.loadFile('index.html');

// Dialogs
dialog.showOpenDialog({ ... });
dialog.showMessageBox({ ... });

// Open folder in file explorer
shell.openPath('/path/to/folder');

// Menu bar
Menu.buildFromTemplate([ ... ]);
```

**From renderer (via preload):**
- No direct Electron API access
- Must go through `window.electronAPI` (what we exposed in preload)

---

### Running the App

**Development:**
```bash
npm start
```

**Building for distribution (will cover in M7):**
```bash
npm run build   # Creates Windows installer in dist/
```

---

### WSL Limitation

**Issue:** Electron is a GUI app, but WSL (Linux subsystem) doesn't have a display server configured.

**Solutions:**
1. **Run from Windows Terminal** (not WSL):
   ```powershell
   cd "C:\Users\taylor\OneDrive - Hawk Ridge Systems, LLC\01_Desktop\File Dupe"
   npm start
   ```

2. **Continue coding in WSL** - test GUI on Windows when needed

3. **Enable WSLg** (Windows 11 only, requires setup)

**Recommendation:** Option 2 (code in WSL, test GUI on Windows)

---

## Quick Reference: Where to Find Things

**File operations:**
- Copy files: `duplicator.js:duplicateFile()`
- Rename files: `duplicator.js:renameFiles()`
- Check if exists: `duplicator.js:fileExists()`

**Name generation:**
- Generate names: `renamer.js:generateNames()`
- Validate pattern: `renamer.js:validatePattern()`
- Parse tokens: `renamer.js:parseToken()`

**Validation:**
- Validate names: `validator.js:validateNames()`
- Find collisions: `validator.js:findCollisions()`
- Check single name: `validator.js:isValidFileName()`

**Undo:**
- Write manifest: `manifest.js:writeManifest()`
- Undo operation: `manifest.js:undoOperation()`
- Check if manifest exists: `manifest.js:manifestExists()`

**Testing:**
- CLI test: `src/main/test-cli.js`
- Sample file: `tests/test-files/sample.txt`

---

## Version History

**Milestone 2 (Current):**
- ✅ Core modules complete
- ✅ CLI working
- ✅ Pattern parsing with tokens
- ✅ Validation and collision detection
- ✅ Manifest and undo

**Milestone 3 (Next):**
- Electron shell with GUI

---

**Last Updated:** 2025-10-31 (Milestone 2 Complete)
