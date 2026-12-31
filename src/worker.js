export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/chat') {
      if (request.method !== 'POST') {
        return Response.json({ error: 'Usa POST en /api/chat' }, { status: 405 });
      }

      try {
        if (!env.GEMINI_API_KEY) {
          return Response.json(
            { reply: 'Falta configurar GEMINI_API_KEY en el Worker.' },
            { status: 500 }
          );
        }

        const { message = '', catalog = [] } = await request.json();
        const cleanMsg = String(message).slice(0, 800).trim();
        if (!cleanMsg) {
          return Response.json({ reply: 'Escribe una duda sobre juegos o funciones de GAME WORLD.' });
        }

        const gamesList = Array.isArray(catalog)
          ? catalog.slice(0, 40).map((x) => String(x).slice(0, 100)).join(', ')
          : '';

        const systemInstruction = [
          'Eres el asistente de GAME WORLD.',
          'Responde SOLO sobre juegos, ports, emuladores, requisitos, instalación y funciones de la página.',
          'Si preguntan algo fuera de ese tema, responde exactamente: Solo puedo ayudar con juegos y funciones de GAME WORLD.',
          gamesList ? `Catálogo actual (referencia): ${gamesList}` : '',
        ]
          .filter(Boolean)
          .join('\n');

        const apiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemInstruction }] },
              contents: [{ role: 'user', parts: [{ text: cleanMsg }] }],
            }),
          }
        );

        const data = await apiRes.json();
        if (!apiRes.ok) {
          const apiMsg = data?.error?.message || `Error ${apiRes.status} de Gemini`;
          return Response.json({ reply: apiMsg }, { status: apiRes.status });
        }

        const reply =
          data?.candidates?.[0]?.content?.parts?.[0]?.text ||
          'Solo puedo ayudar con juegos y funciones de GAME WORLD.';

        return Response.json({ reply });
      } catch {
        return Response.json(
          { reply: 'No se pudo consultar al asistente en este momento.' },
          { status: 500 }
        );
      }
    }

    return env.ASSETS.fetch(request);
  },
};
