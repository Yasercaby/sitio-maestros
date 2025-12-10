document.addEventListener('DOMContentLoaded', () => {
    const select = document.getElementById('select-consulta');
    const fechaContainer = document.getElementById('input-fecha-container');
    const busquedaContainer = document.getElementById('input-busqueda-container');
    const btnConsultar = document.getElementById('btn-consultar');
    const resultadoDiv = document.getElementById('resultado-consulta');
    
    // 1. Mostrar inputs según selección
    if (select) {
        select.addEventListener('change', () => {
            fechaContainer.style.display = 'none';
            busquedaContainer.style.display = 'none';
            resultadoDiv.style.display = 'none';

            if (select.value === 'resumen_dia') {
                fechaContainer.style.display = 'block';
            } else if (select.value === 'busqueda_general') {
                busquedaContainer.style.display = 'block';
            }
        });
    }

    // 2. Ejecutar Consulta
    if (btnConsultar) {
        btnConsultar.addEventListener('click', async () => {
            const tipo = select.value;
            const fecha = document.getElementById('fecha-consulta').value;
            const busqueda = document.getElementById('texto-busqueda').value;
            const token = localStorage.getItem('token');
            const BASE_URL = window.location.protocol + '//' + window.location.hostname + ':3000';

            // Validaciones
            if (!tipo) return alert('Selecciona una opción.');
            if (tipo === 'resumen_dia' && !fecha) return alert('Selecciona fecha.');
            if (tipo === 'busqueda_general' && !busqueda.trim()) return alert('Escribe nombre o matrícula.');

            // UI Carga
            resultadoDiv.style.display = 'block';
            resultadoDiv.innerHTML = '<p style="text-align:center; padding:10px;">🔎 Buscando...</p>';

            try {
                let url = `${BASE_URL}/api/consultas-avanzadas?tipo=${tipo}`;
                if (fecha) url += `&fecha=${fecha}`;
                if (busqueda) url += `&busqueda=${encodeURIComponent(busqueda)}`;

                const response = await fetch(url, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                const data = await response.json();

                // Verificar si está vacío
                if (!data || (Array.isArray(data) && data.length === 0) || (typeof data === 'object' && Object.keys(data).length === 0)) {
                    resultadoDiv.innerHTML = '<div style="padding:15px; text-align:center; background:#f1f5f9; border-radius:8px;">🤷‍♂️ No se encontraron resultados.</div>';
                } else {
                    renderizarResultado(tipo, data);
                }
            } catch (error) {
                console.error(error);
                resultadoDiv.innerHTML = '<p style="color:red; text-align:center;">Error al consultar.</p>';
            }
        });
    }

    // 3. Renderizado de Tarjetas
    function renderizarResultado(tipo, data) {
        let html = '';
        const cardStyle = `background: #fff; padding: 15px; border-radius: 12px; border: 1px solid #e2e8f0; border-left: 5px solid var(--primary); box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); margin-bottom: 10px; animation: fadeIn 0.3s ease;`;

        // --- CASO A: BUSCADOR GENERAL ---
        if (tipo === 'busqueda_general') {
            
            // Si encontró GRUPOS
            if (data.tipo === 'grupo') {
                data.data.forEach(g => {
                    html += `
                    <div style="${cardStyle} border-left-color: #6366f1; padding: 0; overflow:hidden;">
                        <div style="padding: 20px;">
                            <div style="font-size: 0.7rem; color: #6366f1; font-weight: 800; text-transform: uppercase;">GRUPO ENCONTRADO</div>
                            <h3 style="margin: 5px 0; color: #1e293b;">${g.nombre}</h3>
                            <div style="font-size: 0.85rem; color: #64748b; margin-bottom: 8px;">
                                📅 ${g.dias || 'Sin días'} <br> ⏰ ${g.horario_inicio || '--'} - ${g.horario_fin || '--'}
                            </div>
                        </div>
                        
                        <div style="background: #f8fafc; padding: 10px; border-top: 1px solid #e2e8f0; display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">
                            <a href="/asistencia?grupoId=${g.id}" class="button btn-primario" style="margin:0; font-size:0.8rem; padding:8px; grid-column:span 2;">📝 Pasar Lista</a>
                            <a href="/calificaciones?grupoId=${g.id}" class="button btn-secundario" style="margin:0; font-size:0.8rem; padding:8px;">📊 Notas</a>
                            <a href="/gestion?grupoId=${g.id}" class="button btn-secundario" style="margin:0; font-size:0.8rem; padding:8px;">⚙️ Gestionar</a>
                            <a href="/historial?grupoId=${g.id}" class="button btn-secundario" style="margin:0; font-size:0.8rem; padding:8px;">📅 Historial</a>
                            <a href="/reporte-faltas?grupoId=${g.id}" class="button btn-secundario" style="margin:0; font-size:0.8rem; padding:8px;">⚠️ Reporte</a>
                        </div>
                    </div>`;
                });
            } 
            // Si encontró ALUMNOS
            else if (data.tipo === 'alumno') {
                data.data.forEach(a => {
                    // Mostrar Matrícula si existe
                    const matriculaHtml = a.matricula ? `<span style="background:#e0e7ff; color:#4338ca; padding:2px 6px; border-radius:4px; font-size:0.7rem; font-weight:bold; margin-left:8px;">${a.matricula}</span>` : '';

                    html += `
                    <div style="${cardStyle} border-left-color: #f59e0b; margin-bottom: 10px; padding: 0; overflow: hidden;">
                        
                        <div style="padding: 20px;">
                            <div style="display:flex; justify-content:space-between;">
                                <div style="font-size: 0.7rem; color: #f59e0b; font-weight: 800; text-transform: uppercase;">ALUMNO ENCONTRADO</div>
                                ${matriculaHtml}
                            </div>
                            
                            <h3 style="margin: 5px 0; color: #1e293b;">${a.apellidoPaterno} ${a.apellidoMaterno}, ${a.nombre}</h3>
                            <div style="font-size: 0.85rem; color: #64748b; margin-bottom: 8px;">📚 Grupo: <strong>${a.grupo_nombre}</strong></div>
                            
                            <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 5px; margin-top: 15px; text-align: center;">
                                <div style="background: #f0fdf4; padding: 5px; border-radius: 6px;">
                                    <div style="font-size: 0.7rem; color: #166534;">Promedio</div>
                                    <div style="font-weight: 800; color: #166534;">${parseFloat(a.promedio || 0).toFixed(1)}</div>
                                </div>
                                <div style="background: #fef2f2; padding: 5px; border-radius: 6px;">
                                    <div style="font-size: 0.7rem; color: #991b1b;">Faltas</div>
                                    <div style="font-weight: 800; color: #991b1b;">${a.faltas}</div>
                                </div>
                                <div style="background: #eff6ff; padding: 5px; border-radius: 6px;">
                                    <div style="font-size: 0.7rem; color: #1e40af;">Particip.</div>
                                    <div style="font-weight: 800; color: #1e40af;">${a.participaciones}</div>
                                </div>
                            </div>
                        </div>
                        
                        <div style="background: #f8fafc; padding: 10px; border-top: 1px solid #e2e8f0; display: grid; grid-template-columns: 1fr 1fr; gap: 5px;">
                            <a href="/asistencia?grupoId=${a.grupo_id}" class="button btn-primario" style="margin:0; font-size:0.75rem; padding:8px; grid-column: span 2;">📝 Pasar Lista Hoy</a>
                            
                            <a href="/historial?grupoId=${a.grupo_id}" class="button btn-secundario" style="margin:0; font-size:0.75rem; padding:8px;">📅 Historial</a>
                            
                            <a href="/gestion?grupoId=${a.grupo_id}" class="button btn-secundario" style="margin:0; font-size:0.75rem; padding:8px;">🖐️ Particip.</a>
                            
                            <a href="/calificaciones?grupoId=${a.grupo_id}" class="button btn-secundario" style="margin:0; font-size:0.75rem; padding:8px; grid-column: span 2;">📊 Ver Notas</a>
                        </div>
                    </div>`;
                });
            }
        }

        // --- CASO B: RESUMEN DÍA (DETALLADO) ---
        else if (tipo === 'resumen_dia') {
            let faltas = 0, retardos = 0, asistencias = 0;
            let listaHTML = '';

            data.forEach(alumno => {
                let badge = '';
                let borderColor = '';

                if (alumno.presente === 0) {
                    faltas++; borderColor = '#ef4444';
                    badge = `<span style="background:#fee2e2; color:#991b1b; padding:2px 6px; border-radius:4px; font-size:0.7rem; font-weight:bold;">Falta</span>`;
                } else if (alumno.presente === 2) {
                    retardos++; borderColor = '#f59e0b';
                    badge = `<span style="background:#fef3c7; color:#92400e; padding:2px 6px; border-radius:4px; font-size:0.7rem; font-weight:bold;">Retardo</span>`;
                } else {
                    asistencias++; borderColor = '#10b981';
                    badge = `<span style="background:#d1fae5; color:#065f46; padding:2px 6px; border-radius:4px; font-size:0.7rem; font-weight:bold;">Presente</span>`;
                }

                listaHTML += `
                    <div style="display: flex; justify-content: space-between; align-items: center; background: #fff; padding: 8px 12px; margin-bottom: 6px; border-radius: 6px; border-left: 3px solid ${borderColor}; box-shadow: 0 1px 2px rgba(0,0,0,0.03);">
                        <div>
                            <div style="font-weight: 600; font-size: 0.85rem; color: #334155;">${alumno.apellidoPaterno} ${alumno.nombre}</div>
                            <div style="font-size: 0.7rem; color: #94a3b8;">${alumno.grupo}</div>
                        </div>
                        ${badge}
                    </div>`;
            });

            html = `
                <div style="${cardStyle} border-left-color: #3b82f6; padding: 0; overflow: hidden;">
                    <div style="padding: 15px; background: #f8fafc; border-bottom: 1px solid #e2e8f0; display: flex; justify-content: space-around; text-align: center;">
                        <div><div style="font-size: 1.2rem;">✅</div><strong style="color: #166534;">${asistencias}</strong></div>
                        <div><div style="font-size: 1.2rem;">⚠️</div><strong style="color: #b45309;">${retardos}</strong></div>
                        <div><div style="font-size: 1.2rem;">❌</div><strong style="color: #991b1b;">${faltas}</strong></div>
                    </div>
                    <div style="padding: 15px; max-height: 250px; overflow-y: auto; background: #f1f5f9;">
                        ${listaHTML}
                    </div>
                </div>`;
        }

        // --- CASO C: OTRAS CONSULTAS (Promedios, etc.) ---
        else {
            let color = '#10b981';
            let titulo = 'Resultado';
            if(tipo.includes('peor')) { color = '#ef4444'; titulo = 'Requiere Atención'; }
            if(tipo.includes('mejor_grupo')) { color = '#f59e0b'; titulo = 'Mejor Grupo'; }

            html = `
                <div style="${cardStyle} border-left-color: ${color};">
                    <div style="font-size: 0.7rem; color: ${color}; font-weight: 800; text-transform: uppercase;">${titulo}</div>
                    <div style="font-size: 1.1rem; font-weight: 700; color: #1e293b; margin: 8px 0;">
                        ${data.grupo ? (data.nombre ? '👤 ' + data.nombre + ' ' + data.apellidoPaterno : '🏆 ' + data.grupo) : 'Sin datos'}
                    </div>
                    ${data.grupo && data.nombre ? `<div style="font-size: 0.8rem; color: #64748b;">Grupo: ${data.grupo}</div>` : ''}
                    <div style="margin-top: 8px; font-weight: 800; font-size: 1.2rem; color: ${color}; text-align: right;">
                        ${parseFloat(data.valor).toFixed(2)}
                    </div>
                </div>`;
        }

        resultadoDiv.innerHTML = html;
    }
});