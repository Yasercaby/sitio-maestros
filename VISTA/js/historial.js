document.addEventListener('DOMContentLoaded', async () => {
    const token = localStorage.getItem('token');
    const BASE_URL = window.location.protocol + '//' + window.location.hostname + ':3000';

    if (!token) {
        window.location.href = 'login.html';
        return;
    }

    const urlParams = new URLSearchParams(window.location.search);
    const grupoId = urlParams.get('grupoId');
    const mensajeDiv = document.getElementById('mensaje-historial');
    const tablaContainer = document.getElementById('historial-tabla');

    // Recuperar nombre del grupo (cosmético)
    const nombreGrupo = localStorage.getItem('grupoSeleccionadoNombre');
    if (nombreGrupo) {
        document.getElementById('nombre-grupo-historial').textContent = `Historial: ${nombreGrupo}`;
    }

    if (!grupoId) {
        tablaContainer.innerHTML = '';
        mensajeDiv.textContent = 'Error: ID de grupo no encontrado.';
        mensajeDiv.className = 'mensaje red';
        mensajeDiv.style.display = 'block';
        return;
    }

    try {
        const response = await fetch(`${BASE_URL}/api/historial/${grupoId}`, {
            method: 'GET',
            headers: { 'Authorization': `Bearer ${token}` }
        });

        // Limpiar mensaje de carga
        tablaContainer.innerHTML = '';

        if (response.ok) {
            const historial = await response.json();
            
            if (historial.length > 0) {
                mostrarHistorial(historial);
            } else {
                tablaContainer.innerHTML = `
                    <div style="text-align: center; padding: 40px; color: #64748b;">
                        <div style="font-size: 3rem; margin-bottom: 10px;">📅</div>
                        <p>No se ha tomado asistencia en este grupo todavía.</p>
                        <a href="asistencia.html?grupoId=${grupoId}" class="button btn-primario" style="width: auto; margin-top: 10px;">Ir a Pasar Lista</a>
                    </div>
                `;
            }
        } else {
            throw new Error('El servidor respondió con error.');
        }
    } catch (error) {
        console.error(error);
        tablaContainer.innerHTML = ''; 
        mensajeDiv.textContent = 'No se pudo cargar el historial. Intenta recargar la página.';
        mensajeDiv.className = 'mensaje red';
        mensajeDiv.style.display = 'block';
    }
});

const mostrarHistorial = (historial) => {
    const tablaContainer = document.getElementById('historial-tabla');
    
    // 1. Extraer Fechas únicas y ordenarlas (Más reciente primero)
    const fechas = [...new Set(historial.map(item => item.fecha))].sort((a, b) => new Date(b) - new Date(a));
    
    // 2. Extraer Alumnos únicos
    const alumnosMap = new Map();
    historial.forEach(item => {
        // Clave única: ID del alumno (más seguro que el nombre)
        // Pero necesitamos agrupar visualmente, usaremos Nombre + Apellidos
        const nombreCompleto = `${item.apellidoPaterno} ${item.apellidoMaterno}, ${item.alumno_nombre}`;
        if (!alumnosMap.has(nombreCompleto)) {
            alumnosMap.set(nombreCompleto, { 
                nombre: nombreCompleto, 
                inicial: item.apellidoPaterno ? item.apellidoPaterno[0] : item.alumno_nombre[0]
            });
        }
    });
    // Ordenar alumnos alfabéticamente
    const alumnos = Array.from(alumnosMap.values()).sort((a, b) => a.nombre.localeCompare(b.nombre));

    // 3. Construir la tabla HTML
    let tablaHTML = `
        <div style="overflow-x: auto; background: white; border-radius: 12px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1); border: 1px solid #e2e8f0;">
            <table class="aesthetic-table" style="width: 100%; border-collapse: separate;">
                <thead>
                    <tr>
                        <th style="background: #f8fafc; position: sticky; left: 0; z-index: 10; min-width: 200px; border-right: 1px solid #e2e8f0;">Alumno</th>
                        ${fechas.map(fecha => {
                            const dateObj = new Date(fecha + 'T00:00:00'); // Forzar zona horaria local
                            const dia = dateObj.toLocaleDateString('es-ES', {day: 'numeric', month: 'short'});
                            return `<th style="text-align: center; min-width: 80px;">${dia}</th>`;
                        }).join('')}
                    </tr>
                </thead>
                <tbody>
                    ${alumnos.map((alumno) => `
                        <tr>
                            <td style="background: #fff; position: sticky; left: 0; z-index: 5; border-right: 1px solid #f1f5f9; font-weight: 500;">
                                <span style="color: #6366f1; font-weight:bold; margin-right:8px;">${alumno.inicial}</span>
                                ${alumno.nombre}
                            </td>
                            ${fechas.map(fecha => {
                                const registro = historial.find(item => 
                                    `${item.apellidoPaterno} ${item.apellidoMaterno}, ${item.alumno_nombre}` === alumno.nombre && 
                                    item.fecha === fecha
                                );
                                
                                let contenido = '<span style="color: #cbd5e1; font-size: 1.2em;">·</span>';
                                
                                if (registro) {
                                    if (registro.presente == 1) 
                                        contenido = `<span title="Presente" style="color:#10b981; font-size:1.2em;">●</span>`;
                                    else if (registro.presente == 2) 
                                        contenido = `<span title="Retardo" style="color:#f59e0b; font-size:1.2em;">●</span>`;
                                    else 
                                        contenido = `<span title="Falta" style="color:#ef4444; font-size:1.2em;">●</span>`;
                                    
                                    // Añadir ID para editar
                                    contenido += `<span style="display:none;" class="data-id">${registro.asistencia_id}</span>`;
                                }
                                
                                // Celda clicable para editar
                                return `<td style="text-align: center; cursor: pointer;" 
                                            onclick="abrirModalEdicion('${registro ? registro.asistencia_id : ''}', '${registro ? registro.presente : ''}', '${registro ? (registro.justificante || '') : ''}')"
                                            class="celda-asistencia">
                                            ${contenido}
                                        </td>`;
                            }).join('')}
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>

        <div id="modal-editar" class="modal-backdrop" style="display: none;">
            <div class="modal-content">
                <span class="close-modal" onclick="cerrarModal()">&times;</span>
                <h3 style="margin-top:0;">Editar Asistencia</h3>
                <p style="font-size: 0.9rem; color: #666; margin-bottom: 15px;">Modifica el estado de asistencia para este registro.</p>
                
                <form id="editar-form">
                    <input type="hidden" id="edit-id">
                    
                    <label>Estado:</label>
                    <select id="edit-estado" style="width:100%; margin-bottom:15px;">
                        <option value="1">✅ Presente</option>
                        <option value="2">⚠️ Retardo</option>
                        <option value="0">❌ Falta</option>
                    </select>

                    <label>Justificante (Opcional):</label>
                    <input type="text" id="edit-justificante" placeholder="Ej. Receta médica" style="width:100%; margin-bottom:20px;">

                    <div style="display: flex; gap: 10px;">
                        <button type="button" class="button btn-secundario" onclick="cerrarModal()">Cancelar</button>
                        <button type="submit" class="button btn-primario">Guardar Cambios</button>
                    </div>
                </form>
            </div>
        </div>
    `;
    tablaContainer.innerHTML = tablaHTML;
};

// --- Funciones Globales para el Modal ---
window.abrirModalEdicion = (id, presente, justificante) => {
    if (!id || id === 'undefined') return; // No hacer nada si la celda está vacía
    
    document.getElementById('edit-id').value = id;
    document.getElementById('edit-estado').value = presente;
    document.getElementById('edit-justificante').value = justificante;
    
    const modal = document.getElementById('modal-editar');
    modal.style.display = 'flex';
    modal.classList.add('show');
};

window.cerrarModal = () => {
    const modal = document.getElementById('modal-editar');
    modal.style.display = 'none';
    modal.classList.remove('show');
};

// --- Lógica de Guardado ---
document.addEventListener('submit', async (e) => {
    if (e.target.id === 'editar-form') {
        e.preventDefault();
        
        const id = document.getElementById('edit-id').value;
        const nuevoEstado = document.getElementById('edit-estado').value;
        const nuevoJust = document.getElementById('edit-justificante').value;
        const token = localStorage.getItem('token');
        const BASE_URL = window.location.protocol + '//' + window.location.hostname + ':3000';

        try {
            const res = await fetch(`${BASE_URL}/api/asistencia/${id}`, {
                method: 'PUT',
                headers: { 
                    'Content-Type': 'application/json', 
                    'Authorization': `Bearer ${token}` 
                },
                body: JSON.stringify({ presente: parseInt(nuevoEstado), justificante: nuevoJust })
            });

            if (res.ok) {
                cerrarModal();
                location.reload(); // Recargar para ver los cambios
            } else {
                alert('Error al guardar los cambios.');
            }
        } catch (error) {
            console.error(error);
            alert('Error de conexión.');
        }
    }
});

document.getElementById('cerrarSesion').addEventListener('click', (e) => {
    e.preventDefault();
    localStorage.removeItem('token');
    window.location.href = 'login.html';
});