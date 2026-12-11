import 'dotenv/config';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

const DELETED_ASSETS_SRC_PATH = path.join(
  __dirname,
  'src',
  'du-lieu',
  'permanentlyDeletedAssets.json',
);
const DELETED_ASSETS_ROOT_PATH = path.join(
  __dirname,
  '.openlab-deleted-assets.json',
);
const TRASHED_EQUIPMENT_SRC_PATH = path.join(
  __dirname,
  'src',
  'du-lieu',
  'trashedEquipment.json',
);
const TRASHED_EQUIPMENT_ROOT_PATH = path.join(
  __dirname,
  '.openlab-trashed-equipment.json',
);

let cachedDeletedAssetIds: string[] | null = null;
let cachedTrashBin: unknown[] | null = null;

function readPersistedDeletedAssetIds(): string[] {
  if (cachedDeletedAssetIds !== null) {
    return cachedDeletedAssetIds;
  }
  const merged = new Set<string>();
  for (const filePath of [DELETED_ASSETS_SRC_PATH, DELETED_ASSETS_ROOT_PATH]) {
    try {
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf-8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const id of parsed) {
            if (typeof id === 'string' && id.trim()) {
              merged.add(id.trim());
            }
          }
        }
      }
    } catch {
      // Ignore parse errors
    }
  }
  cachedDeletedAssetIds = Array.from(merged);
  return cachedDeletedAssetIds;
}

function writePersistedDeletedAssetIds(ids: string[]): string[] {
  const unique = Array.from(
    new Set(ids.filter((id): id is string => typeof id === 'string' && id.trim() !== '')),
  );
  cachedDeletedAssetIds = unique;
  const payload = `${JSON.stringify(unique, null, 2)}\n`;
  for (const filePath of [DELETED_ASSETS_SRC_PATH, DELETED_ASSETS_ROOT_PATH]) {
    try {
      fs.writeFileSync(filePath, payload, 'utf-8');
    } catch (err) {
      console.error(`Failed to write deleted assets to ${filePath}:`, err);
    }
  }
  return unique;
}

function readPersistedTrashBin(): unknown[] {
  if (cachedTrashBin !== null) {
    return cachedTrashBin;
  }
  for (const filePath of [TRASHED_EQUIPMENT_ROOT_PATH, TRASHED_EQUIPMENT_SRC_PATH]) {
    try {
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf-8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          cachedTrashBin = parsed;
          return cachedTrashBin;
        }
      }
    } catch {
      // Ignore parse errors
    }
  }
  cachedTrashBin = [];
  return cachedTrashBin;
}

function writePersistedTrashBin(items: unknown[]): unknown[] {
  const sanitized = Array.isArray(items)
    ? items.filter(
        (item): item is Record<string, unknown> =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as Record<string, unknown>).trashId === 'string' &&
          typeof (item as Record<string, unknown>).assetId === 'string',
      )
    : [];
  cachedTrashBin = sanitized;
  const payload = `${JSON.stringify(sanitized, null, 2)}\n`;
  for (const filePath of [TRASHED_EQUIPMENT_SRC_PATH, TRASHED_EQUIPMENT_ROOT_PATH]) {
    try {
      fs.writeFileSync(filePath, payload, 'utf-8');
    } catch (err) {
      console.error(`Failed to write trash bin to ${filePath}:`, err);
    }
  }
  return sanitized;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/catalog/deleted-assets', (_req, res) => {
    res.json({ deletedAssetIds: readPersistedDeletedAssetIds() });
  });

  app.post('/api/catalog/deleted-assets', (req, res) => {
    const body = req.body || {};
    const current = readPersistedDeletedAssetIds();
    const toAdd: string[] = [];
    if (typeof body.assetId === 'string' && body.assetId.trim()) {
      toAdd.push(body.assetId.trim());
    }
    if (Array.isArray(body.assetIds)) {
      for (const id of body.assetIds) {
        if (typeof id === 'string' && id.trim()) {
          toAdd.push(id.trim());
        }
      }
    }
    const updated = writePersistedDeletedAssetIds([...current, ...toAdd]);
    // Also purge permanently deleted assetIds from persisted trash bin so they never linger
    const removedSet = new Set(updated);
    const currentTrash = readPersistedTrashBin();
    const cleanedTrash = currentTrash.filter((item) => {
      const aId =
        item && typeof item === 'object'
          ? (item as Record<string, unknown>).assetId
          : null;
      return typeof aId !== 'string' || !removedSet.has(aId);
    });
    if (cleanedTrash.length !== currentTrash.length) {
      writePersistedTrashBin(cleanedTrash);
    }
    res.json({ deletedAssetIds: updated });
  });

  app.get('/api/catalog/trash-bin', (_req, res) => {
    const permanentlyDeleted = new Set(readPersistedDeletedAssetIds());
    const trashedItems = readPersistedTrashBin().filter((item) => {
      const aId =
        item && typeof item === 'object'
          ? (item as Record<string, unknown>).assetId
          : null;
      return typeof aId === 'string' && !permanentlyDeleted.has(aId);
    });
    res.json({ trashedItems });
  });

  app.put('/api/catalog/trash-bin', (req, res) => {
    const body = req.body || {};
    const permanentlyDeleted = new Set(readPersistedDeletedAssetIds());
    const incoming = Array.isArray(body.trashedItems) ? body.trashedItems : [];
    const filtered = incoming.filter((item: unknown) => {
      const aId =
        item && typeof item === 'object'
          ? (item as Record<string, unknown>).assetId
          : null;
      return typeof aId === 'string' && !permanentlyDeleted.has(aId);
    });
    const updated = writePersistedTrashBin(filtered);
    res.json({ trashedItems: updated });
  });

  app.post('/api/equipment/ai-design', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        ok: false,
        error: 'MISSING_GEMINI_API_KEY',
        message:
          'Thiếu biến môi trường GEMINI_API_KEY trên máy chủ. Không thể gọi /api/equipment/ai-design khi chưa cấu hình GEMINI_API_KEY.',
      });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const rawPrompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    const equipmentName =
      typeof body.equipmentName === 'string' ? body.equipmentName.trim() : '';
    const extraSpec =
      typeof body.specification === 'string' ? body.specification.trim() : '';

    const combinedPrompt = [
      rawPrompt,
      equipmentName ? `Tên thiết bị cần thiết kế: ${equipmentName}` : '',
      extraSpec ? `Thông số bổ sung: ${extraSpec}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    if (!combinedPrompt) {
      res.status(400).json({
        ok: false,
        error: 'INVALID_REQUEST',
        message:
          'Vui lòng cung cấp trường "prompt" hoặc "equipmentName" không rỗng.',
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: combinedPrompt,
        config: {
          systemInstruction:
            'Bạn là kỹ sư thiết kế module thiết bị 3D chuẩn OL3D-HTML-MODULE v2.4 (Three.js đơn vị mét SI, đáy y = 0, mặt chính +Z, đầy đủ #ol3d-module-manifest, #ol3d-module-icon, #ol3d-module-real-photo, #ol3d-module-3d-script). Trả về mã nguồn .HTML hoàn chỉnh hoặc mô tả kỹ thuật chính xác theo yêu cầu.',
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({
          ok: false,
          error: 'EMPTY_AI_RESPONSE',
          message: 'Mô hình AI không trả về nội dung.',
        });
        return;
      }

      const htmlMatch = rawText.match(/<!DOCTYPE html[\s\S]*?<\/html>/i);
      res.json({
        ok: true,
        model: 'gemini-4-hydrogen',
        html: htmlMatch ? htmlMatch[0] : rawText,
        rawText,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(502).json({
        ok: false,
        error: 'GEMINI_UPSTREAM_ERROR',
        message: `Lỗi khi gọi Gemini API trên máy chủ: ${msg}`,
      });
    }
  });

  // Fast gzip compression (+ trim multi-MB inline dev sourcemaps) for Vite-transformed
  // JS/CSS modules so huge 3D modules transfer reliably over the HTTPS preview proxy.
  // Strictly skips static files (sirv/express.static) and any response whose headers
  // were already committed via res.writeHead so ERR_HTTP_HEADERS_SENT can never happen.
  app.use((req, res, next) => {
    if (req.method !== 'GET') {
      next();
      return;
    }
    const urlPath = req.path || '';
    const isViteModuleRoute =
      urlPath.startsWith('/src/') ||
      urlPath.startsWith('/node_modules/') ||
      urlPath.startsWith('/@');
    if (!isViteModuleRoute) {
      next();
      return;
    }

    const acceptEncoding = String(req.headers['accept-encoding'] || '');
    const acceptsGzip = /\bgzip\b/i.test(acceptEncoding);
    const origWriteHead = res.writeHead.bind(res);
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);
    let buffering: boolean | null = null;
    const chunks: Buffer[] = [];

    res.writeHead = ((...args: Parameters<typeof res.writeHead>) => {
      // If a middleware flushes headers directly (e.g. sirv static stream / 304),
      // disable buffering immediately so we never attempt to mutate sent headers.
      buffering = false;
      return origWriteHead(...args);
    }) as typeof res.writeHead;

    const shouldTransform = (): boolean => {
      if (buffering !== null) return buffering;
      if (res.headersSent || res.statusCode !== 200 || res.getHeader('Content-Encoding')) {
        buffering = false;
        return false;
      }
      const ct = String(res.getHeader('Content-Type') || '').toLowerCase();
      buffering = ct.includes('javascript') || ct.includes('text/css');
      return buffering;
    };

    res.write = ((chunk: unknown, encoding?: BufferEncoding, cb?: (err?: Error | null) => void) => {
      if (shouldTransform()) {
        if (chunk != null) {
          chunks.push(
            Buffer.isBuffer(chunk)
              ? chunk
              : Buffer.from(String(chunk), typeof encoding === 'string' ? encoding : 'utf-8'),
          );
        }
        if (typeof encoding === 'function') {
          (encoding as unknown as () => void)();
        } else if (typeof cb === 'function') {
          cb();
        }
        return true;
      }
      return origWrite(chunk as never, encoding as never, cb as never);
    }) as typeof res.write;

    res.end = ((chunk?: unknown, encoding?: BufferEncoding, cb?: () => void) => {
      if (shouldTransform() && !res.headersSent) {
        if (chunk != null && typeof chunk !== 'function') {
          chunks.push(
            Buffer.isBuffer(chunk)
              ? chunk
              : Buffer.from(String(chunk), typeof encoding === 'string' ? encoding : 'utf-8'),
          );
        }
        const callback =
          typeof chunk === 'function'
            ? (chunk as () => void)
            : typeof encoding === 'function'
              ? (encoding as unknown as () => void)
              : cb;
        let payload = chunks.length === 1 ? chunks[0] : Buffer.concat(chunks);
        try {
          const ct = String(res.getHeader('Content-Type') || '').toLowerCase();
          if (ct.includes('javascript') && payload.length > 1_500_000) {
            const marker = Buffer.from('\n//# sourceMappingURL=data:');
            const idx = payload.lastIndexOf(marker);
            if (idx > 0) {
              payload = payload.subarray(0, idx);
            }
          }
          if (acceptsGzip && payload.length > 4096) {
            payload = zlib.gzipSync(payload, { level: 1 });
            res.setHeader('Content-Encoding', 'gzip');
            res.setHeader('Vary', 'Accept-Encoding');
          }
          res.setHeader('Content-Length', String(payload.length));
        } catch (err) {
          console.error('[dev-compress] fallback uncompressed:', err);
        }
        return origEnd(payload, callback);
      }
      return origEnd(chunk as never, encoding as never, cb as never);
    }) as typeof res.end;

    next();
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*all', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`OpenLab 3D Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
