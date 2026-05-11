const API_URL = 'http://localhost/Maqueta/rest/public';
window.edificioActualId = null;
window.edificioActualPiso = null;
window.edificioActualIdPiso = null; 
window.areasDetectadas = [];
window.listaPersonal = []; 
window.currentRawAreas = ""; 
window.states = { servos: { p1: 0, p2: 0, p3: 0, p4: 0, p5: 0, p6: 0, p7: 0 } };

// ==========================================
// MAGIA DE RED: SINCRONIZAR CON LOS ESP32 VÍA WIFI (JSON POST)
// ¡AQUÍ ESTÁ LA FUNCIÓN! Ahora está declarada al principio, antes de usarla.
// ==========================================
// ==========================================
// MAGIA DE RED: SINCRONIZAR CON LOS ESP32 VÍA WIFI (JSON POST)
// ==========================================
window.sincronizarMaquetaFisica = function() {
    $.get(`${API_URL}/maqueta/datos_sincronizacion`).done(function(pisos) {
        
        pisos.forEach(piso => {
            if(!piso.DireccionIp) return; 

            let tipo = parseInt(piso.TipoPiso);
            let config = piso.Configuracion; 
            let parts = config.split('%');
            if(parts.length < 2) return;

            let servosArr = parts[0].split(',').map(Number).slice(0, 7);
            let payload = { tipo: tipo, servos: servosArr, leds: [], ledsRGB: [] };

            // 3. Desglosar LEDs según el tipo de piso
            if (tipo === 1) {
                // LEDs normales (0 y 1)
                payload.leds = parts[1].split('').map(Number).slice(0, 7);
            } else if (tipo === 2) {
                // NeoPixels (Separados por comas)
                let hexArray = parts[1].split(','); // <--- CORRECCIÓN: Separamos usando la coma
                let matrizRGB = [];
                for (let i = 0; i < 7; i++) {
                    let hex = hexArray[i] || "CCCCCC";
                    hex = hex.replace('#', ''); // Por si acaso se coló un hashtag
                    
                    let r = parseInt(hex.substring(0, 2), 16) || 0;
                    let g = parseInt(hex.substring(2, 4), 16) || 0;
                    let b = parseInt(hex.substring(4, 6), 16) || 0;
                    matrizRGB.push([r, g, b]);
                }
                payload.ledsRGB = matrizRGB;
            }

            // Subimos el tiempo de espera a 8 Segundos
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 8000); 

            fetch(`http://${piso.DireccionIp}/config`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
                signal: controller.signal 
            })
            .then(response => {
                if(!response.ok) throw new Error("El servidor ESP32 rechazó la petición con código: " + response.status);
                return response.json();
            })
            .then(data => {
                clearTimeout(timeoutId);
                console.log(`[ÉXITO] Piso ${tipo} sincronizado con ESP32 (${piso.DireccionIp})`);
            })
            .catch(err => {
                clearTimeout(timeoutId);
                
                // AQUÍ IMPRIMIMOS EL ERROR REAL
                if (err.name === 'AbortError') {
                    console.error(`[TIMEOUT] El ESP32 en ${piso.DireccionIp} tardó más de 8 segundos en responder.`);
                } else if (err.message === 'Failed to fetch') {
                    console.error(`[CORS/RED] Bloqueado por el navegador o el ESP32 en ${piso.DireccionIp} rechazó la conexión.`, err);
                } else {
                    console.error(`[ERROR DETALLADO - PISO ${tipo}]:`, err);
                }
                
                console.warn(`[AVISO] No se pudo conectar al ESP32 del Piso ${tipo} en la IP ${piso.DireccionIp}.`);
            });
        });
    }).fail(function() {
        console.warn("[AVISO] Base de datos no respondió los datos de ESP32.");
    });
};
// ==========================================
// INICIO DE LA PÁGINA (AQUÍ EMPIEZA A EJECUTARSE TODO)
// ==========================================
$(document).ready(function() {
    
    // AHORA SÍ FUNCIONA PORQUE LA FUNCIÓN YA EXISTE ARRIBA
    window.sincronizarMaquetaFisica();
    
    cargarNombresMapa();
    
    // CARGAR PERSONAL EN SEGUNDO PLANO
    $.get(`${API_URL}/obtener-personal`).done(function(data) {
        window.listaPersonal = data || [];
    });

    function cargarNombresMapa() {
        $.get(`${API_URL}/mapa/nombres_activos`).done(function(data) {
            if(data.nombre_edificio_e) {
                $('#texto-ed-e').text(data.nombre_edificio_e);
                $('#shape-ed-e title').text(data.nombre_edificio_e);
            }
            if(data.nombre_edificio_a) {
                $('#texto-ed-a').text(data.nombre_edificio_a);
                $('#shape-ed-a title').text(data.nombre_edificio_a);
            }
        });
    }

    // ==========================================
    // 1. CARGAR TABLA, DIBUJAR MINIATURAS Y ESTADOS
    // ==========================================
    function cargarListaConfiguraciones(tipo) {
        $.get(`${API_URL}/edificios_configuraciones/${tipo}`).done(function(data) {
            let tbody = $('#lista-inactivos-body');
            tbody.empty();
            
            data.forEach(ed => {
                let pisosHtml = '<div style="display:flex; gap:15px; justify-content:center;">';
                if(ed.pisos_info) {
                    ed.pisos_info.split('||').forEach(pStr => {
                        let [idPiso, tipoPiso, config] = pStr.split(':');
                        let rawAreasInfo = ed.raw_areas_info || '';
                        
                        pisosHtml += `
                        <div class="piso-btn-trigger" data-idpiso="${idPiso}" data-tipo="${tipoPiso}" data-config="${config}" data-rawareas="${rawAreasInfo}"
                             style="cursor:pointer; border:2px solid #ced4da; border-radius:8px; background:#fff; width:134px; transition:0.3s; overflow:hidden;">
                            <div style="font-size:12px; font-weight:bold; background:#1a472a; color:white; padding:4px; text-align:center;">PISO ${tipoPiso}</div>
                            <div style="padding: 5px; background: #f8f9fa;">
                                <div id="mini-cont-${idPiso}" style="width:120px; height:80px; position:relative; overflow:hidden; border-radius:4px; background:#e6c89a;"></div>
                            </div>
                        </div>`;
                    });
                }
                pisosHtml += '</div>';

                let isSelected = ed.Seleccionado == 1;
                let bgStyle = isSelected ? 'background-color: #e8f5e9; border-left: 6px solid #28a745;' : 'background-color: white; border-left: 6px solid transparent;';
                
                let btnSeleccionar = isSelected
                    ? `<span style="background: #28a745; color: white; padding: 4px 10px; border-radius: 4px; font-size: 0.85em; font-weight: bold; display: inline-block; margin-bottom: 5px;">★ ACTIVA</span>`
                    : `<button class="btn-seleccionar-config" data-id="${ed.IdEdificio}" data-tipo="${tipo}" style="background:#ff9500; color:white; border:none; padding:4px 10px; border-radius:4px; cursor:pointer; font-size:0.85em; font-weight: bold; margin-bottom: 5px;">Activar</button>`;

                tbody.append(`<tr style="${bgStyle}">
                    <td style="padding:15px; border-bottom: 1px solid #eee;">
                        <b>${ed.edificio_nombre}</b> <br> ${btnSeleccionar}
                        <div style="margin-top: 10px; display: flex; gap: 8px;">
                            <button class="btn-editar-nombre" data-id="${ed.IdEdificio}" data-nombre="${ed.edificio_nombre}" style="background:#007AFF; color:white; border:none; padding:4px 10px; border-radius:4px; cursor:pointer; font-size:0.85em;">Editar</button>
                            <button class="btn-eliminar-config" data-id="${ed.IdEdificio}" style="background:#FF3B30; color:white; border:none; padding:4px 10px; border-radius:4px; cursor:pointer; font-size:0.85em;">Eliminar</button>
                        </div>
                    </td>
                    <td style="padding:15px; font-size:0.9em; border-bottom: 1px solid #eee;">${ed.areas_info || '<span style="color:#888;">Sin áreas asignadas</span>'}</td>
                    <td style="padding:15px; text-align:center; border-bottom: 1px solid #eee;">${pisosHtml}</td>
                </tr>`);

                if(ed.pisos_info) {
                    ed.pisos_info.split('||').forEach(pStr => {
                        let [idPiso, tipoPiso, config] = pStr.split(':');
                        renderizarMiniatura(`mini-cont-${idPiso}`, tipoPiso, config, ed.raw_areas_info || '');
                    });
                }
            });
        });
    }

    function renderizarMiniatura(contId, tipoPiso, config, rawAreasStr = "") {
        let $target = $(`#${contId}`);
        let $clon = (tipoPiso == "2") ? $('#maqueta-grid-p2').clone() : $('#maqueta-grid').clone();
        
        $clon.removeAttr('id'); 
        $clon.show().css({
            'pointer-events': 'none', 
            'display': 'grid',
            'position': 'absolute',
            'top': '0',
            'left': '0',
            'margin': '0',
            'transform': 'scale(0.2)', 
            'transform-origin': 'top left'
        });
        
        let servosArray = [0,0,0,0,0,0,0];
        if(config && config.includes('%')) {
            servosArray = config.split('%')[0].split(',').map(Number);
            servosArray.forEach((val, i) => {
                if(val === 1) {
                    let $wall = $clon.find(`[data-id="p${i+1}"]`);
                    let angulo = $wall.hasClass('wall-horizontal') ? 90 : ($wall.hasClass('bisagra-arriba') ? -90 : 90);
                    $wall.css('transform', `rotate(${angulo}deg)`);
                }
            });
        }
        
        aplicarColores($clon, tipoPiso, servosArray, rawAreasStr);
        $target.append($clon);
    }

    // ==========================================
    // 2. FUNCIÓN MAESTRA DE COLORES Y NOMBRES
    // ==========================================
    function aplicarColores($grid, tipoPiso, servosArray, rawAreasStr = "") {
        let d1 = servosArray[0] === 1, d2 = servosArray[1] === 1, d3 = servosArray[2] === 1;
        let d4 = servosArray[3] === 1, d5 = servosArray[4] === 1, d6 = servosArray[5] === 1;
        let grupos = [];

        if (tipoPiso == "2") {
            let parent = [0, 1, 2, 3, 4, 5, 6, 7]; 
            function find(i) { return parent[i] === i ? i : (parent[i] = find(parent[i])); }
            function union(i, j) { 
                let rootI = find(i), rootJ = find(j);
                if(rootI !== rootJ) parent[rootI] = rootJ;
            }
            
            if(d1) union(1, 2); if(d2) union(2, 3); if(d3) union(3, 4);
            if(d4) union(1, 5); if(d5) union(5, 6); if(d6) union(6, 7);

            let map = {};
            for(let i = 1; i <= 7; i++) {
                let root = find(i);
                if(!map[root]) map[root] = [];
                map[root].push(i + 8); 
            }
            grupos = Object.values(map);
        } else {
            let d5Piso1 = servosArray[4] === 1;
            let g = [1];
            if(d1) g.push(2); else { grupos.push(g); g = [2]; }
            if(d2) g.push(3); else { grupos.push(g); g = [3]; }
            grupos.push(g);

            g = [5];
            if(d3) g.push(6); else { grupos.push(g); g = [6]; }
            if(d4) g.push(7); else { grupos.push(g); g = [7]; }
            if(d5Piso1) g.push(8); else { grupos.push(g); g = [8]; } 
            grupos.push(g);
        }

        let mapaNombres = {};
        if(rawAreasStr) {
            rawAreasStr.split('|||').forEach(area => {
                let parts = area.split('::');
                if(parts.length >= 2) {
                    let nombre = parts[0];
                    let cuadrantes = parts[1];
                    if(cuadrantes) mapaNombres[cuadrantes.split(',').sort().join(',')] = nombre;
                }
            });
        }

        $grid.find('.room-btn:not(.pasillo-static)').css({'box-shadow': '', 'background-color': '#ccc', 'text-shadow': 'none'}).text('');

        grupos.forEach((grupo) => {
            let color = '#ccc';
            let minId = Math.min(...grupo);
            
            if (tipoPiso == "2") {
                let realMinId = minId - 8; 
                if (realMinId === 1) color = '#FF3B30'; else if (realMinId === 2) color = '#34C759';
                else if (realMinId === 3) color = '#007AFF'; else if (realMinId === 4) color = '#FF9500';
                else if (realMinId === 5) color = '#AF52DE'; else if (realMinId === 6) color = '#00C7BE';
                else if (realMinId === 7) color = '#FFCC00'; 
            } else {
                if (minId === 1) color = '#FF3B30'; else if (minId === 2) color = '#34C759';
                else if (minId === 3) color = '#007AFF'; else if (minId === 5) color = '#AF52DE';
                else if (minId === 6) color = '#00C7BE'; else if (minId === 7) color = '#FFCC00';
                else if (minId === 8) color = '#FF2D55';
            }

            let keyGrupo = grupo.slice().sort().join(',');
            let nombreAsignado = mapaNombres[keyGrupo] || "";

            grupo.forEach(id => {
                let btnSelector = tipoPiso == "2" ? `#btn2-${id - 8}` : `#btn-${id}`;
                let $btn = $grid.find(btnSelector);
                let isEditor = $grid.attr('id') === 'maqueta-activa-editor';

                if ($btn.length) {
                    $btn.css('background-color', color);
                    if (grupo.length > 1) $btn.css('box-shadow', `0 0 15px ${color}`);
                    
                    if(nombreAsignado) {
                        $btn.text(nombreAsignado).css({
                            'color': '#ffffff',
                            'font-family': 'Arial, sans-serif',
                            'font-size': isEditor ? '1.1em' : '8px',
                            'font-weight': 'bold',
                            'text-shadow': '1px 1px 4px rgba(0,0,0,0.8)',
                            'display': 'flex',
                            'align-items': 'center',
                            'justify-content': 'center',
                            'text-align': 'center',
                            'overflow': 'hidden',
                            'line-height': '1.2'
                        });
                    }
                }
            });
        });
        return grupos;
    }

    // ==========================================
    // 3. EVENTOS PRINCIPALES
    // ==========================================
    $('#shape-ed-e').off('click').on('click', function() {
        $('#nuevo-nombre-config').val(''); 
        cargarListaConfiguraciones(2); 
        $('#modal-edificios-inactivos').fadeIn();
    });

    $('#cerrar-modal-inactivos').on('click', () => $('#modal-edificios-inactivos').fadeOut());

    // BOTÓN ACTIVAR CONFIGURACIÓN
    $(document).on('click', '.btn-seleccionar-config', function() {
        let idEdificio = $(this).data('id');
        let tipoEdificio = $(this).data('tipo');
        let btn = $(this);

        btn.prop('disabled', true).text('Activando...');

        $.post(`${API_URL}/edificio/seleccionar`, {
            id_edificio: idEdificio,
            tipo_edificio: tipoEdificio
        })
        .done(function(res) {
            if(res.success) {
                cargarListaConfiguraciones(tipoEdificio);
                cargarNombresMapa(); 
                window.sincronizarMaquetaFisica(); // Sincroniza
            } else {
                alert("Error al seleccionar: " + res.error);
                btn.prop('disabled', false).text('Activar');
            }
        })
        .fail(function() {
            alert("Error de conexión.");
            btn.prop('disabled', false).text('Activar');
        });
    });

    $('#btn-crear-config').on('click', function() {
        let nombre = $('#nuevo-nombre-config').val().trim();
        if (!nombre) return alert("Por favor, ingresa un nombre para la nueva configuración.");
        
        let btn = $(this);
        btn.prop('disabled', true).text('Creando...');
        
        $.post(`${API_URL}/edificio/alta_configuracion_e`, { nombre: nombre })
            .done(function(res) {
                if(res.success) {
                    $('#nuevo-nombre-config').val(''); 
                    cargarListaConfiguraciones(2); 
                    window.sincronizarMaquetaFisica();
                } else { alert("Error en base de datos: " + res.error); }
            })
            .fail(() => alert("Error de conexión al crear."))
            .always(() => btn.prop('disabled', false).text('Crear Edificio y Pisos'));
    });

    // ABRIR EDITOR INTERACTIVO
    $(document).on('click', '.piso-btn-trigger', function() {
        const idPiso = $(this).data('idpiso');
        const tipo = $(this).data('tipo');
        const config = $(this).data('config');
        const rawAreas = $(this).data('rawareas') || "";
        const nombre = $(this).closest('tr').find('td:first').contents().filter(function () {return this.nodeType === 3;}).text().trim();

        window.edificioActualIdPiso = idPiso; 
        window.edificioActualPiso = tipo;
        window.currentRawAreas = rawAreas; 
        $('#titulo-editor-piso').text(`Editando Planta: ${nombre} - Piso ${tipo}`);
        
        $('#panel-asignacion-areas').hide();
        $('#lista-formularios-areas').empty();
        $('#btn-identificar-modal').show();
        $('#btn-guardar-cambios-piso').hide();

        let $contGrande = $('#contenedor-maqueta-grande');
        $contGrande.empty();

        let $maquetaInteractiva = (tipo == "2") ? $('#maqueta-grid-p2').clone() : $('#maqueta-grid').clone();
        $maquetaInteractiva.attr('id', 'maqueta-activa-editor').show().css({'transform': 'scale(1.1)', 'margin': '20px 0'});
        $contGrande.append($maquetaInteractiva);

        let servosArray = [0,0,0,0,0,0,0];
        if(config && config.includes('%')) { 
            servosArray = config.split('%')[0].split(',').map(Number); 
        }
        
        for(let i=0; i<7; i++){
            window.states.servos['p'+(i+1)] = servosArray[i] || 0;
            if(servosArray[i] === 1) {
                let $wall = $maquetaInteractiva.find(`[data-id="p${i+1}"]`);
                let angulo = $wall.hasClass('wall-horizontal') ? 90 : ($wall.hasClass('bisagra-arriba') ? -90 : 90);
                $wall.css('transform', `rotate(${angulo}deg)`);
            }
        }
        
        window.areasDetectadas = aplicarColores($maquetaInteractiva, tipo, servosArray, window.currentRawAreas);

        // ROTAR PAREDES EN EL EDITOR
        $maquetaInteractiva.find('.wall').off('click').on('click', function() {
            const idWall = $(this).data('id'); 
            const currentState = window.states.servos[idWall] || 0;
            const newState = currentState === 0 ? 1 : 0;
            
            let angulo = 0;
            if(newState === 1) { 
                angulo = $(this).hasClass('wall-horizontal') ? 90 : ($(this).hasClass('bisagra-arriba') ? -90 : 90); 
            }
            $(this).css('transform', `rotate(${angulo}deg)`);
            window.states.servos[idWall] = newState;

            let currentServosArray = [
                window.states.servos['p1'], window.states.servos['p2'], window.states.servos['p3'], 
                window.states.servos['p4'], window.states.servos['p5'], window.states.servos['p6'], window.states.servos['p7']
            ];
            
            window.areasDetectadas = aplicarColores($maquetaInteractiva, tipo, currentServosArray, window.currentRawAreas);
            
            $('#panel-asignacion-areas').slideUp();
            $('#btn-guardar-cambios-piso').hide();
            $('#btn-identificar-modal').show();
        });

        $('#modal-editor-piso').fadeIn();
    });

    $('#cerrar-editor-piso').click(() => $('#modal-editor-piso').hide());
    
    $(document).on('click', '.btn-editar-nombre', function() {
        let idEdificio = $(this).data('id');
        let nombreActual = $(this).data('nombre');
        
        let nuevoNombre = prompt("Ingresa el nuevo nombre para la configuración:", nombreActual);
        if (nuevoNombre && nuevoNombre.trim() !== "" && nuevoNombre !== nombreActual) {
            $.post(`${API_URL}/edificio/renombrar_inactivo`, { 
                id_edificio: idEdificio, 
                nuevo_nombre: nuevoNombre.trim() 
            })
            .done(function(res) {
                if(res.success) {
                    cargarListaConfiguraciones(2);
                    window.sincronizarMaquetaFisica();
                } 
                else alert("Error al renombrar: " + res.error);
            })
            .fail(() => alert("Error de conexión al intentar renombrar."));
        }
    });

    $(document).on('click', '.btn-eliminar-config', function() {
        let idEdificio = $(this).data('id');
        
        if (confirm("¿Estás seguro de que deseas eliminar esta configuración? Se perderán los pisos y las áreas asignadas. Esta acción no se puede deshacer.")) {
            let btn = $(this);
            btn.prop('disabled', true).text('⏳...');
            
            $.post(`${API_URL}/edificio/eliminar_inactivo`, { id_edificio: idEdificio })
            .done(function(res) {
                if(res.success) {
                    cargarListaConfiguraciones(2);
                    window.sincronizarMaquetaFisica();
                }
                else { alert("Error al eliminar: " + res.error); btn.prop('disabled', false).text('Eliminar'); }
            })
            .fail(function() { alert("Error de conexión."); btn.prop('disabled', false).text('Eliminar'); });
        }
    });

    function rgb2hex(rgb) {
        if (!rgb) return "CCCCCC";
        if (/^#[0-9A-F]{3,6}$/i.test(rgb)) return rgb.replace('#', '').toUpperCase(); 
        let match = rgb.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/);
        function hex(x) { return ("0" + parseInt(x).toString(16)).slice(-2); }
        return match ? (hex(match[1]) + hex(match[2]) + hex(match[3])).toUpperCase() : "CCCCCC";
    }

    // ==========================================
    // MAGIA: IDENTIFICAR ÁREAS Y ESCRIBIR EN VIVO
    // ==========================================
    $('#btn-identificar-modal').off('click').on('click', function() {
        if (!window.areasDetectadas || window.areasDetectadas.length === 0) return;

        let $lista = $('#lista-formularios-areas');
        $lista.empty();

        let opcionesPersonal = '<option value="">Sin asignar / Seleccionar responsable...</option>';
        window.listaPersonal.forEach(p => {
            opcionesPersonal += `<option value="${p.IdPersonal}">${p.Nombres} ${p.ApellidoPaterno}</option>`;
        });

        window.areasDetectadas.forEach((grupo, index) => {
            let btnSelector = window.edificioActualPiso == "2" ? `#btn2-${grupo[0] - 8}` : `#btn-${grupo[0]}`;
            let $bloqueMaqueta = $('#maqueta-activa-editor').find(btnSelector);
            let colorFondo = $bloqueMaqueta.css('background-color') || '#ccc';
            
            let nombreActual = $bloqueMaqueta.text().trim();
            let numAreaDefault = window.edificioActualPiso == "2" ? index + 9 : index + 1;

            let formHtml = `
                <div class="tarjeta-area" style="background: white; padding: 15px; border-radius: 8px; border-left: 6px solid ${colorFondo}; box-shadow: 0 4px 6px rgba(0,0,0,0.05);">
                    <h4 style="margin-top:0; font-size: 1em; color: #555;">Área formada por bloques: ${grupo.join(', ')}</h4>
                    
                    <input type="text" class="input-nombre-area" data-index="${index}" placeholder="Ej. Área ${numAreaDefault}" value="${nombreActual}"
                           style="width: 100%; padding: 10px; margin-bottom: 12px; border: 1px solid #ccc; border-radius: 4px; font-weight: bold;">
                    
                    <select class="select-personal-area" data-index="${index}" style="width: 100%; padding: 10px; border: 1px solid #ccc; border-radius: 4px;">
                        ${opcionesPersonal}
                    </select>
                </div>
            `;
            $lista.append(formHtml);
        });

        $('#panel-asignacion-areas').slideDown();
        $(this).hide();
        $('#btn-guardar-cambios-piso').show(); 
    });

    $(document).on('input', '.input-nombre-area', function() {
        let index = $(this).data('index');
        let texto = $(this).val();
        let grupo = window.areasDetectadas[index];
        let tipoPiso = window.edificioActualPiso;

        grupo.forEach(idCuarto => {
            let btnSelector = tipoPiso == "2" ? `#btn2-${idCuarto - 8}` : `#btn-${idCuarto}`;
            $('#maqueta-activa-editor').find(btnSelector)
                .text(texto)
                .css({
                    'color': '#ffffff',
                    'font-family': 'Arial, sans-serif',
                    'font-size': '1.1em',
                    'font-weight': 'bold',
                    'text-shadow': '1px 1px 4px rgba(0,0,0,0.8), -1px -1px 4px rgba(0,0,0,0.8)',
                    'display': 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    'text-align': 'center',
                    'overflow': 'hidden',
                    'line-height': '1.2'
                });
        });
    });

    // ==========================================
    // EVENTO FINAL: GUARDAR CONFIGURACIÓN Y ÁREAS
    // ==========================================
    $('#btn-guardar-cambios-piso').off('click').on('click', function() {
        if (!window.edificioActualIdPiso) {
            alert("Error: No se ha seleccionado un piso válido.");
            return;
        }

        let s = window.states.servos;
        let servosArray = [s.p1, s.p2, s.p3, s.p4, s.p5, s.p6, s.p7, 0, 0, 0];
        let servosStr = servosArray.join(',');

        let ledsStr = "";
        let tipoPiso = window.edificioActualPiso;
        let $maquetaActiva = $('#maqueta-activa-editor'); 

        if (tipoPiso == "1") {
            let ledsArray = [];
            for(let i = 1; i <= 8; i++) {
                let estaUnido = false;
                window.areasDetectadas.forEach(grupo => {
                    if (grupo.includes(i) && grupo.length > 1) {
                        estaUnido = true;
                    }
                });
                ledsArray.push(estaUnido ? "1" : "0");
            }
            ledsArray.push("0"); 
            ledsStr = ledsArray.join(''); 

        } else if (tipoPiso == "2") {
            let ledsArrayHex = [];
            for(let i = 1; i <= 7; i++) {
                let btnColor = $maquetaActiva.find(`#btn2-${i}`).css('background-color') || 'rgb(204, 204, 204)';
                ledsArrayHex.push(rgb2hex(btnColor));
            }
            ledsStr = ledsArrayHex.join(','); 
        }

        let configuracionFinal = `${servosStr}%${ledsStr}`;

        let areasParaGuardar = [];
        $('.tarjeta-area').each(function() {
            let id_personal = $(this).find('.select-personal-area').val(); 
            let index = $(this).find('.input-nombre-area').data('index');
            let nombre = $(this).find('.input-nombre-area').val().trim();
            let cuadrantes = window.areasDetectadas[index].join(',');

            let numAreaDefault = window.edificioActualPiso == "2" ? index + 9 : index + 1;
            if(nombre === "") nombre = `Área ${numAreaDefault}`; 

            areasParaGuardar.push({
                nombre: nombre,
                id_personal: id_personal, 
                cuadrantes: cuadrantes
            });
        });
        
        let $btn = $(this);
        $btn.prop('disabled', true).text('Guardando...');

        $.post(`${API_URL}/piso/guardar_todo`, {
            id_piso: window.edificioActualIdPiso,
            configuracion: configuracionFinal,
            areas: areasParaGuardar
        })
        .done(function(res) {
            if(res.success) {
                alert("Configuración enviada al ESP32 y áreas guardadas exitosamente.");
                $('#modal-editor-piso').hide();
                window.sincronizarMaquetaFisica();
                cargarListaConfiguraciones(2); 
            } else {
                alert("Error al guardar: " + res.error);
            }
        })
        .fail(function() {
            alert("Error de red al intentar conectar con el servidor.");
        })
        .always(function() {
            $btn.prop('disabled', false).text('Guardar y Confirmar');
        });
    });
});