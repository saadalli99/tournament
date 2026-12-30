import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const port = process.env.PORT || 3000;

  // Middleware for JSON body parsing
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  const apiKey = process.env.GEMINI_API_KEY;

  // Health check endpoint
  app.get('/api/video-status', (req, res) => {
    res.json({
      configured: Boolean(apiKey),
      model: 'gemini-omni-1.2-flash',
      aspectRatios: ['16:9', '9:16'],
      status: apiKey ? 'ready' : 'missing_api_key'
    });
  });

  // POST /api/generate-video
  // Generates video from text using gemini-omni-1.2-flash via Interactions API
  app.post('/api/generate-video', async (req, res) => {
    try {
      if (!apiKey) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured on the server. Sample trailers remain available in the studio.'
        });
      }

      const ai = new GoogleGenAI({ apiKey });
      const { prompt, aspectRatio = '16:9', duration = '10s' } = req.body;

      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        return res.status(400).json({ error: 'A prompt description is required.' });
      }

      const validAspectRatios = ['16:9', '9:16'];
      const chosenAspect = validAspectRatios.includes(aspectRatio) ? aspectRatio : '16:9';
      
      // Ensure duration format is valid (e.g., '5s', '10s')
      const chosenDuration = typeof duration === 'string' && duration.endsWith('s') ? duration : '10s';

      console.log(`[Omni Flash Video Gen] Prompt: "${prompt}" | Aspect: ${chosenAspect} | Duration: ${chosenDuration}`);

      // Call Gemini Interactions API with gemini-omni-1.2-flash
      const interaction = await ai.interactions.create({
        model: 'gemini-omni-1.2-flash',
        input: prompt.trim(),
        background: false,
        store: false,
        stream: false,
        response_format: {
          type: 'video',
          aspect_ratio: chosenAspect, // '16:9' (landscape) or '9:16' (portrait)
          duration: chosenDuration,
          resolution: '720p',
        }
      }, { timeout: 300000 }); // 5 minutes timeout for video synthesis

      const videoPart = interaction.output_video;

      if (!videoPart) {
        // Inspect steps if output_video helper was null
        let foundVideoData: string | null = null;
        let foundMime: string = 'video/mp4';
        let foundUri: string | null = null;

        for (const step of interaction.steps || []) {
          if (step.type === 'model_output' && Array.isArray(step.content)) {
            for (const content of step.content) {
              if (content.type === 'video') {
                foundVideoData = (content as any).data || null;
                foundMime = (content as any).mime_type || 'video/mp4';
                foundUri = (content as any).uri || null;
              }
            }
          }
        }

        if (foundVideoData) {
          return res.json({
            videoUrl: `data:${foundMime};base64,${foundVideoData}`,
            mimeType: foundMime,
            aspectRatio: chosenAspect,
            prompt: prompt.trim()
          });
        } else if (foundUri) {
          return res.json({
            videoUrl: foundUri,
            mimeType: foundMime,
            aspectRatio: chosenAspect,
            prompt: prompt.trim()
          });
        }

        return res.status(500).json({
          error: 'Video synthesis completed without video output. Please try a different or more descriptive prompt.'
        });
      }

      if (videoPart.data) {
        const mimeType = videoPart.mime_type || 'video/mp4';
        const dataUrl = `data:${mimeType};base64,${videoPart.data}`;
        return res.json({
          videoUrl: dataUrl,
          mimeType,
          aspectRatio: chosenAspect,
          prompt: prompt.trim()
        });
      } else if (videoPart.uri) {
        return res.json({
          videoUrl: videoPart.uri,
          mimeType: videoPart.mime_type || 'video/mp4',
          aspectRatio: chosenAspect,
          prompt: prompt.trim()
        });
      } else {
        return res.status(500).json({ error: 'No video payload received from model.' });
      }
    } catch (error: any) {
      console.error('[Omni Flash Video Gen Error]:', error);
      let errorMessage = error?.message || 'Failed to generate video.';
      if (
        errorMessage.includes('quota') ||
        errorMessage.includes('billing') ||
        errorMessage.includes('RESOURCE_EXHAUSTED') ||
        errorMessage.includes('PERMISSION_DENIED')
      ) {
        errorMessage = 'Gemini Omni Flash 1.2 requires a paid API key or billing-enabled Google Cloud project. You can review sample trailers in the studio or configure billing in AI Studio settings.';
      }
      return res.status(500).json({ error: errorMessage });
    }
  });

  // Mount Vite dev middleware in development mode
  const isProduction = process.env.NODE_ENV === 'production';
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Production static serving
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(Number(port), '0.0.0.0', () => {
    console.log(`[Netflix Tournament Server] Live on http://0.0.0.0:${port}`);
  });
}

startServer();
