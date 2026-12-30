import * as tf from '@tensorflow/tfjs';
import * as blazeface from '@tensorflow-models/blazeface';
import * as cocoSsd from '@tensorflow-models/coco-ssd';

let faceModel = null;
let cocoModel = null;
let canvas = null;
let ctx = null;

function ensureCanvas(width, height) {
  if (!canvas) {
    canvas = new OffscreenCanvas(width, height);
    ctx = canvas.getContext('2d');
  } else if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  return canvas;
}

self.onmessage = async (e) => {
  const data = e.data || {};

  if (data.type === 'INIT') {
    try {
      await tf.setBackend('cpu');
      tf.env().set('DEBUG', false);
      await tf.ready();

      try {
        faceModel = await blazeface.load();
        self.postMessage({
          type: 'STATUS',
          hasFace: Boolean(faceModel),
          hasPhone: Boolean(cocoModel),
        });
      } catch {
        // Ignore face model load failure
      }

      try {
        cocoModel = await cocoSsd.load({ base: 'mobilenet_v2' });
        self.postMessage({
          type: 'STATUS',
          hasFace: Boolean(faceModel),
          hasPhone: Boolean(cocoModel),
        });
      } catch (err) {
        console.warn('mobilenet_v2 failed, falling back to lite_mobilenet_v2:', err?.message);
        try {
          cocoModel = await cocoSsd.load({ base: 'lite_mobilenet_v2' });
          self.postMessage({
            type: 'STATUS',
            hasFace: Boolean(faceModel),
            hasPhone: Boolean(cocoModel),
          });
        } catch (err2) {
          console.warn('coco-ssd load failed:', err2?.message);
        }
      }

      if (!faceModel && !cocoModel) {
        self.postMessage({ type: 'STATUS', hasFace: false, hasPhone: false });
      }
    } catch {
      self.postMessage({ type: 'STATUS', hasFace: false, hasPhone: false });
    }
    return;
  }

  if (data.type === 'FRAME') {
    const { bitmap, runPhone, runFace } = data;
    try {
      const c = ensureCanvas(bitmap.width || 320, bitmap.height || 240);
      ctx.drawImage(bitmap, 0, 0, c.width, c.height);

      const imageData = ctx.getImageData(0, 0, c.width, c.height);
      const inputTensor = tf.browser.fromPixels(imageData, 3);

      try {
        if (runPhone && cocoModel) {
          const predictions = await cocoModel.detect(inputTensor, 10, 0.18);
          const phone = predictions.find(
            (p) => (p.class === 'cell phone' || p.class === 'remote') && p.score >= 0.18
          );
          if (phone) {
            self.postMessage({
              type: 'RESULT',
              kind: 'PHONE',
              score: phone.score,
              label: phone.class,
            });
            return;
          }
        }

        if (runFace && faceModel) {
          const faces = await faceModel.estimateFaces(inputTensor, false);
          if (faces.length === 0) {
            self.postMessage({ type: 'RESULT', kind: 'FACE_ABSENT' });
            return;
          }
          if (faces.length > 1) {
            self.postMessage({ type: 'RESULT', kind: 'MULTIPLE_FACES', count: faces.length });
            return;
          }
          const lm = faces[0].landmarks || [];
          const rightEye = lm[0];
          const leftEye = lm[1];
          const nose = lm[2];
          if (rightEye && leftEye && nose) {
            const eyeSpan = Math.abs(leftEye[0] - rightEye[0]);
            if (eyeSpan > 8) {
              const eyeMidX = (rightEye[0] + leftEye[0]) / 2;
              const offsetRatio = (nose[0] - eyeMidX) / eyeSpan;
              if (Math.abs(offsetRatio) > 0.25) {
                self.postMessage({ type: 'RESULT', kind: 'GAZE_AWAY', offsetRatio });
                return;
              }
            }
          }
          self.postMessage({ type: 'RESULT', kind: 'OK' });
          return;
        }

        self.postMessage({ type: 'RESULT', kind: 'NONE' });
      } finally {
        inputTensor.dispose();
      }
    } catch (err) {
      console.warn('proctoringWorker frame error:', err?.message);
      self.postMessage({ type: 'RESULT', kind: 'NONE' });
    } finally {
      if (bitmap && typeof bitmap.close === 'function') {
        bitmap.close();
      }
    }
  }
};
