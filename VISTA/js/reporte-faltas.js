// --- ¡NUEVO! Variable global para guardar la instancia de la gráfica ---
let miGraficaAsistencia = null;

// --- ¡NUEVA! Función para dibujar la gráfica (con 3 rebanadas) ---
function dibujarGrafica(datosGrafica) {
    const ctx = document.getElementById('grafica-asistencia');
    if (!ctx) return; // Salir si no existe el canvas

    // 1. Procesar los datos que vienen del API
    // (Vienen como: [{presente: 0, total: 10}, {presente: 1, total: 90}, {presente: 2, total: 5}])
    const faltasData = datosGrafica.find(item => item.presente === 0);
    const asistenciasData = datosGrafica.find(item => item.presente === 1);
    const retardosData = datosGrafica.find(item => item.presente === 2); // ¡Nuevo!

    const totalFaltas = faltasData ? faltasData.total : 0;
    const totalAsistencias = asistenciasData ? asistenciasData.total : 0;
    const totalRetardos = retardosData ? retardosData.total : 0; // ¡Nuevo!

    // 2. Si ya existe una gráfica, destruirla
    if (miGraficaAsistencia) {
        miGraficaAsistencia.destroy();
    }

    // 3. Crear la nueva gráfica (ahora con 3 secciones)
    miGraficaAsistencia = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: [
                'Faltas',
                'Asistencias',
                'Retardos' // ¡Nuevo!
            ],
            datasets: [{
                label: 'Resumen de Asistencia',
                data: [totalFaltas, totalAsistencias, totalRetardos], // ¡Nuevo!
                backgroundColor: [
                    '#ef4444', // Rojo para Faltas
                    '#10b981', // Verde para Asistencias
                    '#f59e0b'  // Ámbar para Retardos
                ],
                borderColor: ['#FFFFFF', '#FFFFFF', '#FFFFFF'],
                borderWidth: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'top',
                }
            }
        }
    });
}


// --- Función (MODIFICADA) para cargar AMBOS reportes (tabla y gráfica) ---
const cargarReporte = async (rango) => {
    const mensajeReporte = document.getElementById('mensaje-reporte');
    const resultadosContainer = document.getElementById('resultados-container');
    const token = localStorage.getItem('token');
    const urlParams = new URLSearchParams(window.location.search);
    const grupoId = urlParams.get('grupoId');

    mensajeReporte.textContent = 'Cargando...';
    mensajeReporte.style.display = 'block';
    resultadosContainer.innerHTML = ''; // Limpiar resultados anteriores

    try {
        // 1. Definir las dos URLs que necesitamos
        const urlTabla = `/api/reporte-faltas?grupoId=${grupoId}&rango=${rango}`;
        const urlGrafica = `/api/reporte-asistencia-general?grupoId=${grupoId}&rango=${rango}`;
        const headers = { 'Authorization': `Bearer ${token}` };

        // 2. Ejecutar ambas peticiones al mismo tiempo
        const [resTabla, resGrafica] = await Promise.all([
            fetch(urlTabla, { headers }),
            fetch(urlGrafica, { headers })
        ]);

        if (!resTabla.ok || !resGrafica.ok) {
            throw new Error('Error al cargar los datos del reporte.');
        }

        // 3. Procesar ambas respuestas
        const faltas = await resTabla.json(); // Datos para la tabla
        const datosGrafica = await resGrafica.json(); // Datos para la gráfica

        // 4. Dibujar la tabla (¡MODIFICADO!)
        if (faltas.length === 0) {
            mensajeReporte.textContent = 'No se encontraron faltas ni retardos para este periodo.';
        } else {
            mensajeReporte.style.display = 'none'; // Ocultar mensaje
            mostrarTablaDeFaltas(faltas, rango); // ¡Llama a la nueva función de tabla!
        }
        
        // 5. Dibujar la gráfica
        dibujarGrafica(datosGrafica);

    } catch (error) {
        console.error('Error en fetch:', error);
        mensajeReporte.textContent = 'Error al cargar el reporte.';
        if (miGraficaAsistencia) miGraficaAsistencia.destroy(); // Limpiar gráfica si hay error
    }
};

// --- ¡NUEVA FUNCIÓN DE TABLA! (Reemplaza a la anterior 'mostrarTabla') ---
const mostrarTablaDeFaltas = (faltas, rango) => {
    const tabla = document.createElement('table');
    tabla.className = 'reporte-tabla';
    
    // Asignar color de encabezado
    let colorClass = '';
    switch (rango) {
        case '1-semana': colorClass = 'rango-semana'; break;
        case '1-mes': colorClass = 'rango-mes'; break;
        case '3-meses': colorClass = 'rango-3meses'; break;
        case '6-meses': colorClass = 'rango-6meses'; break;
        case '1-anio': colorClass = 'rango-anio'; break;
    }
    if (colorClass) {
        tabla.classList.add(colorClass); 
    }
    
    // --- ¡NUEVOS ENCABEZADOS DE TABLA! ---
    tabla.innerHTML = `
        <thead>
            <tr>
                <th>Alumno</th>
                <th>Faltas Directas</th>
                <th>Retardos</th>
                <th>Faltas (Calculado)</th>
            </tr>
        </thead>
        <tbody>
        </tbody>
    `;

    const tbody = tabla.querySelector('tbody');
    // La data ahora incluye: { nombre, apellidoPaterno, apellidoMaterno, faltas_directas, retardos, total_faltas }
    faltas.forEach(falta => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${falta.apellidoPaterno} ${falta.apellidoMaterno}, ${falta.nombre}</td>
            <td style="text-align: center;">${falta.faltas_directas}</td>
            <td style="text-align: center;">${falta.retardos}</td>
            <td style="text-align: center; font-weight: bold;">${falta.total_faltas}</td>
        `;
        tbody.appendChild(tr);
    });

    const resultadosContainer = document.getElementById('resultados-container');
    resultadosContainer.appendChild(tabla);
};

// --- Evento Principal (MODIFICADO) ---
document.addEventListener('DOMContentLoaded', () => {

    const token = localStorage.getItem('token');
    if (!token) {
        window.location.href = '/login';
        return;
    }

    const urlParams = new URLSearchParams(window.location.search);
    const grupoId = urlParams.get('grupoId');
    const mensajeReporte = document.getElementById('mensaje-reporte');

    if (!grupoId) {
        mensajeReporte.textContent = 'Error: No se especificó un ID de grupo.';
        return;
    }

    // --- Asignar eventos a los botones de filtro (SIN CAMBIOS) ---
    const todosLosBotones = document.querySelectorAll('.btn-filtro');
    
    todosLosBotones.forEach(button => {
        button.addEventListener('click', () => {
            todosLosBotones.forEach(btn => btn.classList.remove('active'));
            button.classList.add('active');
            
            const rango = button.dataset.rango;
            cargarReporte(rango); // Esta función ahora hace todo (tabla + gráfica)
        });
    });

    // Activar el primer botón ("1 Semana") por defecto al cargar la página
    if (todosLosBotones.length > 0) {
        todosLosBotones[0].click();
    }
});