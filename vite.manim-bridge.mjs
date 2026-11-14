import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

function resolveManimExecutable() {
  const home = os.homedir();
  const candidates = [
    path.join(home, '.local', 'bin', 'manim.exe'),
    path.join(home, '.local', 'bin', 'manim'),
    'manim',
  ];
  for (const candidate of candidates) {
    if (candidate !== 'manim' && fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return 'manim';
}

function findNewestMp4(dir) {
  if (!fs.existsSync(dir)) return null;
  let newestFile = null;
  let newestMtime = 0;

  const walk = (currentDir) => {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        if (!entry.name.includes('partial_movie_files')) {
          walk(fullPath);
        }
      } else if (
        entry.isFile() &&
        entry.name === 'ManimStudioGeneratedScene.mp4'
      ) {
        const stat = fs.statSync(fullPath);
        if (stat.mtimeMs >= newestMtime) {
          newestMtime = stat.mtimeMs;
          newestFile = fullPath;
        }
      }
    }
  };

  walk(dir);
  return newestFile;
}

export function manimDevBridgePlugin() {
  return {
    name: 'manim-studio-dev-bridge',
    configureServer(server) {
      server.middlewares.use('/api/manim-render', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        let body = '';
        req.on('data', (chunk) => {
          body += chunk;
        });

        req.on('end', () => {
          try {
            const payload = JSON.parse(body);
            const rawSceneId = String(payload.sceneId || 'default');
            const safeSceneId = rawSceneId.replace(/[^a-zA-Z0-9_]/g, '') || 'scene';
            const qualityFlag = ['-ql', '-qm', '-qh', '-qp', '-qk'].includes(
              payload.qualityFlag
            )
              ? payload.qualityFlag
              : '-ql';
            const generatedScript = String(payload.generatedScript || '');

            const tempDir = path.resolve(process.cwd(), '.manimstudio-temp');
            const mediaDir = path.join(tempDir, 'media');
            fs.mkdirSync(mediaDir, { recursive: true });

            const scriptPath = path.join(tempDir, `scene_${safeSceneId}.py`);
            fs.writeFileSync(scriptPath, generatedScript, 'utf8');

            const manimBin = resolveManimExecutable();
            const args = [
              'render',
              qualityFlag,
              '--media_dir',
              mediaDir,
              scriptPath,
              'ManimStudioGeneratedScene',
            ];

            const startMs = Date.now();
            execFile(
              manimBin,
              args,
              { timeout: 120000, maxBuffer: 10 * 1024 * 1024 },
              (error, stdout, stderr) => {
                const elapsedMs = Date.now() - startMs;
                const exitCode = error && typeof error.code === 'number' ? error.code : error ? 1 : 0;
                const success = !error;

                const mp4Path = success
                  ? findNewestMp4(path.join(mediaDir, 'videos'))
                  : null;

                let videoDataUrl = null;
                if (mp4Path && fs.existsSync(mp4Path)) {
                  const bytes = fs.readFileSync(mp4Path);
                  if (bytes.length > 0 && bytes.length <= 30 * 1024 * 1024) {
                    videoDataUrl = `data:video/mp4;base64,${bytes.toString('base64')}`;
                  }
                }

                res.setHeader('Content-Type', 'application/json');
                res.statusCode = 200;
                res.end(
                  JSON.stringify({
                    success,
                    exitCode,
                    scriptPath,
                    outputVideoPath: mp4Path,
                    videoDataUrl,
                    stdout: String(stdout || ''),
                    stderr: String(stderr || (error ? error.message : '')),
                    elapsedMs,
                    generatedScript,
                  })
                );
              }
            );
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                error: err instanceof Error ? err.message : String(err),
              })
            );
          }
        });
      });
    },
  };
}
