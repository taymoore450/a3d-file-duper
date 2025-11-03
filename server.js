/**
 * server.js
 *
 * A3D File Duplicator - Node.js Web Server
 * Express.js server that provides a web-based GUI for the file duplication tool
 * Can be embedded into existing Node.js applications
 */

const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const fsSync = require('fs');
const archiver = require('archiver');

// Import core modules
const { validateNames } = require('./lib/core/validator');

const app = express();
const PORT = process.env.PORT || 3000;

// Ensure uploads directory exists
const uploadDir = path.join(__dirname, 'uploads');
if (!fsSync.existsSync(uploadDir)) {
  fsSync.mkdirSync(uploadDir, { recursive: true });
}

// Configure multer for file uploads
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
      // Preserve original filename with timestamp to avoid conflicts
      const timestamp = Date.now();
      const safeName = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
      cb(null, `${timestamp}_${safeName}`);
    }
  }),
  limits: {
    fileSize: 500 * 1024 * 1024 // 500MB max file size
  }
});

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

// Serve frontend files
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ============================================================================
// API ENDPOINTS
// ============================================================================

/**
 * POST /api/upload
 * Upload a source file for duplication
 */
app.post('/api/upload', (req, res) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      console.error('Upload error:', err);
      if (err instanceof multer.MulterError) {
        // Multer-specific errors
        let errorMessage = err.message;
        if (err.code === 'LIMIT_FILE_SIZE') {
          errorMessage = 'File is too large. Maximum file size is 500MB.';
        }
        return res.status(400).json({
          success: false,
          error: errorMessage
        });
      } else {
        // Unknown errors
        return res.status(500).json({
          success: false,
          error: `Server error: ${err.message}`
        });
      }
    }

    try {
      if (!req.file) {
        console.error('No file in request');
        return res.status(400).json({ success: false, error: 'No file uploaded' });
      }

      console.log('File uploaded successfully:', req.file.filename);
      res.json({
        success: true,
        filePath: req.file.path,
        fileName: req.file.originalname,
        fileSize: req.file.size
      });
    } catch (error) {
      console.error('Error processing upload:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });
});

/**
 * POST /api/preview
 * Generate preview of file names with validation
 */
app.post('/api/preview', async (req, res) => {
  try {
    const { sourceFile, count, mode, config } = req.body;

    if (!sourceFile || !count || !mode || !config) {
      return res.status(400).json({ success: false, error: 'Missing required parameters' });
    }

    // Generate names based on mode
    let names;
    if (mode === 'sequential') {
      const { baseName, startNumber, startNumberStr, useSeparator } = config;
      const ext = path.extname(sourceFile);
      const baseNameValue = baseName || 'copy';

      // Calculate padding - use the length of startNumberStr to preserve leading zeros
      const endNum = startNumber + count - 1;
      const minPadding = startNumberStr ? startNumberStr.length : 1;
      const padding = Math.max(minPadding, String(endNum).length);

      // Generate sequential names
      names = [];
      for (let i = 0; i < count; i++) {
        const num = startNumber + i;
        const separator = useSeparator ? '_' : '';
        const name = `${baseNameValue}${separator}${String(num).padStart(padding, '0')}${ext}`;
        names.push(name);
      }
    } else {
      // Non-sequential mode
      const { baseName, numbers, useSeparator } = config;
      const ext = path.extname(sourceFile);
      const baseNameValue = baseName || 'copy';

      names = numbers.map(num => {
        const separator = useSeparator ? '_' : '';
        return `${baseNameValue}${separator}${num}${ext}`;
      });
    }

    // Validate names (using temp directory for validation purposes only)
    const tempDir = path.join(__dirname, 'uploads');
    const validationResults = await validateNames(names, tempDir);

    res.json({
      success: true,
      names,
      validationResults
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/duplicate
 * Execute file duplication and return as zip download
 */
app.post('/api/duplicate', async (req, res) => {
  try {
    const { sourceFile, names } = req.body;

    if (!sourceFile || !names || !Array.isArray(names) || names.length === 0) {
      return res.status(400).json({ success: false, error: 'Missing required parameters' });
    }

    // Set response headers for zip download
    const originalFileName = path.basename(sourceFile, path.extname(sourceFile));
    const zipFileName = `${originalFileName}_duplicated.zip`;

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${zipFileName}"`);

    // Create archiver instance
    const archive = archiver('zip', {
      zlib: { level: 9 } // Maximum compression
    });

    // Handle archiver errors
    archive.on('error', (err) => {
      console.error('Archive error:', err);
      res.status(500).json({ success: false, error: err.message });
    });

    // Pipe archive to response
    archive.pipe(res);

    // Read source file
    const sourceFileBuffer = await fs.readFile(sourceFile);

    // Add each duplicated file to the archive
    for (const name of names) {
      archive.append(sourceFileBuffer, { name });
    }

    // Finalize the archive
    await archive.finalize();

  } catch (error) {
    console.error('Duplication error:', error);
    if (!res.headersSent) {
      res.status(500).json({ success: false, error: error.message });
    }
  }
});

// ============================================================================
// ERROR HANDLING
// ============================================================================

app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  console.error('Stack trace:', err.stack);
  res.status(500).json({
    success: false,
    error: process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message
  });
});

// ============================================================================
// SERVER START
// ============================================================================

const server = app.listen(PORT, () => {
  console.log(`\n╔════════════════════════════════════════════════════════════╗`);
  console.log(`║  A3D File Duplicator - Web Server                         ║`);
  console.log(`║  Where Ideas Take Shape                                   ║`);
  console.log(`╠════════════════════════════════════════════════════════════╣`);
  console.log(`║  Server running at: http://localhost:${PORT}               ║`);
  console.log(`║  Environment: ${process.env.NODE_ENV || 'development'}                                  ║`);
  console.log(`╚════════════════════════════════════════════════════════════╝\n`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server');
  server.close(() => {
    console.log('HTTP server closed');
  });
});

// Export app for embedding into other applications
module.exports = app;
