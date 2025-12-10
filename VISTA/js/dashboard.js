document.addEventListener('DOMContentLoaded', async () => {
    const token = localStorage.getItem('token');
    // Verificar sesión
    if (!token) {
        window.location.href = '/login';
        return;
    }

    try {
        const response = await fetch('/api/dashboard', {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!response.ok) throw new Error('Error de sesión');

        const data = await response.json();
        mostrarGrupos(data.grupos);

    } catch (error) {
        console.error(error);
        localStorage.removeItem('token');
        window.location.href = '/login';
    }

    // --- 1. CREAR GRUPO (Con Horarios y Días) ---
    const crearGrupoForm = document.getElementById('crearGrupoForm');
    if (crearGrupoForm) {
        crearGrupoForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const nombre = document.getElementById('grupo-nombre').value;
            const hInicio = document.getElementById('horario-inicio').value;
            const hFin = document.getElementById('horario-fin').value;
            
            // Obtener días marcados (Lun, Mar, etc.)
            const diasChecked = Array.from(document.querySelectorAll('input[name="dias"]:checked')).map(cb => cb.value);
            const diasString = diasChecked.join(', ');

            try {
                const response = await fetch('/api/grupos', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                    body: JSON.stringify({ 
                        nombre, 
                        horarioInicio: hInicio, 
                        horarioFin: hFin, 
                        dias: diasString 
                    })
                });
                if (response.ok) location.reload();
                else alert('Error al crear grupo');
            } catch (error) { console.error(error); }
        });
    }

    // --- 2. AGREGAR ALUMNO (Con Matrícula) ---
    const agregarAlumnoForm = document.getElementById('agregarAlumnoForm');
    if (agregarAlumnoForm) {
        agregarAlumnoForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            // Capturar la matrícula nueva
            const matricula = document.getElementById('matricula-alumno').value;
            const nombre = document.getElementById('nombre-alumno').value;
            const apellidoPaterno = document.getElementById('apellido-paterno').value;
            const apellidoMaterno = document.getElementById('apellido-materno').value;
            const grupoId = document.getElementById('alumno-grupo-select').value;
            
            try {
                const response = await fetch('/api/alumnos', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                    body: JSON.stringify({ matricula, nombre, apellidoPaterno, apellidoMaterno, grupoId })
                });
                if (response.ok) location.reload();
                else alert('Error al agregar alumno');
            } catch (error) { console.error(error); }
        });
    }

    // --- 3. ELIMINAR GRUPO ---
    const gruposContainer = document.querySelector('.grupos-container');
    if (gruposContainer) {
        gruposContainer.addEventListener('click', async (e) => {
            const deleteButton = e.target.closest('.btn-peligro');
            if (deleteButton) { 
                const grupoId = deleteButton.dataset.id;
                if (confirm('¿Eliminar grupo y todos sus datos?')) {
                    await fetch(`/api/grupos/${grupoId}`, {
                        method: 'DELETE',
                        headers: { 'Authorization': `Bearer ${token}` }
                    });
                    location.reload();
                }
            }
        });
    }

    // Cerrar sesión
    const btnCerrar = document.getElementById('cerrarSesion');
    if(btnCerrar) {
        btnCerrar.addEventListener('click', () => {
            localStorage.removeItem('token');
            window.location.href = '/login';
        });
    }
});

// --- RENDERIZADO DE GRUPOS (Con Pin y Horario) ---
function mostrarGrupos(grupos) {
    const gruposContainer = document.querySelector('.grupos-container');
    const selectGrupo = document.getElementById('alumno-grupo-select');

    gruposContainer.innerHTML = '';
    if (selectGrupo) selectGrupo.innerHTML = '<option value="">Seleccione un grupo...</option>';

    if (!grupos || grupos.length === 0) {
        gruposContainer.innerHTML = '<p>No tienes grupos creados.</p>';
        return;
    }

    grupos.forEach(grupo => {
        // Formatear horario visualmente
        const horarioInfo = (grupo.dias && grupo.horario_inicio) 
            ? `<div style="font-size: 0.85rem; color: #475569; margin-top: 8px; background: #f1f5f9; padding: 6px; border-radius: 6px; display:inline-block;">
                 📅 ${grupo.dias} <br> ⏰ ${grupo.horario_inicio} - ${grupo.horario_fin}
               </div>`
            : '<div style="font-size: 0.8rem; color: #94a3b8; margin-top: 5px;">Sin horario asignado</div>';

        // Lógica del icono de Pin (Anclado)
        const pinIcon = grupo.is_pinned ? '📌' : '📍';
        const pinTitle = grupo.is_pinned ? 'Desanclar' : 'Anclar al inicio';
        const pinStyle = grupo.is_pinned ? 'color: #6366f1;' : 'color: #cbd5e1;'; // Azul si está anclado, gris si no

        const numAlumnos = grupo.alumnos ? grupo.alumnos.length : 0;

        const grupoCard = document.createElement('div');
        grupoCard.className = 'grupo-card';
        // Borde azul sutil si está anclado
        if (grupo.is_pinned) grupoCard.style.border = '2px solid #e0e7ff';

        grupoCard.innerHTML = `
            <div class="card-body">
                <div style="display:flex; justify-content:space-between; align-items:start;">
                    <h2 style="margin:0;">${grupo.nombre}</h2>
                    <button onclick="togglePin(${grupo.id}, ${grupo.is_pinned})" 
                            title="${pinTitle}"
                            style="background:none; border:none; cursor:pointer; font-size:1.4rem; transition:transform 0.2s; ${pinStyle}"
                            onmouseover="this.style.transform='scale(1.2)'" 
                            onmouseout="this.style.transform='scale(1)'">
                        ${pinIcon}
                    </button>
                </div>

                <div class="grupo-stats" style="margin-top:10px;">
                    <span>ID: ${grupo.id}</span>
                    <span>👤 ${numAlumnos} Alumnos</span>
                </div>
                ${horarioInfo}
            </div>
            <div class="card-footer">
                <a href="/asistencia?grupoId=${grupo.id}" class="btn-accion btn-primario">Pasar Lista</a>
                <a href="/historial?grupoId=${grupo.id}" class="btn-accion btn-secundario">Historial</a>
                <a href="/calificaciones?grupoId=${grupo.id}" class="btn-accion btn-secundario">Notas</a>
                <a href="/reporte-faltas?grupoId=${grupo.id}" class="btn-accion btn-secundario">Reportes</a>
                <a href="/gestion?grupoId=${grupo.id}" class="btn-accion btn-secundario">Gestionar</a>
                <button class="btn-accion btn-peligro" data-id="${grupo.id}">Eliminar</button>
            </div>
        `;
        gruposContainer.appendChild(grupoCard);

        // Llenar el select del formulario "Agregar Alumno"
        if (selectGrupo) {
            const option = document.createElement('option');
            option.value = grupo.id;
            option.textContent = grupo.nombre;
            selectGrupo.appendChild(option);
        }
    });
}

// Función Global para Anclar/Desanclar
window.togglePin = async (grupoId, estadoActual) => {
    const nuevoEstado = estadoActual ? 0 : 1; // Invertir estado
    const token = localStorage.getItem('token');
    
    try {
        const res = await fetch(`/api/grupos/${grupoId}/pin`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
            body: JSON.stringify({ is_pinned: nuevoEstado })
        });
        
        if (res.ok) location.reload(); // Recargar para reordenar
    } catch (e) {
        console.error(e);
    }
};