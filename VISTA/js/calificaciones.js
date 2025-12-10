let alumnosDelGrupo = [];
let calificacionesGuardadas = [];
const BASE_URL = window.location.protocol + '//' + window.location.hostname + ':3000';

// Función para dibujar la tabla Aesthetic
function generateGradeGrid(numeroUnidades) {
    if (!numeroUnidades || numeroUnidades <= 0 || alumnosDelGrupo.length === 0) return;

    const alumnosContainer = document.getElementById('alumnos-calificaciones');
    
    let htmlContent = `
        <div style="overflow-x: auto; background: white; border-radius: 12px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1); padding: 10px; border: 1px solid #e2e8f0;">
            <table class="aesthetic-table" style="width: 100%; border-collapse: separate;">
                <thead>
                    <tr>
                        <th style="min-width: 200px;">Alumno</th>
                        ${Array.from({ length: numeroUnidades }).map((_, index) => 
                            `<th style="text-align: center;">U${index + 1}</th>`
                        ).join('')}
                    </tr>
                </thead>
                <tbody>
                    ${alumnosDelGrupo.map(alumno => `
                        <tr>
                            <td style="font-weight: 500; color: #334155;">
                                ${alumno.apellidoPaterno} ${alumno.apellidoMaterno}, ${alumno.nombre}
                            </td>
                            ${Array.from({ length: numeroUnidades }).map((_, index) => {
                                const calificacion = calificacionesGuardadas.find(c => c.alumno_id === alumno.id && c.unidad === (index + 1));
                                const valor = calificacion ? calificacion.calificacion : '';
                                
                                return `
                                <td style="text-align: center;">
                                    <input type="number" 
                                           name="calificacion_${alumno.id}_${index + 1}" 
                                           data-unidad="${index + 1}" 
                                           min="0" max="100" step="0.1" 
                                           value="${valor}" 
                                           class="input-calif-aesthetic"
                                           placeholder="-"
                                           style="width: 60px; padding: 8px; text-align: center; border: 1px solid transparent; border-radius: 8px; background: transparent; font-weight: 600; transition: 0.2s;"
                                           onfocus="this.style.background='white'; this.style.borderColor='#6366f1'; this.style.boxShadow='0 0 0 3px #e0e7ff';"
                                           onblur="if(this.value=='') { this.style.background='transparent'; this.style.borderColor='transparent'; this.style.boxShadow='none'; } else { this.style.background='#f8fafc'; this.style.borderColor='#e2e8f0'; }"
                                    >
                                </td>`;
                            }).join('')}
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
    alumnosContainer.innerHTML = htmlContent;
}

document.addEventListener('DOMContentLoaded', async () => {
    const token = localStorage.getItem('token');
    const urlParams = new URLSearchParams(window.location.search);
    const grupoId = parseInt(urlParams.get('grupoId'));

    if (!token || !grupoId) {
        window.location.href = `${BASE_URL}/login.html`;
        return;
    }

    try {
        const dashboardResponse = await fetch(`${BASE_URL}/api/dashboard`, {
            method: 'GET',
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (dashboardResponse.ok) {
            const data = await dashboardResponse.json();
            const grupo = data.grupos.find(g => g.id === grupoId);
            
            if (grupo) {
                document.getElementById('nombre-grupo-calificaciones').textContent = `Notas: ${grupo.nombre}`;
                alumnosDelGrupo = grupo.alumnos;
                
                const calificacionesResponse = await fetch(`${BASE_URL}/api/calificaciones/${grupoId}`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                calificacionesGuardadas = await calificacionesResponse.json();

                // Lógica de Autocarga: Si es nuevo pone 3, si no, usa lo guardado
                let unidadesParaMostrar = 3;
                if (calificacionesGuardadas.length > 0) {
                    const maxGuardadas = Math.max(...calificacionesGuardadas.map(c => c.unidad));
                    if (maxGuardadas > 0) unidadesParaMostrar = maxGuardadas;
                }
                
                document.getElementById('numero-unidades').value = unidadesParaMostrar;
                generateGradeGrid(unidadesParaMostrar);

            } else {
                console.error('Grupo no encontrado.');
            }
        } else {
             localStorage.removeItem('token');
             window.location.href = 'login.html';
        }
    } catch (error) {
        console.error('Error:', error);
    }
});

document.getElementById('generar-unidades-btn').addEventListener('click', () => {
    const numeroUnidades = parseInt(document.getElementById('numero-unidades').value);
    generateGradeGrid(numeroUnidades);
});

document.getElementById('formulario-calificaciones').addEventListener('submit', async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    const urlParams = new URLSearchParams(window.location.search);
    const grupoId = parseInt(urlParams.get('grupoId'));
    const mensajeDiv = document.getElementById('mensaje-calificaciones');

    const calificaciones = [];
    document.querySelectorAll('input[name^="calificacion_"]').forEach(input => {
        if (input.value !== '') {
            const parts = input.name.split('_');
            calificaciones.push({
                alumno_id: parseInt(parts[1]),
                grupo_id: grupoId,
                unidad: parseInt(parts[2]),
                calificacion: parseFloat(input.value)
            });
        }
    });

    try {
        const response = await fetch(`${BASE_URL}/api/calificaciones`, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json', 
                'Authorization': `Bearer ${token}` 
            },
            body: JSON.stringify(calificaciones)
        });

        if (response.ok) {
            mensajeDiv.textContent = '¡Notas guardadas!';
            mensajeDiv.className = 'mensaje green';
            mensajeDiv.style.display = 'block';
        } else {
            mensajeDiv.textContent = 'Error al guardar.';
            mensajeDiv.className = 'mensaje red';
            mensajeDiv.style.display = 'block';
        }
    } catch (error) {
        mensajeDiv.textContent = 'Error de conexión.';
        mensajeDiv.className = 'mensaje red';
        mensajeDiv.style.display = 'block';
    }
});

// Botón de Promedio
document.getElementById('calcular-promedio-btn').addEventListener('click', async () => {
    const token = localStorage.getItem('token');
    const urlParams = new URLSearchParams(window.location.search);
    const grupoId = parseInt(urlParams.get('grupoId'));
    const divPromedios = document.getElementById('promedio-final-resultados');

    try {
        const res = await fetch(`${BASE_URL}/api/promedio-final/${grupoId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await res.json();
        
        let html = `<h3 style="margin-bottom:10px;">Promedios Finales</h3><ul style="list-style:none; padding:0;">`;
        data.forEach(d => {
            const prom = parseFloat(d.promedio_final).toFixed(1);
            const color = prom >= 60 ? '#10b981' : '#ef4444'; // Verde o Rojo
            html += `<li style="margin-bottom: 8px; padding: 8px; background: white; border-radius: 8px; border: 1px solid #f1f5f9; display: flex; justify-content: space-between;">
                <span>${d.apellidoPaterno} ${d.nombre}</span>
                <strong style="color:${color};">${prom}</strong>
            </li>`;
        });
        html += `</ul>`;
        divPromedios.innerHTML = html;
    } catch(e) { console.error(e); }
});

document.getElementById('cerrarSesion').addEventListener('click', () => {
    localStorage.removeItem('token');
    window.location.href = 'login.html';
});