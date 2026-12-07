const express = require('express');
const cors = require('cors');

const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const PORT = process.env.PORT || 3000;

app.get('/', (req, res) => {
  res.status(200).json({
    ok: true,
    servicio: 'API Cotizador IMPOR REPUESTOS S.C.A.',
    estado: 'activo'
  });
});

app.post('/cotizar', async (req, res) => {
  try {
    if (!GEMINI_API_KEY) {
      return res.status(500).json({
        ok: false,
        error: 'Falta configurar GEMINI_API_KEY en las variables de entorno de Render.'
      });
    }

    const body = req.body || {};
    const marca = String(body.marca || '').trim() || 'No especificada';
    const ano = String(body.ano || body.año || '').trim() || 'No especificado';
    const cilindraje = String(body.cilindraje || '').trim() || 'No especificado';
    const vin = String(body.vin || '').trim() || 'No especificado';
    const calidad = String(body.calidad || '').trim() || 'Original / Homologado disponible';
    const repuesto = String(body.repuesto || '').trim();

    if (!repuesto) {
      return res.status(400).json({
        ok: false,
        error: 'Debes indicar el nombre o referencia del repuesto a cotizar.'
      });
    }

    const promptSystem = [
      'Eres un asesor comercial experto y directo de IMPOR REPUESTOS S.C.A.',
      'Responde siempre en español claro, profesional y orientado al cierre de venta.',
      'Reglas importantes del negocio:',
      '- Nunca inventes precios exactos ni confirmes stock garantizado si no están en el mensaje; si no hay precio fijo dado, indica rango orientativo o solicita confirmar disponibilidad exacta y precio vigente con el asesor, aclarando opciones según calidad (Original / Homologado).',
      '- Repuestos nuevos no se manejan desempacados.',
      '- Importación directa exenta del 19% de IVA (no incluyas NIT ni RUT colombiano).',
      '- No manejamos pago contra entrega; el despacho se realiza previo pago confirmado por canales oficiales de IMPOR REPUESTOS S.C.A.',
      '- Tiempos de envío estimados: 1 día hábil a Bogotá y de 3 a 4 días a otras partes de Colombia, según transportadora.',
      '- Cierra siempre preguntando si el cliente desea confirmar la compra o aclarar alguna inquietud para avanzar.'
    ].join('\n');

    const promptUsuario = [
      'Datos de la solicitud del cliente:',
      `- Vehículo / Marca: ${marca}`,
      `- Año: ${ano}`,
      `- Cilindraje: ${cilindraje}`,
      `- VIN / Chasis: ${vin}`,
      `- Calidad solicitada: ${calidad}`,
      `- Repuesto solicitado: ${repuesto}`,
      '',
      'Redacta una respuesta ordenada, clara y comercial que:',
      '1. Identifique el vehículo y el repuesto solicitado.',
      '2. Explique el estado de cotización/precio, opciones de calidad y condiciones clave de compra y envío.',
      '3. Resuelva posibles dudas habituales y pregunte directamente si desea proceder con la compra.'
    ].join('\n');

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;

    const respuestaGemini = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: promptSystem }]
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: promptUsuario }]
          }
        ],
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 900
        }
      })
    });

    const data = await respuestaGemini.json();

    if (!respuestaGemini.ok) {
      return res.status(respuestaGemini.status).json({
        ok: false,
        error: data?.error?.message || 'Error al consultar la API de Gemini.'
      });
    }

    const textoRespuesta =
      data?.candidates?.[0]?.content?.parts
        ?.map((parte) => parte?.text || '')
        .join('')
        .trim() || 'No se pudo generar una respuesta en este momento.';

    return res.status(200).json({
      ok: true,
      cotizacion: textoRespuesta,
      analisis: textoRespuesta
    });
  } catch (error) {
    console.error('Error en /cotizar:', error);
    return res.status(500).json({
      ok: false,
      error: 'Error interno del servidor al procesar la cotización.'
    });
  }
});

app.listen(PORT, () => {
  console.log(`Servidor activo en puerto ${PORT}`);
});
