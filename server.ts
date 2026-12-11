import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Type, Modality, LiveServerMessage, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Module-scope Gemini clients (per gemini-api skill guidelines)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'No se pudo autenticar con el servicio de análisis. Verifica tu clave de API en Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Se alcanzó el límite temporal de solicitudes. Intenta nuevamente en unos segundos.',
    };
  }
  return {
    status: 500,
    message: raw || 'Ocurrió un error interno al procesar la solicitud.',
  };
}

function isRetryableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('503') ||
    msg.includes('500') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('fetch failed')
  );
}

async function withRetry<T>(fn: () => Promise<T>, retries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < retries && isRetryableError(err)) {
        await new Promise((r) => setTimeout(r, 600 * Math.pow(2, attempt)));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

async function generateStructuredWithFailover(params: {
  contents: string;
  systemInstruction: string;
  responseSchema: Record<string, unknown>;
}) {
  try {
    return await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: params.contents,
        config: {
          systemInstruction: params.systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: params.responseSchema,
        },
      })
    );
  } catch (primaryErr) {
    if (!isRetryableError(primaryErr)) throw primaryErr;
    // Failover to lightweight flash model on transient quota/availability spikes
    return await withRetry(
      () =>
        ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents: params.contents,
          config: {
            systemInstruction: params.systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: params.responseSchema,
          },
        }),
      1
    );
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  // Allow cross-origin requests when frontend is hosted statically on GitHub Pages
  app.use('/api', (req, res, next) => {
    const allowedOrigin = process.env.ALLOWED_ORIGIN || '*';
    res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    next();
  });

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // 1. Extract Executive Summary, Key Points, Decisions & Pending Tasks
  app.post('/api/analyze-meeting', async (req, res) => {
    try {
      const { title, agenda, participants, entries, outputLanguage = 'Español' } = req.body as {
        title?: string;
        agenda?: string;
        participants?: string[];
        entries?: { timestamp: string; speaker: string; text: string }[];
        outputLanguage?: string;
      };

      if (!entries || !Array.isArray(entries) || entries.length === 0) {
        return res.status(400).json({
          error: 'Se requiere al menos una nota o intervención para analizar la reunión.',
        });
      }

      const transcriptText = entries
        .map((e) => `[${e.timestamp}] ${e.speaker}: ${e.text}`)
        .join('\n');

      const prompt = `Analiza la siguiente reunión corporativa y genera la bitácora estructurada en ${outputLanguage}.
Reglas estrictas:
- No utilices emoticones ni símbolos decorativos.
- Sé preciso, profesional y directo.
- Detecta el idioma predominante en el que fue escrita o hablada la transcripción original.
- Extrae puntos clave claros (tema breve + síntesis concreta).
- Extrae acuerdos/decisiones explícitas tomadas en la sesión.
- Extrae todas las tareas pendientes concretas con responsable (usa el nombre de quien se comprometió o "Por asignar" si no se menciona), prioridad ("alta", "media" o "baja") y fecha sugerida en formato YYYY-MM-DD (hoy es ${new Date().toISOString().split('T')[0]}).

Título: ${title || 'Reunión sin título'}
Agenda: ${agenda || 'No especificada'}
Participantes: ${(participants || []).join(', ') || 'No especificados'}

Transcripción y notas:
${transcriptText}`;

      const response = await generateStructuredWithFailover({
        contents: prompt,
        systemInstruction:
          'Eres un analista ejecutivo experto en redacción de bitácoras corporativas y gestión de proyectos. Respondes estrictamente en JSON válido, sin emoticones y con alta precisión ejecutiva.',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            detectedLanguage: {
              type: Type.STRING,
              description:
                'Nombre del idioma original detectado en español (ej. Español, Inglés, Francés, Portugués, Alemán).',
            },
            detectedLanguageCode: {
              type: Type.STRING,
              description: 'Código ISO 639-1 del idioma original (ej. es, en, fr, pt, de).',
            },
            executiveSummary: {
              type: Type.STRING,
              description: 'Resumen ejecutivo claro y conciso de 2 a 4 oraciones.',
            },
            keyPoints: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  topic: { type: Type.STRING, description: 'Tema breve del punto clave.' },
                  summary: { type: Type.STRING, description: 'Síntesis precisa del punto discutido.' },
                },
                required: ['topic', 'summary'],
              },
            },
            decisions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Lista de decisiones y acuerdos tomados.',
            },
            tasks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING, description: 'Acción pendiente clara y accionable.' },
                  assignee: { type: Type.STRING, description: 'Responsable asignado o Por asignar.' },
                  priority: {
                    type: Type.STRING,
                    description: 'Prioridad estrictamente en minúsculas: alta, media o baja.',
                  },
                  dueDate: {
                    type: Type.STRING,
                    description: 'Fecha límite sugerida en formato YYYY-MM-DD.',
                  },
                },
                required: ['title', 'assignee', 'priority', 'dueDate'],
              },
            },
          },
          required: [
            'detectedLanguage',
            'detectedLanguageCode',
            'executiveSummary',
            'keyPoints',
            'decisions',
            'tasks',
          ],
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json(parsed);
    } catch (err) {
      const { status, message } = formatApiError(err);
      return res.status(status).json({ error: message });
    }
  });

  // 2. Translate Meeting Transcript and/or Full Bitácora
  app.post('/api/translate', async (req, res) => {
    try {
      const {
        targetLanguage,
        targetLanguageLabel,
        title,
        executiveSummary,
        entries = [],
        keyPoints = [],
        decisions = [],
        tasks = [],
      } = req.body as {
        targetLanguage: string;
        targetLanguageLabel: string;
        title: string;
        executiveSummary: string;
        entries: { id: string; text: string }[];
        keyPoints: { id: string; topic: string; summary: string }[];
        decisions: string[];
        tasks: { id: string; title: string }[];
      };

      if (!targetLanguage) {
        return res.status(400).json({ error: 'Debes especificar el idioma destino.' });
      }

      const payloadToTranslate = {
        title: title || '',
        executiveSummary: executiveSummary || '',
        entries: entries.map((e) => ({ id: e.id, text: e.text })),
        keyPoints: keyPoints.map((k) => ({ id: k.id, topic: k.topic, summary: k.summary })),
        decisions,
        tasks: tasks.map((t) => ({ id: t.id, title: t.title })),
      };

      const prompt = `Traduce de forma natural, ejecutiva y fiel el siguiente objeto JSON de una bitácora de reunión al idioma: ${targetLanguageLabel || targetLanguage} (código: ${targetLanguage}).
Reglas estrictas:
- Mantén todos los campos "id" exactamente iguales sin modificarlos.
- Mantén la misma cantidad de elementos en cada arreglo.
- Conserva nombres propios de personas, empresas y siglas técnicas estándar.
- No agregues emoticones ni comentarios adicionales.

Contenido JSON a traducir:
${JSON.stringify(payloadToTranslate)}`;

      const response = await generateStructuredWithFailover({
        contents: prompt,
        systemInstruction:
          'Eres un traductor corporativo profesional especializado en actas de reuniones y documentación técnica. Devuelves únicamente JSON válido siguiendo el esquema exacto.',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            executiveSummary: { type: Type.STRING },
            entries: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  text: { type: Type.STRING },
                },
                required: ['id', 'text'],
              },
            },
            keyPoints: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  topic: { type: Type.STRING },
                  summary: { type: Type.STRING },
                },
                required: ['id', 'topic', 'summary'],
              },
            },
            decisions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            tasks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  title: { type: Type.STRING },
                },
                required: ['id', 'title'],
              },
            },
          },
          required: ['title', 'executiveSummary', 'entries', 'keyPoints', 'decisions', 'tasks'],
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json({
        ...parsed,
        targetLanguage,
        targetLanguageLabel: targetLanguageLabel || targetLanguage,
        translatedAt: new Date().toISOString(),
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      return res.status(status).json({ error: message });
    }
  });

  // 3. Transcribe Pre-recorded Audio File using gemini-3.5-transcribe
  app.post('/api/transcribe-audio', async (req, res) => {
    try {
      const { audioBase64, mimeType } = req.body as {
        audioBase64?: string;
        mimeType?: string;
      };

      if (!audioBase64 || !mimeType) {
        return res.status(400).json({ error: 'Archivo de audio inválido o vacío.' });
      }

      const audioPart = {
        inlineData: {
          mimeType,
          data: audioBase64,
        },
      };

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: {
            parts: [
              audioPart,
              {
                text: 'Transcribe este audio de reunión de manera fiel en su idioma original, con puntuación clara y separando párrafos por cambios de idea o hablante cuando sea perceptible.',
              },
            ],
          },
        })
      );

      return res.json({ transcript: (response.text ?? '').trim() });
    } catch (err) {
      const { status, message } = formatApiError(err);
      return res.status(status).json({ error: message });
    }
  });

  // Serve Vite middleware in dev or static dist in production
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = http.createServer(app);

  // WebSocket Server for Real-Time Live Transcription (gemini-3.5-transcribe-live)
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const urlPath = request.url?.split('?')[0];
    if (urlPath === '/ws/transcribe') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on('connection', async (clientWs: WebSocket, req) => {
    let session: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    const urlObj = new URL(req.url || '/ws/transcribe', `http://localhost:${PORT}`);
    const langParam = urlObj.searchParams.get('lang') || '';
    const languageCodes = langParam && langParam !== 'auto' ? [langParam] : [];

    try {
      session = await liveAi.live.connect({
        model: 'gemini-3.5-transcribe-live',
        config: {
          responseModalities: [Modality.TEXT],
          inputAudioTranscription: {
            languageCodes,
          },
        },
        callbacks: {
          onopen: () => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ type: 'ready' }));
            }
          },
          onmessage: (message: LiveServerMessage) => {
            if (clientWs.readyState !== WebSocket.OPEN) return;
            const content = message.serverContent;
            if (content?.interimInputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  type: 'interim',
                  text: content.interimInputTranscription.text,
                })
              );
            }
            if (content?.inputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  type: 'final',
                  text: content.inputTranscription.text,
                })
              );
            }
          },
          onerror: (err: unknown) => {
            if (clientWs.readyState === WebSocket.OPEN) {
              const msg = err instanceof Error ? err.message : 'Error en la transmisión de audio en vivo.';
              clientWs.send(JSON.stringify({ type: 'error', message: msg }));
            }
          },
          onclose: () => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ type: 'closed' }));
            }
          },
        },
      });
    } catch (err) {
      const { message } = formatApiError(err);
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ type: 'error', message }));
        clientWs.close();
      }
      return;
    }

    clientWs.on('message', (raw) => {
      if (!session) return;
      try {
        const parsed = JSON.parse(raw.toString()) as { audio?: string };
        if (parsed.audio) {
          session.sendRealtimeInput({
            audio: {
              data: parsed.audio,
              mimeType: 'audio/pcm;rate=16000',
            },
          });
        }
      } catch {
        // Ignore malformed audio frames
      }
    });

    clientWs.on('close', () => {
      if (session) {
        try {
          session.close();
        } catch {
          // Ignore close error
        }
        session = null;
      }
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Bitácora server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
