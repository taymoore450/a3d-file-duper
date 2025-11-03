# A3D File Duplicator - Web Application

**Where Ideas Take Shape**

A Node.js web application for precision file duplication and bulk-renaming. This application provides a clean, browser-based GUI that can be run standalone or integrated into existing Node.js applications.

---

## Features

- **Browser-Based GUI**: Modern, responsive interface with A3D branding
- **File Upload**: Drag & drop or click to upload source files
- **Sequential Numbering**: Automatic sequential file numbering (001, 002, 003...)
- **Non-Sequential Numbering**: Custom number lists for each file
- **Preview & Validation**: See all generated filenames before creating them
- **Undo Functionality**: One-click undo to remove all files from last operation
- **REST API**: Full API for programmatic access
- **Embeddable**: Can be integrated into existing Node.js applications

---

## Quick Start

### Installation

```bash
# Install dependencies
npm install

# Start the server
npm start
```

The application will be available at `http://localhost:3000`

### Development Mode

```bash
# Start with auto-reload on file changes
npm run dev
```

---

## Usage

### Standalone Mode

1. Start the server: `npm start`
2. Open your browser to `http://localhost:3000`
3. Use the web interface to:
   - Upload a source file
   - Configure duplication settings (number of copies, naming pattern)
   - Preview the generated filenames
   - Execute the duplication
   - Undo if needed

### Embedded Mode

You can integrate this application into your existing Node.js application:

```javascript
const fileDuplicatorApp = require('@a3d/file-duplicator');
const express = require('express');

const app = express();

// Mount the file duplicator at a specific path
app.use('/file-duplicator', fileDuplicatorApp);

// Your other routes...
app.get('/', (req, res) => {
  res.send('My Application');
});

app.listen(4000, () => {
  console.log('Server running on http://localhost:4000');
  console.log('File Duplicator available at http://localhost:4000/file-duplicator');
});
```

---

## API Reference

### File Upload

**Endpoint**: `POST /api/upload`

**Description**: Upload a source file for duplication

**Request**: Multipart form data with `file` field

**Response**:
```json
{
  "success": true,
  "filePath": "/uploads/photo.jpg",
  "fileName": "photo.jpg",
  "fileSize": 1024000
}
```

---

### Generate Preview

**Endpoint**: `POST /api/preview`

**Description**: Generate preview of file names with validation

**Request Body**:
```json
{
  "sourceFile": "/uploads/photo.jpg",
  "count": 5,
  "mode": "sequential",
  "config": {
    "baseName": "photo",
    "startNumber": 1,
    "useSeparator": true
  },
  "outputDir": null
}
```

**Response**:
```json
{
  "success": true,
  "names": ["photo_1.jpg", "photo_2.jpg", "photo_3.jpg", "photo_4.jpg", "photo_5.jpg"],
  "outputDir": "/uploads",
  "validationResults": [
    {
      "name": "photo_1.jpg",
      "valid": true,
      "errors": [],
      "warnings": [],
      "status": "ok",
      "exists": false,
      "fullPath": "/uploads/photo_1.jpg"
    },
    // ... more results
  ]
}
```

---

### Execute Duplication

**Endpoint**: `POST /api/duplicate`

**Description**: Execute file duplication with specified names

**Request Body**:
```json
{
  "sourceFile": "/uploads/photo.jpg",
  "names": ["photo_1.jpg", "photo_2.jpg", "photo_3.jpg"],
  "outputDir": "/uploads"
}
```

**Response**:
```json
{
  "success": true,
  "filesCreated": 3,
  "outputDir": "/uploads",
  "files": ["/uploads/photo_1.jpg", "/uploads/photo_2.jpg", "/uploads/photo_3.jpg"]
}
```

---

### Undo Operation

**Endpoint**: `POST /api/undo`

**Description**: Undo last duplication operation in a directory

**Request Body**:
```json
{
  "outputDir": "/uploads"
}
```

**Response**:
```json
{
  "success": true,
  "deletedCount": 3,
  "failedCount": 0,
  "errors": []
}
```

---

### Get Manifest

**Endpoint**: `GET /api/manifest?dir=/uploads`

**Description**: Retrieve manifest information for a directory

**Response**:
```json
{
  "success": true,
  "manifest": {
    "version": "1.0",
    "timestamp": "2025-11-03T14:30:00.000Z",
    "sourceFile": "/uploads/photo.jpg",
    "pattern": "custom pattern",
    "filesCreated": ["/uploads/photo_1.jpg", "/uploads/photo_2.jpg"],
    "count": 2
  }
}
```

---

## Architecture

### Project Structure

```
file-dupe/
├── server.js                # Express.js server and API endpoints
├── lib/
│   └── core/                # Core business logic (platform-agnostic)
│       ├── duplicator.js    # File copying and renaming
│       ├── renamer.js       # Pattern parsing and name generation
│       ├── validator.js     # File name validation
│       └── manifest.js      # Undo functionality
├── public/                  # Frontend files
│   ├── index.html          # GUI layout
│   ├── styles.css          # A3D branded styling
│   ├── app.js              # Browser JavaScript (uses fetch API)
│   ├── fonts/              # Graphie font family
│   └── a3d-logo.png        # A3D Manufacturing logo
├── uploads/                 # Temporary upload directory
├── package.json
└── README.md
```

### Core Modules

All core business logic is located in `lib/core/` and is platform-agnostic (no web dependencies):

1. **duplicator.js**: Handles physical file copying and atomic renaming
2. **renamer.js**: Generates file names based on patterns and modes
3. **validator.js**: Validates file names for OS compatibility and collision detection
4. **manifest.js**: Tracks created files for undo functionality

### Frontend

The frontend is a single-page application built with vanilla JavaScript:

- **No frameworks**: Pure HTML/CSS/JavaScript for maximum compatibility
- **Modern UI**: A3D branded dark theme with Graphie font
- **Fetch API**: Communicates with backend via REST API
- **File Upload**: Uses modern File API for drag & drop

---

## Configuration

### Environment Variables

- `PORT`: Server port (default: 3000)
- `NODE_ENV`: Environment mode ('development' or 'production')

### Example

```bash
PORT=8080 NODE_ENV=production npm start
```

---

## Integration Examples

### Express.js Integration

```javascript
// app.js
const express = require('express');
const fileDuplicator = require('@a3d/file-duplicator');

const app = express();

// Mount as a sub-application
app.use('/tools/duplicator', fileDuplicator);

// Your application routes
app.get('/', (req, res) => {
  res.send('<h1>My App</h1><a href="/tools/duplicator">File Duplicator</a>');
});

app.listen(3000);
```

### Iframe Integration

You can embed the file duplicator in an iframe:

```html
<iframe
  src="http://localhost:3000"
  width="100%"
  height="800px"
  frameborder="0">
</iframe>
```

### API Integration

Use the REST API programmatically:

```javascript
const FormData = require('form-data');
const fs = require('fs');
const fetch = require('node-fetch');

async function duplicateFile() {
  // 1. Upload file
  const formData = new FormData();
  formData.append('file', fs.createReadStream('./photo.jpg'));

  const uploadRes = await fetch('http://localhost:3000/api/upload', {
    method: 'POST',
    body: formData
  });
  const uploadData = await uploadRes.json();

  // 2. Generate preview
  const previewRes = await fetch('http://localhost:3000/api/preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sourceFile: uploadData.filePath,
      count: 5,
      mode: 'sequential',
      config: {
        baseName: 'photo',
        startNumber: 1,
        useSeparator: true
      }
    })
  });
  const previewData = await previewRes.json();

  // 3. Execute duplication
  const duplicateRes = await fetch('http://localhost:3000/api/duplicate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sourceFile: uploadData.filePath,
      names: previewData.names,
      outputDir: previewData.outputDir
    })
  });
  const duplicateData = await duplicateRes.json();

  console.log(`Created ${duplicateData.filesCreated} files`);
}
```

---

## Numbering Modes

### Sequential Mode

Automatically numbers files sequentially:

- **Base Name**: `photo`
- **Starting Number**: `1`
- **Count**: `5`
- **Use Separator**: `true`

**Result**: `photo_1.jpg`, `photo_2.jpg`, `photo_3.jpg`, `photo_4.jpg`, `photo_5.jpg`

**Auto-padding**: The system automatically calculates zero-padding based on the ending number.

### Non-Sequential Mode

Custom numbers for each file:

- **Base Name**: `photo`
- **Numbers**: `001`, `005`, `010`, `025`
- **Use Separator**: `true`

**Result**: `photo_001.jpg`, `photo_005.jpg`, `photo_010.jpg`, `photo_025.jpg`

**Validation**: The system warns if numbers have inconsistent lengths.

---

## Browser Limitations

Since this is a browser-based application, some limitations apply:

1. **Output Directory**: In browser mode, files are created in the same directory as the uploaded file (on the server). Directory selection is not available.

2. **Open Folder**: The "Open Output Folder" button is disabled in browser mode (no filesystem access).

3. **File Access**: All files are uploaded to the server first, then duplicated on the server filesystem.

For full filesystem access, use the Electron desktop version or integrate the core modules directly into your Node.js application.

---

## Security Considerations

1. **File Size Limit**: Default 100MB per file (configurable in `server.js`)
2. **File Name Validation**: Prevents directory traversal and invalid characters
3. **Temp Directory**: Uploaded files are stored in `uploads/` directory
4. **Content Security Policy**: CSP headers are set in the HTML

### Production Recommendations

- Use a reverse proxy (nginx/Apache) for SSL/TLS
- Implement authentication/authorization
- Set up file upload limits based on your needs
- Configure CORS if needed
- Use a process manager like PM2 for production deployment

---

## Deployment

### PM2 (Recommended for Production)

```bash
# Install PM2
npm install -g pm2

# Start application
pm2 start server.js --name "file-duplicator"

# Enable auto-restart on system boot
pm2 startup
pm2 save
```

### Docker

```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .

EXPOSE 3000

CMD ["node", "server.js"]
```

Build and run:

```bash
docker build -t a3d-file-duplicator .
docker run -p 3000:3000 a3d-file-duplicator
```

---

## Troubleshooting

### Port Already in Use

```bash
# Find process using port 3000
lsof -i :3000

# Kill the process
kill -9 <PID>

# Or use a different port
PORT=8080 npm start
```

### File Upload Fails

- Check file size limit in `server.js`
- Ensure `uploads/` directory exists and is writable
- Check browser console for errors

### Validation Errors

- File names must not contain forbidden characters: `< > : " | ? *`
- File names must not be Windows reserved names (CON, PRN, AUX, etc.)
- File paths must not exceed 260 characters (Windows limitation)

---

## Support

For issues, questions, or contributions:

- GitHub: [Your Repository URL]
- Email: support@a3dmanufacturing.com
- Documentation: See `CLAUDE.md` for technical details

---

## License

MIT License - Copyright (c) 2025 A3D Manufacturing

---

**A3D Manufacturing - Where Ideas Take Shape**
