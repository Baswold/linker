// DOM Elements
const urlDownloadForm = document.getElementById('urlDownloadForm');
const youtubeDownloadForm = document.getElementById('youtubeDownloadForm');
const fileUploadForm = document.getElementById('fileUploadForm');
const statusBar = document.getElementById('statusBar');
const statusText = document.getElementById('statusText');
const resultsCard = document.getElementById('resultsCard');
const errorCard = document.getElementById('errorCard');
const errorMessage = document.getElementById('errorMessage');
const fileInput = document.getElementById('fileInput');
const fileInputText = document.getElementById('fileInputText');
const serverStatus = document.getElementById('serverStatus');

// File input display update
fileInput.addEventListener('change', (e) => {
    const fileName = e.target.files[0]?.name || 'Choose file...';
    fileInputText.textContent = fileName;
});

// Status functions
function showStatus(message, type = 'loading') {
    statusBar.className = `status-bar active ${type}`;
    statusText.textContent = message;
}

function hideStatus() {
    statusBar.className = 'status-bar';
}

function showError(message) {
    errorCard.style.display = 'block';
    errorMessage.textContent = message;
    resultsCard.style.display = 'none';
    hideStatus();
    // Scroll to error
    errorCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function clearError() {
    errorCard.style.display = 'none';
}

function showResult(data) {
    clearError();
    resultsCard.style.display = 'block';

    document.getElementById('resultFilename').textContent = data.filename;

    // Set download link
    const downloadLink = document.getElementById('downloadLink');
    downloadLink.href = data.downloadLink;
    downloadLink.download = data.filename;

    // Show size if available
    if (data.size) {
        document.getElementById('resultSize').style.display = 'block';
        document.getElementById('resultSizeValue').textContent = formatBytes(data.size);
    } else {
        document.getElementById('resultSize').style.display = 'none';
    }

    // Show shareable link if available
    const shareableLinkDiv = document.getElementById('shareableLink');
    const shareableLinkInput = document.getElementById('shareableLinkInput');

    if (data.shareableLink) {
        shareableLinkDiv.style.display = 'block';
        shareableLinkInput.value = data.shareableLink;
    } else {
        shareableLinkDiv.style.display = 'none';
    }

    // Scroll to results
    resultsCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    showStatus(data.message || 'Download ready!', 'success');
    setTimeout(hideStatus, 5000);
}

// Copy link functionality
document.getElementById('copyLinkBtn').addEventListener('click', () => {
    const downloadLink = document.getElementById('downloadLink').href;
    navigator.clipboard.writeText(downloadLink).then(() => {
        const btn = document.getElementById('copyLinkBtn');
        const originalText = btn.textContent;
        btn.textContent = 'Copied!';
        setTimeout(() => {
            btn.textContent = originalText;
        }, 2000);
    }).catch(err => {
        console.error('Failed to copy:', err);
    });
});

// Format bytes to human readable
function formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

// URL Download Handler
urlDownloadForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearError();

    const url = document.getElementById('urlInput').value.trim();

    if (!url) {
        showError('Please enter a valid URL');
        return;
    }

    try {
        showStatus('Downloading file from URL...', 'loading');

        const response = await fetch('/api/download-url', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ url })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Download failed');
        }

        showResult(data);
        urlDownloadForm.reset();

    } catch (error) {
        showError(error.message);
    }
});

// YouTube Download Handler
youtubeDownloadForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearError();

    const url = document.getElementById('youtubeUrlInput').value.trim();
    const format = document.querySelector('input[name="format"]:checked').value;

    if (!url) {
        showError('Please enter a valid YouTube URL');
        return;
    }

    try {
        showStatus('Downloading from YouTube... This may take a while.', 'loading');

        const response = await fetch('/api/download-youtube', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ url, format })
        });

        const data = await response.json();

        if (!response.ok) {
            if (data.installInstructions) {
                throw new Error(`${data.error}\n\nInstallation: ${data.installInstructions}`);
            }
            throw new Error(data.error || 'YouTube download failed');
        }

        showResult(data);
        youtubeDownloadForm.reset();

    } catch (error) {
        showError(error.message);
    }
});

// File Upload Handler
fileUploadForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearError();

    const file = fileInput.files[0];

    if (!file) {
        showError('Please select a file to upload');
        return;
    }

    try {
        showStatus(`Uploading ${file.name}...`, 'loading');

        const formData = new FormData();
        formData.append('file', file);

        const response = await fetch('/api/upload', {
            method: 'POST',
            body: formData
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Upload failed');
        }

        showResult(data);
        fileUploadForm.reset();
        fileInputText.textContent = 'Choose file...';

    } catch (error) {
        showError(error.message);
    }
});

// Check server health on load
async function checkServerHealth() {
    try {
        const response = await fetch('/api/health');
        const data = await response.json();

        if (data.status === 'ok') {
            serverStatus.textContent = 'Online';
            serverStatus.className = 'status-indicator online';

            // Show warning if yt-dlp is not installed
            if (!data.features.youtubeDownload) {
                const ytSection = document.querySelector('#youtubeDownloadForm').closest('.card');
                const warning = document.createElement('div');
                warning.style.cssText = 'background: #fff3cd; padding: 10px; border-radius: 4px; margin-top: 10px; font-size: 0.9em;';
                warning.innerHTML = '<strong>Note:</strong> yt-dlp is not installed. YouTube downloads are disabled. Install with: <code>pip install yt-dlp</code>';
                ytSection.appendChild(warning);

                // Disable YouTube form
                document.getElementById('youtubeUrlInput').disabled = true;
                document.querySelector('#youtubeDownloadForm button').disabled = true;
            }
        } else {
            throw new Error('Server not responding');
        }
    } catch (error) {
        serverStatus.textContent = 'Offline';
        serverStatus.className = 'status-indicator offline';
        console.error('Health check failed:', error);
    }
}

// Initialize
checkServerHealth();

// Clear error function (used by inline onclick in HTML)
window.clearError = clearError;
