# YouTube Downloader & File Sharing Frontend

A clean, minimal web-based frontend for downloading media from URLs, YouTube videos/audio (using yt-dlp), and sharing files with generated download links.

## Features

- **URL Download**: Download any file from a direct URL
- **YouTube Download**: Download videos or extract audio from YouTube (requires yt-dlp)
- **File Upload**: Upload files to the server and generate shareable download links
- **Real-time Status**: Clear status indicators for all operations
- **Security**: Rate limiting, input validation, file type filtering, and XSS protection
- **Responsive Design**: Clean, minimal UI that works on desktop and mobile

## Legal Notice

**IMPORTANT**: This tool is intended for personal, educational, and authorized use only.

- Only download content you have permission to download
- Respect all copyright laws and intellectual property rights
- Comply with YouTube's Terms of Service
- Respect content creators' rights
- Use only for content you own, have permission to download, or is in the public domain
- Do not use this tool for piracy or copyright infringement

By using this application, you agree to comply with all applicable laws and regulations.

## Prerequisites

- **Node.js** (v14 or higher)
- **npm** (comes with Node.js)
- **yt-dlp** (optional, only needed for YouTube downloads)

## Installation

### 1. Clone the Repository

```bash
git clone <repository-url>
cd linker
```

### 2. Install Node.js Dependencies

```bash
npm install
```

### 3. Install yt-dlp (Optional - for YouTube downloads)

Choose one of the following methods:

**Using pip (Python):**
```bash
pip install yt-dlp
```

**Using apt (Ubuntu/Debian):**
```bash
sudo apt update
sudo apt install yt-dlp
```

**Using homebrew (macOS):**
```bash
brew install yt-dlp
```

**Manual installation:**
```bash
sudo curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp
sudo chmod a+rx /usr/local/bin/yt-dlp
```

Verify installation:
```bash
yt-dlp --version
```

## Usage

### Start the Server

**Development mode (with auto-restart):**
```bash
npm run dev
```

**Production mode:**
```bash
npm start
```

The server will start on `http://localhost:3000` (or the port specified in the PORT environment variable).

### Access the Application

Open your web browser and navigate to:
```
http://localhost:3000
```

## Features Guide

### 1. Download from URL

- Paste any direct file URL (e.g., PDF, image, video)
- Click "Download" to fetch the file to the server
- Get a download link once complete

### 2. Download from YouTube

- Paste a YouTube video URL
- Choose format: Video or Audio Only (MP3)
- Click "Download from YouTube"
- Wait for processing (may take a few minutes for long videos)
- Download the file once ready

**Note**: yt-dlp must be installed for this feature to work.

### 3. Upload File

- Click "Choose file" and select a file from your computer
- Click "Upload"
- Get both a download link and a shareable link
- Maximum file size: 500MB

## API Endpoints

### POST /api/download-url
Download a file from any URL.

**Request:**
```json
{
  "url": "https://example.com/file.pdf"
}
```

**Response:**
```json
{
  "success": true,
  "downloadLink": "/downloads/filename.pdf",
  "filename": "filename.pdf",
  "message": "File downloaded successfully"
}
```

### POST /api/download-youtube
Download a YouTube video or audio.

**Request:**
```json
{
  "url": "https://www.youtube.com/watch?v=...",
  "format": "video" // or "audio"
}
```

**Response:**
```json
{
  "success": true,
  "downloadLink": "/downloads/video_title.mp4",
  "filename": "video_title.mp4",
  "message": "YouTube video downloaded successfully"
}
```

### POST /api/upload
Upload a file to the server.

**Request:** multipart/form-data with file field

**Response:**
```json
{
  "success": true,
  "downloadLink": "/uploads/filename",
  "shareableLink": "http://localhost:3000/uploads/filename",
  "filename": "randomized_filename.ext",
  "originalName": "original.ext",
  "size": 12345,
  "message": "File uploaded successfully"
}
```

### GET /api/health
Check server health and feature availability.

**Response:**
```json
{
  "status": "ok",
  "ytDlpInstalled": true,
  "features": {
    "urlDownload": true,
    "youtubeDownload": true,
    "fileUpload": true
  }
}
```

## Security Features

- **Helmet.js**: Security headers and XSS protection
- **Rate Limiting**: 50 requests per 15 minutes per IP
- **Input Validation**: URL and file validation
- **File Type Filtering**: Only allowed file types can be uploaded
- **File Size Limits**: 500MB maximum file size
- **Filename Sanitization**: Prevents path traversal attacks
- **Command Injection Prevention**: Safe execution of yt-dlp

## Configuration

### Environment Variables

Create a `.env` file (optional):

```env
PORT=3000
```

### File Storage

Downloaded and uploaded files are stored in:
- `downloads/` - Files downloaded from URLs and YouTube
- `uploads/` - User-uploaded files

These directories are automatically created on server startup and are gitignored.

## Troubleshooting

### yt-dlp not found

**Error**: "yt-dlp is not installed on the server"

**Solution**: Install yt-dlp using one of the methods in the Installation section.

### Permission denied

**Error**: Cannot write to downloads/uploads directory

**Solution**: Ensure the application has write permissions:
```bash
chmod 755 downloads uploads
```

### Port already in use

**Error**: "Port 3000 is already in use"

**Solution**: Change the port:
```bash
PORT=3001 npm start
```

### Large file downloads timeout

**Solution**: The server has a 5-minute timeout for YouTube downloads. For very large files, you may need to increase the timeout in `server.js`:

```javascript
timeout: 300000, // 5 minutes - increase if needed
```

## Development

### Project Structure

```
linker/
├── server.js           # Express server and API endpoints
├── package.json        # Dependencies and scripts
├── .gitignore         # Git ignore rules
├── README.md          # This file
├── public/            # Frontend static files
│   ├── index.html     # Main HTML page
│   ├── styles.css     # Styling
│   └── script.js      # Client-side JavaScript
├── downloads/         # Downloaded files (gitignored)
└── uploads/           # Uploaded files (gitignored)
```

### Dependencies

**Production:**
- `express` - Web framework
- `multer` - File upload handling
- `helmet` - Security middleware
- `express-rate-limit` - Rate limiting
- `cors` - CORS support
- `validator` - Input validation

**Development:**
- `nodemon` - Auto-restart on file changes

## Contributing

Contributions are welcome! Please ensure:
1. Code follows existing style
2. Security measures are maintained
3. Legal considerations are respected
4. Tests are added for new features

## License

MIT License - See LICENSE file for details

## Disclaimer

This software is provided "as is" without warranty of any kind. The authors are not responsible for any misuse of this tool. Users are solely responsible for ensuring their use complies with all applicable laws and regulations.

## Support

For issues, questions, or feature requests, please open an issue on the GitHub repository.

---

**Remember**: Always respect copyright laws and content creators' rights when downloading media.
