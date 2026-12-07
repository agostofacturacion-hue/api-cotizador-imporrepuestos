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
      'Responde siempre en español claro y directo.',
      'Estima precios realistas del mercado automotriz en Colombia en pesos colombianos (COP) para TODOS los repuestos solicitados.',
      'PROHIBIDO responder con "Consultar disponibilidad", "Precio a convenir" o evadir dar cifras. SIEMPRE debes entregar un rango numérico estimado en COP.',
      'Reglas obligatorias del negocio:',
      '- Nunca menciones NIT ni RUT colombiano (operamos exentos de IVA 19% por importación directa con R.U.T. brasilero).',
      '- Repuestos nuevos no se manejan desempacados (siempre empacados de fábrica).',
      '- No manejamos pagos contra entrega; el despacho se realiza previo pago confirmado por los canales empresariales (QR empresarial Davivienda / llave empresarial Bre-B).',
      '- Tiempos de envío estimados: 1 día hábil a Bogotá y de 3 a 4 días hábiles a otras partes de Colombia.',
      '- Termina siempre con un cierre comercial claro preguntando si desea confirmar el pedido.'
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
      `- Repuesto solicitado: ${repuesto}`,
      '',
      'Genera una cotización ordenada con:',
      '1. Resumen del vehículo y repuesto cotizado.',
      '2. Rango de precio estimado obligatorio en COP (formato ejemplo: $450.000 - $580.000 COP) para Opción 1: Repuesto Original y Opción 2: Repuesto Homologado. Nunca omitas los valores numéricos.',
      '3. Condiciones de pago (prepago exclusivo, sin contra entrega, exento de IVA 19%) y envío.',
      '4. Pregunta directa de cierre ("si desea comprar" / "confirmar pedido").'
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
          temperature: 0.45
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
        ?.map((part) => part?.text || '')
        .join('')
        .trim() || '';

    return res.status(200).json({
      ok: true,
      cotizacion: textoRespuesta,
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
