console.log("--- server.js (MySQL Local): INICIANDO EJECUCIÓN ---");

try {
    const express = require('express');
    const bodyParser = require('body-parser');
    const bcrypt = require('bcryptjs');
    const jwt = require('jsonwebtoken');
    const cors = require('cors');
    const path = require('path');
    
    // Importar la conexión MySQL
    const db = require('../MODELO/db.js'); 
    console.log("--- server.js (MySQL Local): Módulos importados. ---");

    const app = express();
    const port = 3000; 
    const secretKey = 'tu_clave_secreta_aqui'; 

    // Middlewares
    app.use(express.static(path.join(__dirname, '../VISTA')));
    app.use(bodyParser.json());
    app.use(cors());

    // --- Middleware para verificar Token ---
    const verificarToken = (req, res, next) => {
        const authHeader = req.headers['authorization'];
        const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
        if (!token) return res.status(403).json({ message: 'Acceso denegado.' });

        jwt.verify(token, secretKey, (err, decoded) => {
            if (err) return res.status(401).json({ message: 'Token inválido.' });
            req.maestro = decoded;
            next();
        });
    };

    // ==========================================
    //      1. RUTAS DE NAVEGACIÓN (HTML)
    // ==========================================
    app.get('/', (req, res) => res.sendFile(path.join(__dirname, '../VISTA/index.html')));
    app.get('/login', (req, res) => res.sendFile(path.join(__dirname, '../VISTA/login.html')));
    app.get('/registro', (req, res) => res.sendFile(path.join(__dirname, '../VISTA/registro.html')));
    app.get('/dashboard', (req, res) => res.sendFile(path.join(__dirname, '../VISTA/dashboard.html')));
    
    // Rutas de los botones de grupo
    app.get('/asistencia', (req, res) => res.sendFile(path.join(__dirname, '../VISTA/asistencia.html')));
    app.get('/gestion', (req, res) => res.sendFile(path.join(__dirname, '../VISTA/gestion.html')));
    app.get('/historial', (req, res) => res.sendFile(path.join(__dirname, '../VISTA/historial.html')));
    app.get('/calificaciones', (req, res) => res.sendFile(path.join(__dirname, '../VISTA/calificaciones.html')));
    app.get('/reporte-faltas', (req, res) => res.sendFile(path.join(__dirname, '../VISTA/reporte-faltas.html')));


    // ==========================================
    //               2. RUTAS API
    // ==========================================

    // --- AUTENTICACIÓN ---
    app.post('/api/registro', (req, res) => {
        const { nombre, email, contrasena } = req.body;
        if (!nombre || !email || !contrasena) return res.status(400).json({ message: 'Faltan datos.' });
        
        const hash = bcrypt.hashSync(contrasena, 10);
        const sql = 'INSERT INTO Maestros (nombre, email, contrasena) VALUES (?, ?, ?)';
        
        db.query(sql, [nombre, email, hash], (err) => {
            if (err) {
                if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'El correo ya existe.' });
                return res.status(500).json({ message: 'Error en servidor.' });
            }
            res.status(201).json({ message: 'Registro exitoso.' });
        });
    });

    app.post('/api/login', (req, res) => {
        const { email, contrasena } = req.body;
        const sql = 'SELECT * FROM Maestros WHERE email = ?';
        
        db.query(sql, [email], (err, results) => {
            if (err || results.length === 0) return res.status(401).json({ message: 'Credenciales incorrectas.' });
            
            const maestro = results[0];
            if (!bcrypt.compareSync(contrasena, maestro.contrasena)) return res.status(401).json({ message: 'Credenciales incorrectas.' });
            
            const token = jwt.sign({ id: maestro.id, email: maestro.email }, secretKey, { expiresIn: '4h' });
            res.status(200).json({ token, message: 'Login correcto' });
        });
    });

    // --- DASHBOARD (GRUPOS Y ALUMNOS) ---
    app.get('/api/dashboard', verificarToken, (req, res) => {
        const maestroId = req.maestro.id;
        const sql = `
            SELECT g.id AS grupo_id, g.nombre AS grupo_nombre, g.is_pinned, g.horario_inicio, g.horario_fin, g.dias,
            a.id AS alumno_id, a.nombre AS alumno_nombre, a.apellidoPaterno, a.apellidoMaterno, a.matricula
            FROM Grupos g LEFT JOIN Alumnos a ON g.id = a.grupo_id 
            WHERE g.maestro_id = ?`; 
        
        db.query(sql, [maestroId], (err, results) => {
            if (err) return res.status(500).json({ message: 'Error al cargar dashboard.' });
            
            // 1. Agrupar datos
            const gruposMap = results.reduce((acc, row) => {
                acc[row.grupo_id] = acc[row.grupo_id] || { 
                    id: row.grupo_id, 
                    nombre: row.grupo_nombre, 
                    is_pinned: row.is_pinned,
                    horario: (row.dias && row.horario_inicio) ? `${row.dias} | ${row.horario_inicio}-${row.horario_fin}` : null,
                    horario_inicio: row.horario_inicio,
                    horario_fin: row.horario_fin,
                    dias: row.dias,
                    alumnos: [] 
                };
                if (row.alumno_id) {
                    acc[row.grupo_id].alumnos.push({
                        id: row.alumno_id, 
                        nombre: row.alumno_nombre,
                        apellidoPaterno: row.apellidoPaterno, 
                        apellidoMaterno: row.apellidoMaterno,
                        matricula: row.matricula // ¡Incluimos la matrícula aquí también!
                    });
                }
                return acc;
            }, {});

            // 2. Convertir a Array y ORDENAR (Anclados primero)
            const gruposArray = Object.values(gruposMap);
            gruposArray.sort((a, b) => {
                if (b.is_pinned !== a.is_pinned) {
                    return b.is_pinned - a.is_pinned;
                }
                return a.nombre.localeCompare(b.nombre);
            });

            res.status(200).json({ grupos: gruposArray });
        });
    });

    // --- GESTIÓN DE GRUPOS ---
    app.post('/api/grupos', verificarToken, (req, res) => {
        const { nombre, horarioInicio, horarioFin, dias } = req.body;
        const maestroId = req.maestro.id;
        if (!nombre) return res.status(400).json({ message: 'Falta nombre.' });
        
        db.query('INSERT INTO Grupos (nombre, maestro_id, horario_inicio, horario_fin, dias) VALUES (?, ?, ?, ?, ?)', 
            [nombre, maestroId, horarioInicio, horarioFin, dias], (err, result) => {
            if (err) return res.status(500).json({ message: 'Error al crear grupo.' });
            res.status(201).json({ message: 'Grupo creado.', id: result.insertId });
        });
    });

    app.delete('/api/grupos/:id', verificarToken, (req, res) => {
        const maestroId = req.maestro.id;
        const grupoId = req.params.id;
        db.query('DELETE FROM Grupos WHERE id = ? AND maestro_id = ?', [grupoId, maestroId], (err) => {
            if (err) return res.status(500).json({ message: 'Error al eliminar.' });
            res.status(200).json({ message: 'Grupo eliminado.' });
        });
    });

    app.put('/api/grupos/:id/pin', verificarToken, (req, res) => {
        const { is_pinned } = req.body;
        const grupoId = req.params.id;
        const maestroId = req.maestro.id;
        db.query('UPDATE Grupos SET is_pinned = ? WHERE id = ? AND maestro_id = ?', [is_pinned, grupoId, maestroId], (err) => {
            if (err) return res.status(500).json({ message: 'Error al anclar.' });
            res.status(200).json({ message: 'Estado actualizado.' });
        });
    });

    // --- GESTIÓN DE ALUMNOS (CON MATRÍCULA) ---
    app.post('/api/alumnos', verificarToken, (req, res) => {
        const { nombre, apellidoPaterno, apellidoMaterno, grupoId, matricula } = req.body;
        const maestroId = req.maestro.id;
        
        db.query('SELECT id FROM Grupos WHERE id = ? AND maestro_id = ?', [grupoId, maestroId], (err, results) => {
            if (err || results.length === 0) return res.status(403).json({ message: 'No autorizado.' });
            
            // Insertar con Matrícula
            const sql = 'INSERT INTO Alumnos (nombre, apellidoPaterno, apellidoMaterno, grupo_id, matricula) VALUES (?, ?, ?, ?, ?)';
            db.query(sql, [nombre, apellidoPaterno, apellidoMaterno, grupoId, matricula], (insertErr) => {
                if (insertErr) return res.status(500).json({ message: 'Error al insertar alumno.' });
                res.status(201).json({ message: 'Alumno agregado.' });
            });
        });
    });

    app.delete('/api/alumnos/:id', verificarToken, (req, res) => {
        const alumnoId = req.params.id;
        db.query('DELETE FROM Alumnos WHERE id = ?', [alumnoId], (err) => {
            if (err) return res.status(500).json({ message: 'Error al eliminar.' });
            res.status(200).json({ message: 'Alumno eliminado.' });
        });
    });

    // --- ASISTENCIA ---
    app.post('/api/asistencia', verificarToken, (req, res) => {
        const asistencias = req.body; 
        if (!Array.isArray(asistencias)) return res.status(400).json({ message: 'Datos incorrectos.' });
        
        const values = asistencias.map(a => [a.alumnoId, new Date(), a.asistio]);
        db.query('INSERT INTO Asistencia (alumno_id, fecha, presente) VALUES ?', [values], (err) => {
            if (err) return res.status(500).json({ message: 'Error al guardar asistencia.' });
            res.status(201).json({ message: 'Asistencia guardada.' });
        });
    });

    app.get('/api/historial/:grupoId', verificarToken, (req, res) => {
        const { grupoId } = req.params;
        const maestroId = req.maestro.id;
        const query = `
            SELECT al.nombre as alumno_nombre, al.apellidoPaterno, al.apellidoMaterno, al.matricula,
            DATE_FORMAT(a.fecha, '%Y-%m-%d') as fecha, a.presente, a.id as asistencia_id, a.justificante 
            FROM Asistencia a
            INNER JOIN Alumnos al ON a.alumno_id = al.id
            INNER JOIN Grupos g ON al.grupo_id = g.id
            WHERE g.id = ? AND g.maestro_id = ?
            ORDER BY a.fecha DESC, al.apellidoPaterno;
        `;
        db.query(query, [grupoId, maestroId], (err, results) => {
            if (err) return res.status(500).json({ message: 'Error historial.' });
            res.status(200).json(results);
        });
    });

    app.put('/api/asistencia/:id', verificarToken, (req, res) => {
        const { id } = req.params;
        const { presente, justificante } = req.body;
        db.query('UPDATE Asistencia SET presente = ?, justificante = ? WHERE id = ?', [presente, justificante, id], (err) => {
            if (err) return res.status(500).json({ message: 'Error al actualizar.' });
            res.status(200).json({ message: 'Actualizado.' });
        });
    });

    // --- CALIFICACIONES ---
    app.post('/api/calificaciones', verificarToken, (req, res) => {
        const califs = req.body;
        const values = califs.map(c => [c.alumno_id, c.grupo_id, c.unidad, c.calificacion]);
        const sql = `INSERT INTO Calificaciones (alumno_id, grupo_id, unidad, calificacion) VALUES ? 
                     ON DUPLICATE KEY UPDATE calificacion = VALUES(calificacion)`;
        
        db.query(sql, [values], (err) => {
            if (err) return res.status(500).json({ message: 'Error al guardar notas.' });
            res.status(200).json({ message: 'Notas guardadas.' });
        });
    });

    app.get('/api/calificaciones/:grupoId', verificarToken, (req, res) => {
        const { grupoId } = req.params;
        db.query('SELECT alumno_id, unidad, calificacion FROM Calificaciones WHERE grupo_id = ?', [grupoId], (err, results) => {
            if (err) return res.status(500).json({ message: 'Error.' });
            res.status(200).json(results);
        });
    });

    app.get('/api/promedio-final/:grupoId', verificarToken, (req, res) => {
        const { grupoId } = req.params;
        const sql = `SELECT a.nombre, a.apellidoPaterno, AVG(c.calificacion) as promedio_final 
                     FROM Alumnos a LEFT JOIN Calificaciones c ON a.id = c.alumno_id 
                     WHERE a.grupo_id = ? GROUP BY a.id ORDER BY a.apellidoPaterno`;
        db.query(sql, [grupoId], (err, results) => {
            if (err) return res.status(500).json({ message: 'Error promedios.' });
            res.status(200).json(results);
        });
    });

    // --- PARTICIPACIONES ---
    app.get('/api/participaciones/conteo/:grupoId', verificarToken, (req, res) => {
        const { grupoId } = req.params;
        db.query(`SELECT alumno_id, COUNT(*) as total FROM Participaciones WHERE grupo_id = ? GROUP BY alumno_id`, [grupoId], (err, results) => {
            if (err) return res.status(500).json({ message: 'Error conteo.' });
            res.status(200).json(results);
        });
    });

    app.get('/api/participaciones/detalle/:alumnoId/:grupoId', verificarToken, (req, res) => {
        const { alumnoId, grupoId } = req.params;
        db.query(`SELECT id, DATE_FORMAT(fecha, '%Y-%m-%d') as fecha FROM Participaciones WHERE alumno_id = ? AND grupo_id = ? ORDER BY fecha DESC`, [alumnoId, grupoId], (err, results) => {
            if (err) return res.status(500).json({ message: 'Error detalle.' });
            res.status(200).json(results);
        });
    });

    app.post('/api/participaciones', verificarToken, (req, res) => {
        const { alumnoId, grupoId } = req.body;
        const maestroId = req.maestro.id;
        db.query('INSERT INTO Participaciones (alumno_id, grupo_id, maestro_id, fecha) VALUES (?, ?, ?, NOW())', [alumnoId, grupoId, maestroId], (err) => {
            if (err) return res.status(500).json({ message: 'Error al agregar.' });
            res.status(201).json({ message: 'Participación agregada.' });
        });
    });

    app.delete('/api/participaciones/:id', verificarToken, (req, res) => {
        db.query('DELETE FROM Participaciones WHERE id = ?', [req.params.id], (err) => {
            if (err) return res.status(500).json({ message: 'Error al eliminar.' });
            res.status(200).json({ message: 'Eliminada.' });
        });
    });

    // --- REPORTES ---
    app.get('/api/reporte-faltas', verificarToken, (req, res) => {
        const { grupoId, rango } = req.query;
        const maestroId = req.maestro.id;
        
        let dateSql;
        switch (rango) {
            case '1-semana': dateSql = 'ASIS.fecha >= DATE_SUB(CURDATE(), INTERVAL 1 WEEK)'; break;
            case '1-mes':    dateSql = 'ASIS.fecha >= DATE_SUB(CURDATE(), INTERVAL 1 MONTH)'; break;
            case '3-meses':  dateSql = 'ASIS.fecha >= DATE_SUB(CURDATE(), INTERVAL 3 MONTH)'; break;
            case '6-meses':  dateSql = 'ASIS.fecha >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)'; break;
            case '1-anio':   dateSql = 'ASIS.fecha >= DATE_SUB(CURDATE(), INTERVAL 1 YEAR)'; break;
            default: return res.status(400).json({ message: 'Rango inválido.' });
        }

        const sql = `
            SELECT A.nombre, A.apellidoPaterno, A.apellidoMaterno,
            SUM(CASE WHEN ASIS.presente = 0 THEN 1 ELSE 0 END) as faltas_directas,
            SUM(CASE WHEN ASIS.presente = 2 THEN 1 ELSE 0 END) as retardos
            FROM Alumnos AS A JOIN Grupos AS G ON A.grupo_id = G.id 
            LEFT JOIN Asistencia AS ASIS ON A.id = ASIS.alumno_id 
            WHERE A.grupo_id = ? AND G.maestro_id = ? AND (${dateSql})
            GROUP BY A.id HAVING faltas_directas > 0 OR retardos > 0
            ORDER BY faltas_directas DESC;
        `;

        db.query(sql, [grupoId, maestroId], (err, results) => {
            if (err) return res.status(500).json({ message: 'Error reporte.' });
            const data = results.map(row => ({
                ...row,
                total_faltas: row.faltas_directas + Math.floor(row.retardos / 3)
            }));
            res.status(200).json(data);
        });
    });

    app.get('/api/reporte-asistencia-general', verificarToken, (req, res) => {
        const { grupoId, rango } = req.query;
        let dateSql;
        switch (rango) {
            case '1-semana': dateSql = 'fecha >= DATE_SUB(CURDATE(), INTERVAL 1 WEEK)'; break;
            case '1-mes':    dateSql = 'fecha >= DATE_SUB(CURDATE(), INTERVAL 1 MONTH)'; break;
            case '3-meses':  dateSql = 'fecha >= DATE_SUB(CURDATE(), INTERVAL 3 MONTH)'; break;
            case '6-meses':  dateSql = 'fecha >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)'; break;
            case '1-anio':   dateSql = 'fecha >= DATE_SUB(CURDATE(), INTERVAL 1 YEAR)'; break;
            default: return res.status(400).json({ message: 'Rango inválido.' });
        }
        
        const sqlCorrecto = `
            SELECT a.presente, COUNT(*) as total 
            FROM Asistencia a
            JOIN Alumnos al ON a.alumno_id = al.id
            WHERE al.grupo_id = ? AND (${dateSql})
            GROUP BY a.presente
        `;

        db.query(sqlCorrecto, [grupoId], (err, results) => {
            if (err) return res.status(500).json({ message: 'Error gráfica.' });
            res.status(200).json(results);
        });
    });

    // ==========================================
    //      CONSULTAS INTELIGENTES (BI)
    // ==========================================
    app.get('/api/consultas-avanzadas', verificarToken, (req, res) => {
        const { tipo, fecha, busqueda } = req.query;
        const maestroId = req.maestro.id;
        let sql = '';
        let params = [];

        switch (tipo) {
            // --- BUSCADOR GENERAL (GRUPOS Y ALUMNOS) ---
            case 'busqueda_general':
                const termino = `%${busqueda}%`;
                // 1. Buscar Grupos
                db.query(`SELECT * FROM Grupos WHERE maestro_id = ? AND nombre LIKE ?`, [maestroId, termino], (err, grupos) => {
                    if (grupos.length > 0) {
                        return res.status(200).json({ tipo: 'grupo', data: grupos });
                    }
                    // 2. Si no, buscar Alumnos (Nombre completo O MATRÍCULA)
                    const sqlAlumno = `
                        SELECT a.*, g.nombre as grupo_nombre, 
                        (SELECT AVG(calificacion) FROM Calificaciones WHERE alumno_id = a.id) as promedio,
                        (SELECT COUNT(*) FROM Asistencia WHERE alumno_id = a.id AND presente = 0) as faltas,
                        (SELECT COUNT(*) FROM Participaciones WHERE alumno_id = a.id) as participaciones
                        FROM Alumnos a JOIN Grupos g ON a.grupo_id = g.id
                        WHERE g.maestro_id = ? 
                        AND (CONCAT_WS(' ', a.nombre, a.apellidoPaterno, a.apellidoMaterno) LIKE ? OR a.matricula LIKE ?)
                    `;
                    db.query(sqlAlumno, [maestroId, termino, termino], (err2, alumnos) => {
                        res.status(200).json({ tipo: 'alumno', data: alumnos });
                    });
                });
                return; 

            // --- CONSULTAS BI ---
            case 'mejor_promedio_alumno':
                sql = `SELECT a.nombre, a.apellidoPaterno, a.apellidoMaterno, g.nombre as grupo, AVG(c.calificacion) as valor
                       FROM Alumnos a JOIN Grupos g ON a.grupo_id = g.id JOIN Calificaciones c ON a.id = c.alumno_id
                       WHERE g.maestro_id = ? GROUP BY a.id ORDER BY valor DESC LIMIT 1`;
                params = [maestroId]; break;

            case 'peor_promedio_alumno':
                sql = `SELECT a.nombre, a.apellidoPaterno, a.apellidoMaterno, g.nombre as grupo, AVG(c.calificacion) as valor
                       FROM Alumnos a JOIN Grupos g ON a.grupo_id = g.id JOIN Calificaciones c ON a.id = c.alumno_id
                       WHERE g.maestro_id = ? GROUP BY a.id ORDER BY valor ASC LIMIT 1`;
                params = [maestroId]; break;

            case 'mejor_grupo':
                sql = `SELECT g.nombre as grupo, AVG(c.calificacion) as valor
                       FROM Grupos g JOIN Calificaciones c ON g.id = c.grupo_id
                       WHERE g.maestro_id = ? GROUP BY g.id ORDER BY valor DESC LIMIT 1`;
                params = [maestroId]; break;

            case 'mas_participaciones':
                sql = `SELECT a.nombre, a.apellidoPaterno, a.apellidoMaterno, g.nombre as grupo, COUNT(p.id) as valor
                       FROM Alumnos a JOIN Grupos g ON a.grupo_id = g.id JOIN Participaciones p ON a.id = p.alumno_id
                       WHERE g.maestro_id = ? GROUP BY a.id ORDER BY valor DESC LIMIT 1`;
                params = [maestroId]; break;

            case 'resumen_dia':
                if (!fecha) return res.status(400).json({ message: 'Falta fecha.' });
                sql = `SELECT a.nombre, a.apellidoPaterno, a.apellidoMaterno, g.nombre as grupo, asis.presente
                       FROM Asistencia asis JOIN Alumnos a ON asis.alumno_id = a.id JOIN Grupos g ON a.grupo_id = g.id
                       WHERE g.maestro_id = ? AND DATE(asis.fecha) = ?
                       ORDER BY asis.presente ASC, g.nombre ASC`;
                params = [maestroId, fecha]; break;

            default:
                return res.status(400).json({ message: 'Consulta no válida.' });
        }

        db.query(sql, params, (err, results) => {
            if (err) return res.status(500).json({ message: 'Error en base de datos.' });
            
            if (tipo === 'resumen_dia') {
                res.status(200).json(results);
            } else {
                res.status(200).json(results[0] || {});
            }
        });
    });

    // Catch-all
    app.use((req, res) => res.status(404).sendFile(path.join(__dirname, '../VISTA/login.html')));

    app.listen(port, () => {
        console.log(`--- Servidor corriendo en puerto ${port} ---`);
    });

} catch (error) {
    console.error("CRITICAL ERROR:", error);
}