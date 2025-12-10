let grupoActualId = null;

document.addEventListener('DOMContentLoaded', async () => {
    const token = localStorage.getItem('token');
    const BASE_URL = window.location.protocol + '//' + window.location.hostname + ':3000';

    if (!token) {
        window.location.href = 'login.html';
        return;
    }

    const urlParams = new URLSearchParams(window.location.search);
    grupoActualId = urlParams.get('grupoId');
    
    // Validar ID
    if (!grupoActualId) return alert('ID de grupo no encontrado');

    try {
        // Cargar datos
        const [resDash, resPart] = await Promise.all([
            fetch(`${BASE_URL}/api/dashboard`, { headers: { 'Authorization': `Bearer ${token}` } }),
            fetch(`${BASE_URL}/api/participaciones/conteo/${grupoActualId}`, { headers: { 'Authorization': `Bearer ${token}` } })
        ]);

        if (resDash.ok && resPart.ok) {
            const data = await resDash.json();
            const participaciones = await resPart.json();
            
            const grupo = data.grupos.find(g => g.id === parseInt(grupoActualId));
            
            if (grupo) {
                document.getElementById('nombre-grupo-gestion').textContent = `Gestionar: ${grupo.nombre}`;
                
                // 1. Renderizar tarjetas limpias
                renderizarTarjetas(grupo.alumnos, participaciones);
                
                // 2. Llenar el Dropdown de "Zona de Peligro"
                llenarDropdownEliminar(grupo.alumnos);
            }
        }
    } catch (error) {
        console.error(error);
    }
});

// --- RENDERIZADO DE TARJETAS (LIMPIAS) ---
function renderizarTarjetas(alumnos, participaciones) {
    const container = document.getElementById('alumnos-gestion-lista');
    const partMap = {}; 
    participaciones.forEach(p => partMap[p.alumno_id] = p.total);

    if (!alumnos.length) {
        container.innerHTML = '<p style="text-align:center; padding:20px;">No hay alumnos.</p>';
        return;
    }

    container.innerHTML = alumnos.map(alumno => {
        const iniciales = (alumno.nombre[0] + (alumno.apellidoPaterno ? alumno.apellidoPaterno[0] : '')).toUpperCase();
        const total = partMap[alumno.id] || 0;

        return `
        <div style="
            display: flex; justify-content: space-between; align-items: center; 
            background: white; padding: 15px 20px; margin-bottom: 10px; 
            border-radius: 12px; border: 1px solid #f1f5f9; box-shadow: 0 2px 4px rgba(0,0,0,0.02);
        ">
            <div style="display: flex; align-items: center; gap: 15px;">
                <div style="
                    width: 40px; height: 40px; background: #e0e7ff; color: #4338ca; 
                    border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: bold;
                ">${iniciales}</div>
                <div>
                    <div style="font-weight: 600; color: #1e293b;">${alumno.apellidoPaterno} ${alumno.apellidoMaterno}, ${alumno.nombre}</div>
                </div>
            </div>

            <div style="display: flex; align-items: center; gap: 10px; background: #f8fafc; padding: 6px 12px; border-radius: 20px; border: 1px solid #e2e8f0;">
                <span style="font-size: 0.8rem; color: #64748b; font-weight: 600; text-transform: uppercase;">Parts:</span>
                <span style="font-size: 1.1rem; font-weight: 800; color: #6366f1; min-width: 20px; text-align: center;">${total}</span>
                
                <button onclick="sumarParticipacion(${alumno.id})" title="+1" style="
                    width: 28px; height: 28px; border-radius: 50%; border: none; 
                    background: #6366f1; color: white; cursor: pointer; display: flex; align-items: center; justify-content: center;
                    transition: transform 0.1s;
                " onmousedown="this.style.transform='scale(0.9)'" onmouseup="this.style.transform='scale(1)'">
                    +
                </button>

                <button onclick="abrirMiniventana(${alumno.id}, '${alumno.nombre}')" title="Ver/Editar" style="
                    width: 28px; height: 28px; border-radius: 50%; border: 1px solid #cbd5e1; 
                    background: white; color: #64748b; cursor: pointer; display: flex; align-items: center; justify-content: center;
                ">
                    👁️
                </button>
            </div>
        </div>
        `;
    }).join('');
}

// --- LLENAR DROPDOWN DE ELIMINAR ---
function llenarDropdownEliminar(alumnos) {
    const select = document.getElementById('select-alumno-eliminar');
    select.innerHTML = '<option value="">-- Seleccionar Alumno --</option>';
    
    alumnos.forEach(alum => {
        const option = document.createElement('option');
        option.value = alum.id;
        option.textContent = `${alum.apellidoPaterno} ${alum.apellidoMaterno}, ${alum.nombre}`;
        select.appendChild(option);
    });
}

// --- LÓGICA DE ELIMINAR (ZONA DE PELIGRO) ---
document.getElementById('form-eliminar-alumno').addEventListener('submit', async (e) => {
    e.preventDefault();
    const select = document.getElementById('select-alumno-eliminar');
    const alumnoId = select.value;
    const token = localStorage.getItem('token');
    const BASE_URL = window.location.protocol + '//' + window.location.hostname + ':3000';

    if (!alumnoId) return alert('Por favor, selecciona un alumno de la lista.');

    // Mensaje de confirmación
    const nombreAlumno = select.options[select.selectedIndex].text;
    if (confirm(`¿ESTÁS SEGURO?\n\nVas a eliminar a: ${nombreAlumno}\n\nEsta acción borrará TODAS sus calificaciones, asistencias y participaciones.\nNo se puede deshacer.`)) {
        try {
            const res = await fetch(`${BASE_URL}/api/alumnos/${alumnoId}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (res.ok) {
                alert('Alumno eliminado correctamente.');
                location.reload();
            } else {
                alert('Error al eliminar.');
            }
        } catch (error) {
            console.error(error);
            alert('Error de conexión.');
        }
    }
});

// --- LÓGICA DE PARTICIPACIONES ---
window.sumarParticipacion = async (alumnoId) => {
    const token = localStorage.getItem('token');
    const BASE_URL = window.location.protocol + '//' + window.location.hostname + ':3000';
    try {
        const res = await fetch(`${BASE_URL}/api/participaciones`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ alumnoId, grupoId: grupoActualId })
        });
        if (res.ok) location.reload();
    } catch (e) { console.error(e); }
};

// --- MINIVENTANA (MODAL) ---
window.abrirMiniventana = async (alumnoId, nombre) => {
    const token = localStorage.getItem('token');
    const BASE_URL = window.location.protocol + '//' + window.location.hostname + ':3000';
    
    // Inyectar HTML del modal si no existe
    let modal = document.getElementById('miniventana-part');
    if (!modal) {
        const modalHTML = `
        <div id="miniventana-part" style="
            position: fixed; top: 0; left: 0; width: 100%; height: 100%; 
            background: rgba(0,0,0,0.5); backdrop-filter: blur(2px); z-index: 1000;
            display: flex; justify-content: center; align-items: center;
        ">
            <div style="
                background: white; width: 320px; border-radius: 16px; 
                box-shadow: 0 10px 25px rgba(0,0,0,0.2); overflow: hidden;
                animation: popIn 0.2s ease-out;
            ">
                <div style="background: #6366f1; color: white; padding: 15px; font-weight: bold; display: flex; justify-content: space-between; align-items: center;">
                    <span id="mini-titulo">Participaciones</span>
                    <button onclick="cerrarMiniventana()" style="background:none; border:none; color:white; font-size:1.2rem; cursor:pointer;">&times;</button>
                </div>
                <div id="mini-lista" style="max-height: 250px; overflow-y: auto; padding: 0;">
                    <p style="padding: 20px; text-align: center;">Cargando...</p>
                </div>
                <div style="padding: 10px; background: #f8fafc; text-align: right; border-top: 1px solid #e2e8f0;">
                    <button onclick="cerrarMiniventana()" class="button btn-secundario" style="width: auto; padding: 6px 12px; font-size: 0.8rem;">Cerrar</button>
                </div>
            </div>
        </div>
        <style>@keyframes popIn { from {transform: scale(0.9); opacity: 0;} to {transform: scale(1); opacity: 1;} }</style>
        `;
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        modal = document.getElementById('miniventana-part');
    }

    modal.style.display = 'flex';
    document.getElementById('mini-titulo').textContent = nombre;
    const lista = document.getElementById('mini-lista');
    lista.innerHTML = '<p style="padding: 20px; text-align: center;">Cargando...</p>';

    try {
        const res = await fetch(`${BASE_URL}/api/participaciones/detalle/${alumnoId}/${grupoActualId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const datos = await res.json();

        if (datos.length === 0) {
            lista.innerHTML = '<p style="padding: 20px; text-align: center; color: #64748b;">Sin participaciones.</p>';
        } else {
            lista.innerHTML = datos.map(p => `
                <div style="
                    display: flex; justify-content: space-between; align-items: center; 
                    padding: 10px 15px; border-bottom: 1px solid #f1f5f9;
                ">
                    <span style="font-size: 0.9rem; color: #334155;">📅 ${p.fecha}</span>
                    <button onclick="borrarPart(${p.id}, ${alumnoId}, '${nombre}')" style="
                        border: none; background: #fee2e2; color: #991b1b; 
                        border-radius: 4px; padding: 4px 8px; cursor: pointer; font-size: 0.75rem;
                    ">Borrar</button>
                </div>
            `).join('');
        }
    } catch (e) { console.error(e); }
};

window.cerrarMiniventana = () => {
    const modal = document.getElementById('miniventana-part');
    if (modal) modal.style.display = 'none';
    location.reload(); // Recargar para actualizar el contador principal
};

window.borrarPart = async (id, alumnoId, nombre) => {
    const token = localStorage.getItem('token');
    const BASE_URL = window.location.protocol + '//' + window.location.hostname + ':3000';
    if (!confirm('¿Borrar esta participación?')) return;
    
    await fetch(`${BASE_URL}/api/participaciones/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
    });
    // Recargar la lista de la miniventana sin cerrar
    abrirMiniventana(alumnoId, nombre);
};

// Cerrar sesión
document.getElementById('cerrarSesion').addEventListener('click', () => {
    localStorage.removeItem('token');
    window.location.href = 'login.html';
});