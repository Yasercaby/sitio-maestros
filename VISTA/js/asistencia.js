document.addEventListener('DOMContentLoaded', async () => {
    const token = localStorage.getItem('token');
    const BASE_URL = window.location.protocol + '//' + window.location.hostname + ':3000';
    
    if (!token) {
        window.location.href = `${BASE_URL}/login.html`;
        return;
    }

    const urlParams = new URLSearchParams(window.location.search);
    const grupoId = parseInt(urlParams.get('grupoId'));

    if (!grupoId) {
        document.getElementById('mensaje-asistencia').textContent = 'ID de grupo no encontrado.';
        return;
    }

    try {
        const response = await fetch(`${BASE_URL}/api/dashboard`, {
            method: 'GET',
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.ok) {
            const data = await response.json();
            // Lógica original segura: Buscar el grupo
            const grupo = data.grupos.find(g => g.id === grupoId);
            
            if (grupo) {
                // Llenar datos del encabezado
                document.getElementById('nombre-grupo').textContent = `Pase de Lista: ${grupo.nombre}`;
                
                const hoy = new Date();
                const opciones = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
                const fechaFormateada = hoy.toLocaleDateString('es-ES', opciones);
                document.getElementById('fecha-actual').textContent = fechaFormateada.charAt(0).toUpperCase() + fechaFormateada.slice(1);
                
                // --- AQUÍ ESTÁ EL DISEÑO AESTHETIC ---
                const alumnosLista = document.getElementById('alumnos-lista-asistencia');
                
                if (grupo.alumnos && grupo.alumnos.length > 0) {
                    alumnosLista.innerHTML = `
                        <div style="background: white; border-radius: 12px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1); overflow: hidden;">
                            <table class="aesthetic-table" style="width: 100%; border-collapse: collapse;">
                                <thead>
                                    <tr style="background: #f8fafc; border-bottom: 2px solid #e2e8f0;">
                                        <th style="padding: 15px; text-align: left; color: #64748b;">Estudiante</th>
                                        <th style="padding: 15px; text-align: right; color: #64748b;">Estado</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${grupo.alumnos.map((alumno, index) => `
                                        <tr style="border-bottom: 1px solid #f1f5f9;">
                                            <td style="padding: 15px; font-weight: 500; color: #334155;">
                                                <span style="color: #94a3b8; margin-right: 10px; font-size: 0.9em;">${index + 1}.</span> 
                                                ${alumno.apellidoPaterno} ${alumno.apellidoMaterno}, ${alumno.nombre}
                                            </td>
                                            <td style="padding: 15px; text-align: right;">
                                                <select name="asistencia" data-alumno-id="${alumno.id}" 
                                                    style="padding: 8px 12px; border-radius: 8px; border: 1px solid #cbd5e1; background-color: #fff; font-weight: 500; color: #1e293b; cursor: pointer;">
                                                    <option value="1">✅ Presente</option>
                                                    <option value="2">⚠️ Retardo</option>
                                                    <option value="0">❌ Falta</option>
                                                </select>
                                            </td>
                                        </tr>
                                    `).join('')}
                                </tbody>
                            </table>
                        </div>
                    `;
                } else {
                    alumnosLista.innerHTML = '<p style="padding: 20px; text-align: center; color: #64748b;">No hay alumnos en este grupo.</p>';
                }
                // --- FIN DISEÑO AESTHETIC ---

            } else {
                document.getElementById('mensaje-asistencia').textContent = 'Grupo no encontrado.';
            }
        } else {
            // Token invalido
            localStorage.removeItem('token');
            window.location.href = `${BASE_URL}/login.html`;
        }
    } catch (error) {
        document.getElementById('mensaje-asistencia').textContent = 'Error de conexión con el servidor.';
        console.error('Error:', error);
    }
});

// Lógica de Envío (POST) - Sin cambios, solo asegurando Bearer Token
document.getElementById('asistenciaForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    // Buscar los selects que acabamos de generar
    const selects = document.querySelectorAll('select[name="asistencia"]');
    
    if (selects.length === 0) {
        const msg = document.getElementById('mensaje-asistencia');
        msg.textContent = 'No hay alumnos para guardar.';
        msg.className = 'mensaje red';
        msg.style.display = 'block';
        return;
    }

    const asistencias = Array.from(selects).map(select => ({
        alumnoId: parseInt(select.getAttribute('data-alumno-id')),
        asistio: parseInt(select.value)
    }));

    const token = localStorage.getItem('token');
    const mensajeDiv = document.getElementById('mensaje-asistencia');
    const BASE_URL = window.location.protocol + '//' + window.location.hostname + ':3000';

    try {
        const response = await fetch(`${BASE_URL}/api/asistencia`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(asistencias)
        });

        const responseData = await response.json();
        mensajeDiv.style.display = 'block';
        
        if (response.ok) {
            mensajeDiv.textContent = '¡Asistencia guardada correctamente!';
            mensajeDiv.className = 'mensaje green';
            setTimeout(() => window.location.href = 'dashboard.html', 1500);
        } else {
            mensajeDiv.textContent = responseData.message || 'Error al guardar.';
            mensajeDiv.className = 'mensaje red';
        }
    } catch (error) {
        mensajeDiv.textContent = 'Error de conexión.';
        mensajeDiv.className = 'mensaje red';
        mensajeDiv.style.display = 'block';
    }
});

document.getElementById('cerrarSesion').addEventListener('click', (e) => {
    e.preventDefault();
    localStorage.removeItem('token');
    window.location.href = 'login.html';
});