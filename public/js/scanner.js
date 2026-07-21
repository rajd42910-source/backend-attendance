/**
 * AttendX QR Scanner
 * Wraps the html5-qrcode library for easy camera-based QR scanning.
 */

let html5QrCode = null;
let isScanning  = false;
let lastScanMode = 'camera';

/**
 * Starts the QR scanner in the #qr-reader element.
 * @param {Function} onSuccess - Callback with decoded QR text
 */
async function startScanner(onSuccess) {
  lastScanMode = 'camera';

  // Stop any existing session first
  if (html5QrCode) {
    try { await html5QrCode.stop(); } catch (_) {}
    html5QrCode = null;
  }

  html5QrCode = new Html5Qrcode('qr-reader');
  isScanning = true;

  const config = {
    fps: 10,
    qrbox: { width: 240, height: 240 },
    aspectRatio: 1.0,
    disableFlip: false,
    experimentalFeatures: { useBarCodeDetectorIfSupported: true },
  };

  const onScanSuccess = async (decodedText) => {
    if (!isScanning) return;
    isScanning = false;

    try { await html5QrCode.stop(); } catch (_) {}
    onSuccess(decodedText);
  };

  const onScanError = () => {
    // Scan errors are frequent; ignore them so the scanner keeps running.
  };

  try {
    const cameras = await Html5Qrcode.getCameras();
    const preferredCamera = (cameras || []).find(camera => /front|user/i.test(camera.label))
      || (cameras || []).find(camera => /back|environment/i.test(camera.label))
      || (cameras || [])[0];

    if (preferredCamera) {
      await html5QrCode.start(preferredCamera.id, config, onScanSuccess, onScanError);
      return;
    }

    const fallbackAttempts = [
      { facingMode: 'user' },
      { facingMode: 'environment' },
      { facingMode: 'undefined' },
    ];

    let lastError = null;
    for (const attempt of fallbackAttempts) {
      try {
        await html5QrCode.start(attempt, config, onScanSuccess, onScanError);
        return;
      } catch (err) {
        lastError = err;
      }
    }

    throw lastError || new Error('Unable to start camera.');
  } catch (err) {
    isScanning = false;
    let msg = 'Camera access failed.';
    const errorText = err && err.toString ? err.toString() : '';
    if (errorText.includes('permission')) {
      msg = 'Camera permission denied. Please allow camera access and try again.';
    } else if (errorText.includes('NotFoundError') || errorText.includes('No camera')) {
      msg = 'No camera found on this device.';
    } else if (errorText.includes('AbortError')) {
      msg = 'Camera was interrupted. Please try again.';
    }
    throw new Error(msg);
  }
}

/**
 * Stops the QR scanner if running.
 */
async function stopScanner() {
  isScanning = false;
  if (html5QrCode) {
    try { await html5QrCode.stop(); } catch (_) {}
    html5QrCode = null;
  }
}

async function scanImageFile(file, onSuccess) {
  if (!file) throw new Error('Please choose an image file first.');

  if (html5QrCode) {
    try { await html5QrCode.stop(); } catch (_) {}
    html5QrCode = null;
  }

  lastScanMode = 'photo';
  html5QrCode = new Html5Qrcode('qr-reader');
  isScanning = false;

  try {
    const result = await html5QrCode.scanFile(file, true);
    if (result) {
      onSuccess(result);
    } else {
      throw new Error('No QR code found in the selected image.');
    }
  } catch (err) {
    throw new Error(err?.message || 'Unable to read QR from the selected image.');
  } finally {
    try { await html5QrCode?.stop(); } catch (_) {}
    html5QrCode = null;
  }
}

async function openCameraScan() {
  try {
    await startScanner(window.__attendxOnScan || (() => {}));
  } catch (err) {
    throw err;
  }
}
