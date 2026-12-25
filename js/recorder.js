(function () {
  window.CorteExato = window.CorteExato || {};

  function pickMimeType() {
    if (typeof MediaRecorder === 'undefined') return null;
    const candidates = [
      'video/mp4;codecs=avc1.42E01E',
      'video/mp4',
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
    ];
    for (const m of candidates) {
      if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(m)) {
        return m;
      }
    }
    return '';
  }

  function createRecorder(canvas, callbacks = {}) {
    let recorder = null;
    let chunks = [];
    let recording = false;
    let startedAt = 0;
    let tickTimer = null;
    let lastClip = null; // { blob, url, mime, ext, filename }
    let stream = null;

    const isSupported = Boolean(
      canvas &&
      typeof canvas.captureStream === 'function' &&
      typeof MediaRecorder !== 'undefined'
    );

    function clearClip() {
      if (lastClip && lastClip.url) {
        URL.revokeObjectURL(lastClip.url);
      }
      lastClip = null;
    }

    function stopTracks() {
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
        stream = null;
      }
    }

    function formatElapsed(ms) {
      const sec = Math.max(0, Math.floor(ms / 1000));
      const m = String(Math.floor(sec / 60)).padStart(2, '0');
      const s = String(sec % 60).padStart(2, '0');
      return `${m}:${s}`;
    }

    function start() {
      if (!isSupported) return { ok: false, reason: 'unsupported' };
      if (recording) return { ok: true };

      clearClip();
      chunks = [];
      try {
        stream = canvas.captureStream(30);
        const mime = pickMimeType();
        const opts = mime ? { mimeType: mime, videoBitsPerSecond: 3200000 } : { videoBitsPerSecond: 3200000 };
        recorder = new MediaRecorder(stream, opts);
      } catch {
        stopTracks();
        return { ok: false, reason: 'init_failed' };
      }

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      recorder.onstop = () => {
        clearInterval(tickTimer);
        tickTimer = null;
        recording = false;
        const rawMime = recorder && recorder.mimeType ? recorder.mimeType : 'video/webm';
        const isMp4 = rawMime.includes('mp4');
        const ext = isMp4 ? 'mp4' : 'webm';
        const blob = chunks.length ? new Blob(chunks, { type: rawMime }) : null;
        stopTracks();

        if (blob && blob.size > 0) {
          const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
          lastClip = {
            blob,
            url: URL.createObjectURL(blob),
            mime: rawMime,
            ext,
            filename: `corte-exato-replay-${stamp}.${ext}`,
          };
        }
        if (callbacks.onStateChange) {
          callbacks.onStateChange({ recording: false, elapsed: '00:00', hasClip: !!lastClip });
        }
        if (callbacks.onClipReady && lastClip) {
          callbacks.onClipReady(lastClip);
        }
      };

      recording = true;
      startedAt = Date.now();
      recorder.start(200);
      tickTimer = setInterval(() => {
        if (callbacks.onStateChange && recording) {
          callbacks.onStateChange({
            recording: true,
            elapsed: formatElapsed(Date.now() - startedAt),
            hasClip: false,
          });
        }
      }, 250);

      if (callbacks.onStateChange) {
        callbacks.onStateChange({ recording: true, elapsed: '00:00', hasClip: false });
      }
      return { ok: true };
    }

    function stop() {
      if (!recording || !recorder) return;
      try {
        if (recorder.state !== 'inactive') recorder.stop();
      } catch {
        recording = false;
        clearInterval(tickTimer);
        stopTracks();
      }
    }

    async function shareOrDownload() {
      if (!lastClip || !lastClip.blob) return { ok: false, reason: 'no_clip' };
      const file = new File([lastClip.blob], lastClip.filename, { type: lastClip.mime });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: 'Meu replay no Corte Exato',
            text: 'Olha esse corte no Corte Exato! Consegue bater? 🍉🔪',
          });
          return { ok: true, method: 'share' };
        } catch (e) {
          if (e && e.name === 'AbortError') return { ok: false, method: 'cancel' };
        }
      }
      const a = document.createElement('a');
      a.href = lastClip.url;
      a.download = lastClip.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return { ok: true, method: 'download' };
    }

    return {
      isSupported,
      start,
      stop,
      isRecording: () => recording,
      hasClip: () => Boolean(lastClip),
      getClip: () => lastClip,
      clearClip,
      shareOrDownload,
    };
  }

  window.CorteExato.createRecorder = createRecorder;
})();
