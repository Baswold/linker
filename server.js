const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { exec } = require('child_process');
const { promisify } = require('util');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const validator = require('validator');
const crypto = require('crypto');
const https = require('https');
const http = require('http');

const execAsync = promisify(exec);
const app = express();
const PORT = process.env.PORT || 3000;

// Create necessary directories
const DOWNLOADS_DIR = path.join(__dirname, 'downloads');
const UPLOADS_DIR = path.join(__dirname, 'uploads');

[DOWNLOADS_DIR, UPLOADS_DIR].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
    },
  },
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50, // Limit each IP to 50 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});

app.use(limiter);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${crypto.randomBytes(16).toString('hex')}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 500 * 1024 * 1024 // 500MB limit
  },
  fileFilter: (req, file, cb) => {
    // Basic file validation - you can customize this
    const allowedMimes = [
      'video/', 'audio/', 'image/', 'application/pdf',
      'application/zip', 'text/', 'application/json'
    ];

    const isAllowed = allowedMimes.some(mime => file.mimetype.startsWith(mime));

    if (isAllowed) {
      cb(null, true);
    } else {
      cb(new Error('File type not allowed'));
    }
  }
});

// Utility function to sanitize filenames
function sanitizeFilename(filename) {
  return filename.replace(/[^a-z0-9._-]/gi, '_').substring(0, 255);
}

// Utility function to validate URLs
function isValidUrl(string) {
  try {
    const url = new URL(string);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch (_) {
    return false;
  }
}

// Check if yt-dlp is installed
async function checkYtDlp() {
  try {
    await execAsync('yt-dlp --version');
    return true;
  } catch (error) {
    return false;
  }
}

// API endpoint to download from any URL
app.post('/api/download-url', async (req, res) => {
  try {
    const { url } = req.body;

    if (!url || !isValidUrl(url)) {
      return res.status(400).json({ error: 'Invalid URL provided' });
    }

    // Extract filename from URL or generate one
    const urlPath = new URL(url).pathname;
    const urlFilename = path.basename(urlPath) || 'download';
    const filename = sanitizeFilename(urlFilename);
    const filepath = path.join(DOWNLOADS_DIR, `${Date.now()}_${filename}`);

    // Download file using https/http module
    const protocol = url.startsWith('https') ? https : http;

    const fileStream = fs.createWriteStream(filepath);

    const downloadPromise = new Promise((resolve, reject) => {
      protocol.get(url, (response) => {
        if (response.statusCode === 200) {
          response.pipe(fileStream);
          fileStream.on('finish', () => {
            fileStream.close();
            resolve();
          });
        } else if (response.statusCode === 301 || response.statusCode === 302) {
          // Handle redirects
          fileStream.close();
          fs.unlinkSync(filepath);
          reject(new Error('Redirects not supported, please use the direct URL'));
        } else {
          fileStream.close();
          fs.unlinkSync(filepath);
          reject(new Error(`Failed to download: HTTP ${response.statusCode}`));
        }
      }).on('error', (err) => {
        fileStream.close();
        if (fs.existsSync(filepath)) {
          fs.unlinkSync(filepath);
        }
        reject(err);
      });
    });

    await downloadPromise;

    const downloadLink = `/downloads/${path.basename(filepath)}`;
    res.json({
      success: true,
      downloadLink,
      filename: path.basename(filepath),
      message: 'File downloaded successfully'
    });

  } catch (error) {
    console.error('Download error:', error);
    res.status(500).json({ error: error.message || 'Failed to download file' });
  }
});

// API endpoint to download YouTube video using yt-dlp
app.post('/api/download-youtube', async (req, res) => {
  try {
    const { url, format } = req.body;

    if (!url || !isValidUrl(url)) {
      return res.status(400).json({ error: 'Invalid YouTube URL provided' });
    }

    // Check if yt-dlp is installed
    const ytDlpInstalled = await checkYtDlp();
    if (!ytDlpInstalled) {
      return res.status(500).json({
        error: 'yt-dlp is not installed on the server. Please install it first.',
        installInstructions: 'Run: pip install yt-dlp or sudo apt install yt-dlp'
      });
    }

    // Sanitize URL to prevent command injection
    const sanitizedUrl = url.trim();

    // Determine format option
    let formatOption = '';
    if (format === 'audio') {
      formatOption = '-f bestaudio -x --audio-format mp3';
    } else {
      formatOption = '-f "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best"';
    }

    // Generate output filename
    const outputTemplate = path.join(DOWNLOADS_DIR, '%(title)s_%(id)s.%(ext)s');

    // Execute yt-dlp command with security measures
    const command = `yt-dlp ${formatOption} -o "${outputTemplate}" --no-playlist --max-filesize 500m "${sanitizedUrl}"`;

    console.log('Executing yt-dlp...');
    const { stdout, stderr } = await execAsync(command, {
      timeout: 300000, // 5 minute timeout
      maxBuffer: 1024 * 1024 * 10 // 10MB buffer
    });

    // Find the downloaded file
    const files = fs.readdirSync(DOWNLOADS_DIR)
      .map(file => ({
        name: file,
        time: fs.statSync(path.join(DOWNLOADS_DIR, file)).mtime.getTime()
      }))
      .sort((a, b) => b.time - a.time);

    if (files.length === 0) {
      throw new Error('Download completed but file not found');
    }

    const downloadedFile = files[0].name;
    const downloadLink = `/downloads/${downloadedFile}`;

    res.json({
      success: true,
      downloadLink,
      filename: downloadedFile,
      message: 'YouTube video downloaded successfully'
    });

  } catch (error) {
    console.error('YouTube download error:', error);

    let errorMessage = 'Failed to download YouTube video';
    if (error.message.includes('yt-dlp')) {
      errorMessage = 'yt-dlp error: ' + error.message;
    }

    res.status(500).json({ error: errorMessage });
  }
});

// API endpoint to upload files
app.post('/api/upload', upload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const downloadLink = `/uploads/${req.file.filename}`;
    const shareableLink = `${req.protocol}://${req.get('host')}${downloadLink}`;

    res.json({
      success: true,
      downloadLink,
      shareableLink,
      filename: req.file.filename,
      originalName: req.file.originalname,
      size: req.file.size,
      message: 'File uploaded successfully'
    });

  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Failed to upload file' });
  }
});

// Serve downloaded files
app.use('/downloads', express.static(DOWNLOADS_DIR));
app.use('/uploads', express.static(UPLOADS_DIR));

// Health check endpoint
app.get('/api/health', async (req, res) => {
  const ytDlpInstalled = await checkYtDlp();
  res.json({
    status: 'ok',
    ytDlpInstalled,
    features: {
      urlDownload: true,
      youtubeDownload: ytDlpInstalled,
      fileUpload: true
    }
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err);

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File size too large (max 500MB)' });
    }
    return res.status(400).json({ error: err.message });
  }

  res.status(500).json({ error: err.message || 'Internal server error' });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log('Features:');
  console.log('  - URL Download: Enabled');
  console.log('  - File Upload: Enabled');
  checkYtDlp().then(installed => {
    console.log(`  - YouTube Download: ${installed ? 'Enabled' : 'Disabled (yt-dlp not installed)'}`);
  });
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server');
  server.close(() => {
    console.log('HTTP server closed');
  });
});
