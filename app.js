document.addEventListener('DOMContentLoaded', () => {
    // 要素の取得
    const dropZone = document.getElementById('dropZone');
    const fileInput = document.getElementById('fileInput');
    const imagePreview = document.getElementById('imagePreview');
    const extractBtn = document.getElementById('extractBtn');
    const resetBtn = document.getElementById('resetBtn');
    const cameraBtn = document.getElementById('cameraBtn');
    const copyBtn = document.getElementById('copyBtn');
    const saveBtn = document.getElementById('saveBtn');
    const textOutput = document.getElementById('textOutput');
    const modal = document.getElementById('cameraModal');
    const closeBtn = document.querySelector('.close');
    const video = document.getElementById('video');
    const captureBtn = document.getElementById('captureBtn');

    let currentImage = null;

    // ドラッグ＆ドロップの設定
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, preventDefaults, false);
    });

    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    ['dragenter', 'dragover'].forEach(eventName => {
        dropZone.addEventListener(eventName, highlight, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, unhighlight, false);
    });

    function highlight() {
        dropZone.classList.add('dragover');
    }

    function unhighlight() {
        dropZone.classList.remove('dragover');
    }

    // ファイルのドロップ処理
    dropZone.addEventListener('drop', handleDrop, false);
    fileInput.addEventListener('change', handleFileSelect, false);

    function handleDrop(e) {
        const dt = e.dataTransfer;
        const files = dt.files;
        handleFiles(files);
    }

    function handleFileSelect(e) {
        const files = e.target.files;
        handleFiles(files);
    }

    function handleFiles(files) {
        const file = files[0];
        if (file && file.type.match('image.*')) {
            const reader = new FileReader();
            reader.onload = function(e) {
                displayImage(e.target.result);
                currentImage = e.target.result;
                extractBtn.disabled = false;
            };
            reader.readAsDataURL(file);
        } else {
            showError('画像ファイルを選択してください');
        }
    }

    // 画像の表示
    function displayImage(src) {
        imagePreview.innerHTML = `<img src="${src}" alt="アップロードされた画像">`;
    }

    // エラーメッセージの表示
    function showError(message) {
        const errorDiv = document.createElement('div');
        errorDiv.className = 'error-message';
        errorDiv.textContent = message;
        document.body.appendChild(errorDiv);
        setTimeout(() => {
            errorDiv.remove();
        }, 3000);
    }

    // テキスト抽出処理
    extractBtn.addEventListener('click', async () => {
        if (!currentImage) {
            showError('画像が選択されていません');
            return;
        }

        extractBtn.disabled = true;
        extractBtn.innerHTML = '<span class="icon">⏳</span> 抽出中...';
        
        try {
            const result = await Tesseract.recognize(
                currentImage,
                'jpn',
                {
                    logger: m => console.log(m)
                }
            );
            
            textOutput.textContent = result.data.text || 'テキストを検出できませんでした';
            copyBtn.disabled = false;
            saveBtn.disabled = false;
        } catch (error) {
            console.error('Error:', error);
            showError('テキストの抽出中にエラーが発生しました');
        } finally {
            extractBtn.disabled = false;
            extractBtn.innerHTML = '<span class="icon">🔍</span> テキスト抽出';
        }
    });

    // リセット処理
    resetBtn.addEventListener('click', () => {
        resetApp();
    });

    function resetApp() {
        imagePreview.innerHTML = '<p>画像が表示されます</p>';
        textOutput.textContent = 'ここに抽出されたテキストが表示されます';
        fileInput.value = '';
        currentImage = null;
        extractBtn.disabled = true;
        copyBtn.disabled = true;
        saveBtn.disabled = true;
    }

    // カメラ機能
    cameraBtn.addEventListener('click', () => {
        openCamera();
    });

    closeBtn.addEventListener('click', () => {
        closeModal();
    });

    captureBtn.addEventListener('click', () => {
        captureImage();
    });

    async function openCamera() {
        modal.style.display = 'flex';
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ 
                video: { 
                    width: { ideal: 1280 },
                    height: { ideal: 720 },
                    facingMode: 'environment' 
                } 
            });
            video.srcObject = stream;
            video.play();
        } catch (err) {
            console.error('カメラにアクセスできませんでした:', err);
            showError('カメラにアクセスできませんでした');
            closeModal();
        }
    }

    function closeModal() {
        const stream = video.srcObject;
        if (stream) {
            const tracks = stream.getTracks();
            tracks.forEach(track => track.stop());
            video.srcObject = null;
        }
        modal.style.display = 'none';
    }

    function captureImage() {
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        const imageDataUrl = canvas.toDataURL('image/png');
        displayImage(imageDataUrl);
        currentImage = imageDataUrl;
        extractBtn.disabled = false;
        
        closeModal();
    }

    // テキストをクリップボードにコピー
    copyBtn.addEventListener('click', () => {
        const textToCopy = textOutput.textContent;
        if (navigator.clipboard) {
            navigator.clipboard.writeText(textToCopy)
                .then(() => {
                    showMessage('テキストをコピーしました');
                })
                .catch(err => {
                    console.error('コピーに失敗しました:', err);
                    showError('コピーに失敗しました');
                });
        } else {
            // 古いブラウザ用のフォールバック
            const textarea = document.createElement('textarea');
            textarea.value = textToCopy;
            document.body.appendChild(textarea);
            textarea.select();
            try {
                document.execCommand('copy');
                showMessage('テキストをコピーしました');
            } catch (err) {
                console.error('コピーに失敗しました:', err);
                showError('コピーに失敗しました');
            }
            document.body.removeChild(textarea);
        }
    });

    // テキストをファイルに保存
    saveBtn.addEventListener('click', () => {
        const textToSave = textOutput.textContent;
        const blob = new Blob([textToSave], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `extracted-text-${new Date().toISOString().slice(0, 10)}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showMessage('テキストを保存しました');
    });

    // メッセージ表示
    function showMessage(message) {
        const messageDiv = document.createElement('div');
        messageDiv.className = 'message';
        messageDiv.textContent = message;
        document.body.appendChild(messageDiv);
        setTimeout(() => {
            messageDiv.classList.add('show');
        }, 10);
        
        setTimeout(() => {
            messageDiv.classList.remove('show');
            setTimeout(() => {
                messageDiv.remove();
            }, 300);
        }, 3000);
    }

    // スタイルの動的追加
    const style = document.createElement('style');
    style.textContent = `
        .message {
            position: fixed;
            bottom: 20px;
            left: 50%;
            transform: translateX(-50%) translateY(100px);
            background-color: var(--primary-color);
            color: white;
            padding: 12px 24px;
            border-radius: 30px;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
            z-index: 1000;
            opacity: 0;
            transition: all 0.3s ease;
        }
        
        .message.show {
            transform: translateX(-50%) translateY(0);
            opacity: 1;
        }
        
        .error-message {
            position: fixed;
            top: 20px;
            left: 50%;
            transform: translateX(-50%) translateY(-100px);
            background-color: #f44336;
            color: white;
            padding: 12px 24px;
            border-radius: 30px;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
            z-index: 1000;
            opacity: 0;
            transition: all 0.3s ease;
            animation: slideIn 0.3s forwards, fadeOut 0.5s 2.5s forwards;
        }
        
        @keyframes slideIn {
            to { transform: translateX(-50%) translateY(0); opacity: 1; }
        }
        
        @keyframes fadeOut {
            to { opacity: 0; }
        }
    `;
    document.head.appendChild(style);
});
