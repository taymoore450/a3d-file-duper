/**
 * integration-example.js
 *
 * Example showing how to integrate the A3D File Duplicator
 * into an existing Express.js application
 */

const express = require('express');

// Import the file duplicator app
const fileDuplicatorApp = require('./server');

// Create your main application
const app = express();
const PORT = 4000;

// Your application's middleware
app.use(express.json());

// Your application's routes
app.get('/', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>My Application</title>
      <style>
        body {
          font-family: Arial, sans-serif;
          max-width: 800px;
          margin: 50px auto;
          padding: 20px;
        }
        h1 { color: #333; }
        .card {
          background: #f4f4f5;
          padding: 20px;
          margin: 20px 0;
          border-radius: 8px;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }
        a {
          color: #96D1B8;
          text-decoration: none;
          font-weight: bold;
        }
        a:hover {
          text-decoration: underline;
        }
        .tools-list {
          list-style: none;
          padding: 0;
        }
        .tools-list li {
          padding: 10px;
          margin: 5px 0;
          background: white;
          border-radius: 4px;
        }
      </style>
    </head>
    <body>
      <h1>My Application Dashboard</h1>

      <div class="card">
        <h2>Available Tools</h2>
        <ul class="tools-list">
          <li>📁 <a href="/tools/file-duplicator">A3D File Duplicator</a> - Precision file duplication and bulk-renaming</li>
          <li>📊 <a href="/reports">Report Generator</a> (placeholder)</li>
          <li>⚙️ <a href="/settings">Settings</a> (placeholder)</li>
        </ul>
      </div>

      <div class="card">
        <h2>Embedded File Duplicator (iframe)</h2>
        <p>Below is the file duplicator embedded in an iframe:</p>
        <iframe
          src="/tools/file-duplicator"
          width="100%"
          height="800px"
          frameborder="0"
          style="border: 1px solid #ccc; border-radius: 8px;">
        </iframe>
      </div>
    </body>
    </html>
  `);
});

app.get('/reports', (req, res) => {
  res.send('<h1>Reports</h1><p>Coming soon...</p><a href="/">Back to Dashboard</a>');
});

app.get('/settings', (req, res) => {
  res.send('<h1>Settings</h1><p>Coming soon...</p><a href="/">Back to Dashboard</a>');
});

// Mount the File Duplicator at /tools/file-duplicator
// All File Duplicator routes will be prefixed with this path
app.use('/tools/file-duplicator', fileDuplicatorApp);

// API endpoint example - your application's API
app.get('/api/status', (req, res) => {
  res.json({
    app: 'My Application',
    status: 'running',
    tools: {
      fileDuplicator: {
        available: true,
        path: '/tools/file-duplicator',
        apiPath: '/tools/file-duplicator/api'
      }
    }
  });
});

// Start the server
app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════════════════════╗
║  My Application - Integration Example                     ║
╠════════════════════════════════════════════════════════════╣
║  Main Application:    http://localhost:${PORT}               ║
║  File Duplicator:     http://localhost:${PORT}/tools/file-duplicator  ║
║  API Status:          http://localhost:${PORT}/api/status   ║
╚════════════════════════════════════════════════════════════╝
  `);
});

/**
 * Usage Examples:
 *
 * 1. Run this file:
 *    node integration-example.js
 *
 * 2. Access the main application:
 *    http://localhost:4000
 *
 * 3. Access the file duplicator directly:
 *    http://localhost:4000/tools/file-duplicator
 *
 * 4. Use the File Duplicator API from your application:
 *
 *    const fetch = require('node-fetch');
 *
 *    async function uploadFile(filePath) {
 *      const formData = new FormData();
 *      formData.append('file', fs.createReadStream(filePath));
 *
 *      const response = await fetch('http://localhost:4000/tools/file-duplicator/api/upload', {
 *        method: 'POST',
 *        body: formData
 *      });
 *
 *      return await response.json();
 *    }
 */
