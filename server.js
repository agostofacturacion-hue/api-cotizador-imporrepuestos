const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

app.get('/', (req, res) => {
  res.send('API Cotizador IMPOR REPUESTOS S.C.A. activa');
});

app.post('/cotizar', async (req, res) => {
  try {
    const { marca, ano, cilindraje, vin, calidad, repuesto } = req.body;

    if (!GEMINI_API_KEY) {
      return res.status(500).json({ error: 'Falta configurar GEMINI_API_KEY en Render.' });
    }

    const prompt = `Eres un asesor comercial experto en repuestos automotrices de IMPOR REPUESTOS S.C.A.
Un cliente solicita cotizar el siguiente repuesto:
- Vehículo: ${marca}
- Año: ${ano}
- Cilindraje/Motor: ${cilindraje}
- VIN/Chasis: ${vin || 'No especificado'}
- Calidad preferida: ${calidad}
- Repuesto solicitado: ${repuesto}

Responde de forma breve, directa y profesional en español (máximo 4 líneas):
1. Identifica técnicamente el repuesto y su función o posibles variantes/números de parte comunes para ese vehículo.
2. Confirma que en IMPOR REPUESTOS S.C.A. manejamos importación directa exenta del 19% de IVA (importación con R.U.T. brasilero) y que para darle el precio exacto y disponibilidad en bodega debe continuar al botón de WhatsApp.`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }]
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(500).json({ error: data.error?.message || 'Error consultando Gemini' });
    }

    const analisis = data.candidates?.[0]?.content?.parts?.[0]?.text || 'Solicitud procesada correctamente.';
    res.json({ analisis });
  } catch (err) {
    res.status(500).json({ error: 'Error interno del servidor: ' + err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor activo en puerto ${PORT}`);
});
