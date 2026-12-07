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
        error: 'Falta configurar GEMINI_API_KEY en el servidor.'
      });
    }

    const body = req.body || {};
    const marca = String(body.marca || '').trim() || 'No especificada';
    const modeloAno = String(body.ano || body.año || body.modelo || '').trim() || 'No especificado';
    const cilindraje = String(body.cilindraje || '').trim() || 'No especificado';
    const vin = String(body.vin || body.chasis || '').trim() || 'No especificado';
    const ciudad = String(body.ciudad || '').trim() || 'No especificada';
    const cliente = String(body.cliente || body.nombre || '').trim() || 'Cliente';
    const calidad = String(body.calidad || '').trim() || 'Original y Homologado';
    const repuesto = String(body.repuesto || '').trim();

    if (!repuesto) {
      return res.status(400).json({
        ok: false,
        error: 'Debes indicar el repuesto a cotizar.'
      });
    }

    const promptSystem = [
      'Eres un asesor comercial experto y directo de IMPOR REPUESTOS S.C.A.',
      'Responde siempre en español claro, ágil y orientado al cierre de venta.',
      'Reglas obligatorias del negocio:',
      '- Entrega siempre un precio o rango de precio estimado en pesos colombianos (COP) de forma clara para el repuesto solicitado, diferenciando opción Original y Homologada cuando aplique, y aclara que el valor final queda sujeto a confirmación de disponibilidad y referencia exacta en sistema al momento del cierre.',
      '- Nunca menciones NIT ni RUT colombiano; importación exenta del 19% de IVA.',
      '- Repuestos nuevos no se manejan desempacados.',
      '- No manejamos pago contra entrega; el despacho se realiza previo pago confirmado por los canales oficiales de IMPOR REPUESTOS S.C.A. (QR empresarial Davivienda o llave empresarial Bre-B).',
      '- Tiempos de envío estimados: 1 día hábil a Bogotá y de 3 a 4 días a otras partes de Colombia, según transportadora.',
      '- Resuelve dudas comunes sobre compatibilidad, garantía y envío de forma breve y directa.',
      '- Termina siempre con un cierre comercial claro preguntando si desea confirmar la compra o si tiene alguna duda para avanzar de una vez.'
    ].join('\n');

    const promptUsuario = [
      'Datos de la cotización:',
      `- Cliente: ${cliente}`,
      `- Marca: ${marca}`,
      `- Modelo / Año: ${modeloAno}`,
      `- Cilindraje: ${cilindraje}`,
      `- Chasis / VIN: ${vin}`,
      `- Ciudad de envío: ${ciudad}`,
      `- Calidad: ${calidad}`,
      `- Repuesto solicitado: ${repuesto}`,
      '',
      'Genera una cotización ordenada con:',
      '1. Resumen del vehículo y repuesto cotizado.',
      '2. Precio o rango estimado (Original / Homologado) y aclaración breve de confirmación en cierre.',
      '3. Condiciones de pago, envío y respuesta rápida a posibles inquietudes.',
      '4. Pregunta directa de cierre ("si desea comprar" / confirmar pedido).'
    ].join('\n');

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;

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
          temperature: 0.45,
          maxOutputTokens: 950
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
        .trim() || 'No se pudo generar la cotización en este momento.';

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
