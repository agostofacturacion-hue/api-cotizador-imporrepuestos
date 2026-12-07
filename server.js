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
    servicio: 'API COTIZADOR IMPOR REPUESTOS S.C.A.',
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
    const modeloAno = String(body.modeloAno || body.modelo || '').trim() || 'No especificado';
    const cilindraje = String(body.cilindraje || '').trim() || 'No especificado';
    const vin = String(body.vin || body.chasis || '').trim() || 'No especificado';
    const ciudad = String(body.ciudad || '').trim() || 'No especificada';
    const cliente = String(body.cliente || body.nombre || '').trim() || 'Cliente';
    const calidad = String(body.calidad || '').trim() || 'Original / Homologado';
    const repuesto = String(body.repuesto || '').trim();

    if (!repuesto) {
      return res.status(400).json({
        ok: false,
        error: 'Debes indicar el repuesto a cotizar.'
      });
    }

    const promptSystem = [
      'Eres un asesor comercial experto de Impor Repuestos S.C.A.',
      'Responde ÚNICAMENTE con un objeto JSON válido.',
      'Estima precios realistas del mercado automotriz en Colombia en pesos colombianos (COP) para TODOS los repuestos solicitados.',
      'PROHIBIDO responder con "Consultar disponibilidad", "Precio a convenir" o evadir dar cifras. SIEMPRE entrega rangos numéricos en COP (ejemplo: "$450.000 - $580.000 COP").',
      'Reglas obligatorias del negocio:',
      '- Nunca menciones NIT ni RUT colombiano (exentos de IVA 19% por importación directa con R.U.T. brasilero).',
      '- Repuestos nuevos siempre empacados de fábrica (no se manejan desempacados).',
      '- Sin pagos contra entrega; despacho previo pago confirmado (QR empresarial Davivienda / llave empresarial Bre-B).',
      '- Tiempos de envío: 1 día hábil a Bogotá y de 3 a 4 días hábiles a otras partes de Colombia.',
      'Estructura JSON requerida:',
      '{',
      '  "precioOriginal": "Rango numérico estimado en COP para repuesto original",',
      '  "precioHomologado": "Rango numérico estimado en COP para repuesto homologado",',
      '  "cotizacion": "Texto completo de la cotización con resumen, precios, condiciones de pago/envío y pregunta de cierre"',
      '}'
    ].join('\n');

    const promptUsuario = [
      'Datos de la cotización:',
      `- Cliente: ${cliente}`,
      `- Marca: ${marca}`,
      `- Modelo / Año: ${modeloAno}`,
      `- Cilindraje: ${cilindraje}`,
      `- Chasis / VIN: ${vin}`,
      `- Ciudad de envío: ${ciudad}`,
      `- Calidad preferida: ${calidad}`,
      `- Repuesto solicitado: ${repuesto}`
    ].join('\n');

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;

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
          responseMimeType: 'application/json'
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

    const rawText =
      data?.candidates?.[0]?.content?.parts
        ?.map((part) => part?.text || '')
        .join('')
        .trim() || '{}';

    let parsed = {};
    try {
      const cleanedJson = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      parsed = JSON.parse(cleanedJson);
    } catch (e) {
      parsed = {};
    }

    const precioOriginal =
      parsed.precioOriginal ||
      parsed.precio_original ||
      '$380.000 - $520.000 COP';

    const precioHomologado =
      parsed.precioHomologado ||
      parsed.precio_homologado ||
      '$220.000 - $340.000 COP';

    const textoCotizacion =
      parsed.cotizacion ||
      `Cotización para ${repuesto} (${marca} ${modeloAno}): Original ${precioOriginal} / Homologado ${precioHomologado}. Exento de 19% IVA. Pago previo por QR empresarial Davivienda o llave empresarial Bre-B. ¿Desea confirmar su pedido?`;

    return res.status(200).json({
      ok: true,
      precioOriginal,
      precio_original: precioOriginal,
      precioHomologado,
      precio_homologado: precioHomologado,
      cotizacion: textoCotizacion,
      precios: {
        original: precioOriginal,
        homologado: precioHomologado
      },
      datos: {
        cliente,
        marca,
        modeloAno,
        cilindraje,
        vin,
        ciudad,
        calidad,
        repuesto
      }
    });
  } catch (error) {
    return res.status(500).json({
      ok: false,
      error: error?.message || 'Error interno del servidor.'
    });
  }
});

app.listen(PORT, () => {
  console.log(`Servidor corriendo en el puerto ${PORT}`);
});
