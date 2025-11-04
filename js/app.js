/**
 * =================================================================================
 * CALCULADORA CON OPENAI Y LATEX
 * =================================================================================
 *
 * Este script convierte una página web simple en una calculadora que utiliza
 * la API de OpenAI para evaluar expresiones matemáticas.
 *
 * FUNCIONAMIENTO:
 * 1. Primero, obtiene la clave de API de OpenAI desde un servicio externo (MockAPI).
 * 2. El usuario introduce una operación matemática en un campo de texto.
 * 3. Al hacer clic en "Evaluar", el texto se envía al modelo GPT de OpenAI usando la clave obtenida.
 * 4. Se le dan instrucciones precisas al modelo para que actúe como una calculadora
 * y devuelva un objeto JSON con el resultado numérico y la expresión en formato LaTeX.
 * 5. El script recibe la respuesta, la procesa y muestra los resultados en la página.
 * 6. Utiliza la librería MathJax (asumida) para renderizar la expresión LaTeX.
 *
 * ADVERTENCIA DE SEGURIDAD:
 * Obtener la clave de un MockAPI PÚBLICO sigue siendo MUY INSEGURO.
 * La URL de MockAPI es pública y cualquiera puede visitarla para robar la clave.
 * La única solución segura es un backend privado.
 */

// --- SELECCIÓN DE ELEMENTOS DEL DOM ---
// Se obtienen referencias a todos los elementos HTML con los que el script interactuará.

/** @type {HTMLButtonElement} El botón que inicia la evaluación. */
const btnEvaluate = document.getElementById("btnEvaluate");

/** @type {HTMLButtonElement} El botón que limpia los campos. */
const btnClear = document.getElementById("btnClear");

/** @type {HTMLInputElement} El campo de texto donde el usuario escribe la operación. */
const operationInput = document.getElementById("operationInput");

/** @type {HTMLElement} El elemento para mostrar mensajes de estado (cargando, error, éxito). */
const statusMessage = document.getElementById("statusMessage");

/** @type {HTMLElement} El elemento donde se mostrará el resultado numérico final. */
const resultValue = document.getElementById("resultValue");

/** @type {HTMLElement} El elemento donde se renderizará la expresión en formato LaTeX. */
const resultLatex = document.getElementById("resultLatex");

// --- LÓGICA DE LA APLICACIÓN ---

/**
 * Event Listener para el botón "Evaluar".
 * Se activa cuando el usuario hace clic en él. Es una función asíncrona (`async`)
 * porque contiene una llamada a la API (`fetch`) que es una operación de red.
 */
btnEvaluate.addEventListener("click", async () => {
  // 1. OBTENER Y VALIDAR LA ENTRADA DEL USUARIO
  const operation = operationInput.value.trim(); // .trim() elimina espacios en blanco al inicio y final

  // Si el campo está vacío, muestra un error y detiene la ejecución.
  if (!operation) {
    statusMessage.textContent = "Escribe una operación primero.";
    statusMessage.classList.remove("text-muted"); // Quita clases de estilo neutral
    statusMessage.classList.add("text-danger"); // Añade clase de estilo para error (Bootstrap)
    return; // Termina la función aquí
  }

  // 2. ACTUALIZAR LA INTERFAZ A ESTADO DE "CARGANDO"
  statusMessage.textContent = "Iniciando evaluación..."; // Mensaje inicial
  statusMessage.classList.remove("text-danger", "text-success"); // Limpia clases de estado previo
  statusMessage.classList.add("text-muted"); // Clase para texto neutral/informativo

  // Muestra un mensaje de "Calculando..." en las áreas de resultado.
  resultValue.innerHTML = '<span class="text-muted">Calculando…</span>';
  resultLatex.innerHTML = '<span class="text-muted">Calculando…</span>';

  // 3. BLOQUE TRY...CATCH PARA MANEJAR ERRORES DE RED O DE LA API
  try {
    // ----------------------------------------------------------------------
    // PASO NUEVO: OBTENER LA API KEY DESDE MOCKAPI
    // ----------------------------------------------------------------------
    statusMessage.textContent = "Obteniendo clave de API...";
    const mockApiUrl = "https://690a3d541a446bb9cc21e6dc.mockapi.io/apiKeyOpenAI";
    const mockResponse = await fetch(mockApiUrl);

    if (!mockResponse.ok) {
      throw new Error(`Error HTTP al obtener la clave: ${mockResponse.status}`);
    }

    const mockData = await mockResponse.json();

    // MockAPI devuelve un ARRAY de objetos. Asumimos que la clave está en el primer objeto.
    if (!Array.isArray(mockData) || mockData.length === 0) {
      throw new Error("No se encontraron claves en la respuesta de MockAPI.");
    }

    // Extraemos la clave del primer objeto del array
    const OPENAI_API_KEY = mockData[0].apiKey;

    if (!OPENAI_API_KEY) {
      throw new Error("La respuesta de MockAPI no contenía el campo 'apiKey'.");
    }

    // ----------------------------------------------------------------------
    // PASO ANTERIOR: USAR LA CLAVE PARA LLAMAR A OPENAI
    // ----------------------------------------------------------------------
    statusMessage.textContent = "Consultando OpenAI..."; // Actualiza el estado

    // Inicia la llamada a la API de OpenAI usando fetch.
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST", // Método HTTP para enviar datos
      headers: {
        "Content-Type": "application/json", // Indica que enviamos datos en formato JSON
        Authorization: `Bearer ${OPENAI_API_KEY}`, // !! USA LA CLAVE OBTENIDA DE MOCKAPI !!
      },
      // El cuerpo (body) de la solicitud...
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [{
          role: "user",
          content: `
            Eres una calculadora matemática de alta precisión.
            Debes evaluar la siguiente operación.

            Reglas IMPORTANTES:
            - Responde ÚNICAMENTE con un objeto JSON válido. NO incluyas texto antes o después.
            - El JSON debe tener exactamente estos campos:
              {
                "resultado": number,
                "latex": string
              }
            - "resultado" es el valor numérico final de la operación.
            - "latex" es una cadena de texto con la expresión completa en formato LaTeX, incluyendo el resultado.
            - NO uses bloques de código markdown como \`\`\`json o \`\`\`.
            - NO escribas la palabra "json" en ningún lado.
            - Simplemente devuelve el objeto JSON puro.

            Operación a evaluar: ${operation}
          `
        }],
        temperature: 0,
        response_format: { type: "json_object" }
      }),
    });

    // 4. VERIFICAR LA RESPUESTA HTTP DE OPENAI
    if (!response.ok) {
      const errorText = await response.text();
      console.error("Error HTTP de OpenAI:", response.status, errorText);
      throw new Error(`Error HTTP de OpenAI ${response.status}`);
    }

    // 5. PROCESAR LA RESPUESTA EXITOSA DE OPENAI
    const data = await response.json();
    console.log("Respuesta completa de OpenAI:", data);

    let rawText = data.choices[0].message.content;

    if (!rawText) {
      throw new Error("No se encontró el texto de salida en la respuesta de OpenAI.");
    }

    console.log("Texto bruto de la IA:", rawText);

    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch (e) {
      console.error("La IA no devolvió un JSON válido. Contenido:", rawText);
      throw new Error("La respuesta de la IA no fue un JSON válido. Revisa la consola.");
    }

    const { resultado, latex } = parsed;

    if (resultado === undefined || typeof latex !== "string") {
      throw new Error(
        "El JSON no contiene los campos 'resultado' y 'latex' como se esperaba."
      );
    }

    // 6. MOSTRAR LOS RESULTADOS EN LA INTERFAZ
    resultValue.textContent = resultado;
    resultLatex.innerHTML = `$$${latex}$$`;

    if (window.MathJax?.typesetPromise) {
      window.MathJax.typesetPromise();
    }

    statusMessage.textContent = "Operación evaluada correctamente tras obtener la apiKey desde el recurso externo ✅";
    statusMessage.classList.remove("text-danger", "text-muted");
    statusMessage.classList.add("text-success");

  } catch (err) {
    // 7. MANEJO DE ERRORES (CATCH)
    // Este bloque capturará errores tanto del fetch a MockAPI como del fetch a OpenAI.
    console.error(err);
    statusMessage.textContent = `Error: ${err.message}`; // Muestra un mensaje de error más específico
    statusMessage.classList.remove("text-success", "text-muted");
    statusMessage.classList.add("text-danger");

    resultValue.innerHTML = '<span class="text-muted">Sin resultado por error…</span>';
    resultLatex.innerHTML = '<span class="text-muted">Sin resultado por error…</span>';
  }
});

/**
 * Event Listener para el botón "Limpiar".
 * Restablece la interfaz a su estado inicial.
 */
btnClear.addEventListener("click", () => {
  operationInput.value = ""; // Borra el texto del input
  statusMessage.textContent = ""; // Borra el mensaje de estado
  // Restablece los mensajes iniciales en las áreas de resultado.
  resultValue.innerHTML = '<span class="text-muted">Sin resultado aún…</span>';
  resultLatex.innerHTML = '<span class="text-muted">Sin resultado aún…</span>';
});