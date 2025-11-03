# A3D File Duplicator

**By A3D Manufacturing - "Where Ideas Take Shape"**

A precision command-line tool to duplicate files and bulk-rename them using flexible naming patterns.

## Features

- 🎯 Duplicate a single file N times (1-1000 copies)
- 🔧 Flexible naming patterns with tokens (`{base}`, `{seq}`, `{date}`, `{rand}`, etc.)
- 🎨 Interactive mode with step-by-step wizard
- ⚡ Non-interactive mode for automation and scripting
- ✅ Preview with validation and collision detection
- ↩️ Undo functionality with manifest tracking
- 🔒 Offline-only, no network dependencies
- 🎭 Beautiful CLI interface with colors and tables

## Installation

### Local Development

```bash
# Install dependencies
npm install

# Link for global usage
npm link

# Now you can use the CLI
file-dupe --help
```

### Global Install (from npm - coming soon)

```bash
npm install -g @a3d/file-duplicator
```

## Quick Start

### Interactive Mode (Recommended)

Simply run without arguments for a guided wizard:

```bash
file-dupe
```

### Non-Interactive Mode

Specify all options via command-line flags:

```bash
# Duplicate photo.jpg 5 times
file-dupe photo.jpg -n 5 -p "{base}_{seq:001}"

# Create 10 copies starting at number 7
file-dupe doc.pdf -n 10 -p "{base}_{seq:003|start=7}"

# Use custom output directory
file-dupe file.txt -n 3 -p "copy_{seq:001}" -o ./output
```

### Undo Last Operation

```bash
file-dupe undo ./output
```

## Naming Tokens

Use tokens in your pattern to create dynamic file names:

| Token | Description | Example Output |
|-------|-------------|----------------|
| `{base}` | Original filename without extension | `photo` |
| `{ext}` | File extension | `jpg` |
| `{seq:003}` | Sequential number with zero-padding | `001`, `002`, `003` |
| `{seq:003\|start=7}` | Start sequence at 7 | `007`, `008`, `009` |
| `{seq:003\|start=1\|step=5}` | Increment by 5 | `001`, `006`, `011` |
| `{date:YYYY-MM-DD}` | Current date | `2025-11-03` |
| `{time:HHmm}` | Current time | `1430` |
| `{rand:5}` | Random 5-character string | `k3Jm9` |

## Pattern Examples

```bash
# Basic sequential numbering
{base}_{seq:001}
→ photo_001.jpg, photo_002.jpg, photo_003.jpg

# Starting at a specific number
{base}_copy_{seq:003|start=7}
→ photo_copy_007.jpg, photo_copy_008.jpg, photo_copy_009.jpg

# With date and time
{date:YYYY-MM-DD}_{base}_{time:HHmm}
→ 2025-11-03_photo_1430.jpg (all files same - no {seq}!)

# Random filenames
{base}_{rand:8}
→ photo_k3Jm9xyz.jpg, photo_Ab7pQrst.jpg

# Custom step increment
{base}_{seq:003|start=5|step=10}
→ photo_005.jpg, photo_015.jpg, photo_025.jpg
```

## Command Reference

### Duplication

```bash
file-dupe [source] [options]
```

**Options:**
- `-n, --count <number>` - Number of copies to create (1-1000)
- `-p, --pattern <pattern>` - Naming pattern with tokens
- `-o, --output <directory>` - Output directory (defaults to source directory)
- `-i, --interactive` - Run in interactive mode
- `-h, --help` - Show help message
- `-v, --version` - Show version number

### Undo

```bash
file-dupe undo [directory]
```

Deletes all files from the last operation in the specified directory.

### Help

```bash
file-dupe help
```

Shows detailed help information with examples.

## Features in Detail

### Preview & Validation

Before creating any files, the tool shows a preview table with:
- ✓ OK - File will be created successfully
- ⚠ Warning - Non-critical issues (e.g., file already exists)
- ✗ Error - Critical issues (e.g., invalid filename)

Validation checks include:
- Forbidden characters (`< > : " | ? *`)
- Reserved Windows names (`CON`, `PRN`, `AUX`, etc.)
- Filename length limits (255 chars)
- Path length limits (260 chars on Windows)
- Duplicate detection within generated set
- File collision detection (existing files)

### Undo Functionality

Every operation creates a hidden manifest file (`.file-dupe-manifest.json`) that tracks:
- Timestamp of operation
- Source file path
- Pattern used
- All files created

The `undo` command uses this manifest to safely delete all created files.

### Safety Features

- **Atomic operations**: If any step fails, all changes are rolled back
- **Temporary file staging**: Files are first copied with `.tmp_` prefix, then renamed atomically
- **Comprehensive error handling**: Clear error messages with context
- **Validation before execution**: Preview prevents invalid operations

## Project Structure

```
file-duplicator/
├── bin/
│   └── file-dupe.js         # CLI entry point
├── lib/
│   ├── core/                # Core business logic
│   │   ├── duplicator.js    # File copying and renaming
│   │   ├── renamer.js       # Pattern parsing and name generation
│   │   ├── validator.js     # File name validation
│   │   └── manifest.js      # Undo functionality
│   └── cli/                 # CLI-specific code
│       ├── commands.js      # Command handlers
│       ├── display.js       # Terminal output formatting
│       └── interactive.js   # Interactive mode wizard
├── package.json
├── README.md
└── CLAUDE.md                # Technical documentation
```

## Requirements

- Node.js 18 or higher
- Works on Windows, macOS, and Linux

## Examples

### Example 1: Basic Duplication

```bash
$ file-dupe photo.jpg -n 5 -p "{base}_{seq:001}"

Preview of files to be created:
┌─────┬──────────────┬────────┬────────┐
│  #  │  File Name   │ Status │ Issues │
├─────┼──────────────┼────────┼────────┤
│  1  │ photo_001.jpg│   ✓    │  OK    │
│  2  │ photo_002.jpg│   ✓    │  OK    │
│  3  │ photo_003.jpg│   ✓    │  OK    │
│  4  │ photo_004.jpg│   ✓    │  OK    │
│  5  │ photo_005.jpg│   ✓    │  OK    │
└─────┴──────────────┴────────┴────────┘

✓ Success! Created 5 files in /current/directory
```

### Example 2: Custom Output Directory

```bash
$ file-dupe document.pdf -n 10 -p "doc_{seq:003|start=100}" -o ./backups

✓ Success! Created 10 files in ./backups
To undo: file-dupe undo "./backups"
```

### Example 3: Interactive Mode

```bash
$ file-dupe

╭────────────────────────────────────────╮
│                                        │
│   A3D File Duplicator                  │
│   Where Ideas Take Shape               │
│                                        │
│   Precision file duplication and       │
│   bulk-renaming tool                   │
│                                        │
╰────────────────────────────────────────╯

? Enter the path to the source file: photo.jpg
✓ Selected: photo.jpg

? How many copies do you want to create? 5
? Choose numbering mode: ❯ Sequential
? Enter base name for files: photo
? Starting number: 1
? Use separator between name and number? Yes
? Enter output directory: (same as source)
? Proceed with creating 5 files? Yes

✓ Success! Created 5 files
```

## Development

### Running Tests

```bash
npm test
```

### Scripts

```bash
npm start          # Run CLI
npm run link       # Link for global usage
npm run unlink     # Unlink from global
```

## Contributing

This is an internal A3D Manufacturing tool. For issues or feature requests, please contact the development team.

## License

MIT License - © A3D Manufacturing

## More Information

For technical details and architecture documentation, see [CLAUDE.md](CLAUDE.md)

---

**A3D Manufacturing** - Where Ideas Take Shape
