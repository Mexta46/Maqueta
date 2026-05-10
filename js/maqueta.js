const API_URL = 'http://localhost/Maqueta/rest/public';
window.edificioActualId = null;
window.edificioActualNombre = null;
window.edificioActualPiso = null;
window.areasDetectadas = [];
window.areasGuardadasList = [];
window.states = { 
    servos: { p1: 0, p2: 0, p3: 0, p4: 0, p5: 0, p6: 0, p7: 0 }, 
    colores:{ p1: "000000", p2: "000000", p3: "000000", p4: "000000", p5: "000000", p6: "000000", p7: "000000", p8: "000000", p9: "000000" } 
};

let port;
let writer;

$(document).ready(function() {

    cargarNombresMapa();

    function cargarNombresMapa() {
        $.get(`${API_URL}/mapa/nombres_activos`)
            .done(function(data) {
                if(data.nombre_edificio_e) {
                    $('#texto-ed-e').text(data.nombre_edificio_e);
                    $('#shape-ed-e title').text(data.nombre_edificio_e + ' (Clic para configurar)');
                }
                if(data.nombre_edificio_a) {
                    $('#texto-ed-a').text(data.nombre_edificio_a);
                    $('#shape-ed-a title').text(data.nombre_edificio_a + ' (Clic para configurar)');
                }
            });
    }

    function cargarListaInactivos(tipoEdificio) {
        $.get(`${API_URL}/edificios_inactivos/${tipoEdificio}`)
            .done(function(data) {
                let tbody = $('#lista-inactivos-body');
                tbody.empty();
                
                if(data.length === 0) {
                    tbody.append('<tr><td colspan="3" style="text-align:center; padding: 20px;">No hay configuraciones inactivas guardadas.</td></tr>');
                } else {
                    data.forEach(ed => {
                        let areasHtml = ed.areas_info ? `<div class="areas-info">${ed.areas_info}</div>` : '<em style="color:#888;">Recién creado (Sin áreas asignadas)</em>';
                        let tr = `<tr>
                            <td><strong>${ed.edificio_nombre}</strong></td>
                            <td>${areasHtml}</td>
                            <td>
                                <button class="btn-abrir-maqueta-inactiva" data-id="${ed.IdEdificio}" data-nombre="${ed.edificio_nombre}" style="background:#007bff; padding: 8px 12px; font-size: 0.9em; border:none; border-radius:4px; color:white; cursor:pointer; width: 100%;">
                                    👁️ Configurar
                                </button>
                            </td>
                        </tr>`;
                        tbody.append(tr);
                    });
                }
            });
    }

    $('#shape-ed-a').on('click', function() {
        abrirEntornoMaqueta($('#texto-ed-a').text(), 'piso1', 1);
    });

    $('#shape-ed-e').off('click').on('click', function() {
        $('#nuevo-nombre-config').val(''); 
        cargarListaInactivos(2); 
        $('#modal-edificios-inactivos').fadeIn(); // Ahora sí abre inmediatamente
    });

    $('#cerrar-modal-inactivos').on('click', function() {
        $('#modal-edificios-inactivos').fadeOut();
    });

    // CREAR NUEVO EDIFICIO
    // ==========================================
    $('#btn-crear-config').off('click').on('click', function() {
        let nombre = $('#nuevo-nombre-config').val().trim();
        
        if (!nombre) {
            alert("Por favor, ingresa un nombre para la nueva configuración.");
            return;
        }

        let btn = $(this);
        btn.prop('disabled', true).text('Creando...');

        $.post(`${API_URL}/edificio/alta_configuracion_e`, { nombre: nombre })
            .done(function(res) {
                if(res.success) {
                    $('#nuevo-nombre-config').val(''); 
                    cargarListaInactivos(2); // Esto refresca la tabla al instante
                } else {
                    alert("Error en la base de datos: " + res.error);
                }
            })
            .fail(function(err) {
                console.error("Error crítico de servidor:", err);
                alert("Error de conexión: Verifica que tu base de datos esté encendida y que guardaste el archivo prueba.php");
            })
            .always(function() {
                btn.prop('disabled', false).text('Crear Edificio y Pisos');
            });
    });

    $(document).on('click', '.btn-abrir-maqueta-inactiva', function() {
        let nombreConfig = $(this).data('nombre');
        let idConfig = $(this).data('id');
        $('#modal-edificios-inactivos').fadeOut();
        abrirEntornoMaqueta(nombreConfig, 'piso2', idConfig);
    });

    $('#btn-volver-mapa').on('click', function() {
        $('#seccion-maqueta-interior').hide();
        $('#seccion-mapa-campus').fadeIn();
        resetearMaqueta();
    });

    function abrirEntornoMaqueta(nombre, piso, id) {
        window.edificioActualNombre = nombre;
        window.edificioActualPiso = piso;
        window.edificioActualId = id;
        $('#titulo-edificio-actual').text('Modificando: ' + nombre);
        $('#seccion-mapa-campus').hide();
        $('#seccion-maqueta-interior').fadeIn();
        resetearMaqueta();
    }

    function resetearMaqueta() {
        window.states = { 
            servos: { p1: 0, p2: 0, p3: 0, p4: 0, p5: 0, p6: 0, p7: 0 },
            colores:{ p1: "000000", p2: "000000", p3: "000000", p4: "000000", p5: "000000", p6: "000000", p7: "000000", p8: "000000", p9: "000000" }
        };
        
        document.querySelectorAll('.wall').forEach(wall => { wall.style.transform = 'rotate(0deg)'; });
        
        if (window.edificioActualPiso === 'piso2') {
            $('#maqueta-grid').hide();
            $('#maqueta-grid-p2').show();
            $('#maqueta-grid-p2').removeClass('bloqueada');
        } else {
            $('#maqueta-grid-p2').hide();
            $('#maqueta-grid').show();
            $('#maqueta-grid').removeClass('bloqueada');
        }

        $('.wall').css('pointer-events', 'auto');
        $('#identificar-areas-btn').text('Confirmar Estructura y Asignar Docentes').show();
        $('#cancelar-identificacion-btn, #abrir-modal-areas-btn, #guardar-todo-btn').hide();
        $('#num-areas').text('');
        window.areasGuardadasList = [];
        actualizarColoresEnVivo();
    }

    function actualizarColoresEnVivo() {
        const p = window.states.servos;
        let d1 = p['p1'] === 1, d2 = p['p2'] === 1, d3 = p['p3'] === 1;
        let d4 = p['p4'] === 1, d5 = p['p5'] === 1, d6 = p['p6'] === 1;

        let grupos = [];
        
        if (window.edificioActualPiso === 'piso2') {
            let parent = [0, 1, 2, 3, 4, 5, 6, 7];
            function find(i) { return parent[i] === i ? i : (parent[i] = find(parent[i])); }
            function union(i, j) { 
                let rootI = find(i), rootJ = find(j);
                if(rootI !== rootJ) parent[rootI] = rootJ;
            }

            if(d1) union(1, 2); 
            if(d2) union(2, 3); 
            if(d3) union(3, 4); 
            if(d4) union(1, 5); 
            if(d5) union(5, 6); 
            if(d6) union(6, 7); 

            let map = {};
            for(let i = 1; i <= 7; i++) {
                let root = find(i);
                if(!map[root]) map[root] = [];
                map[root].push(i);
            }
            grupos = Object.values(map);
        } else {
            let g = [1];
            if(d1) g.push(2); else { grupos.push(g); g = [2]; }
            if(d2) g.push(3); else { grupos.push(g); g = [3]; }
            grupos.push(g);

            g = [5];
            if(d3) g.push(6); else { grupos.push(g); g = [6]; }
            if(d4) g.push(7); else { grupos.push(g); g = [7]; }
            if(d5) g.push(8); else { grupos.push(g); g = [8]; }
            grupos.push(g);
        }

        window.areasDetectadas = grupos;
        $('.room-btn:not(.pasillo-static)').css({'box-shadow': '', 'transform': '', 'background-color': '#ccc'});

        grupos.forEach((grupo) => {
            let color = '#ccc';
            let minId = Math.min(...grupo);
            
            if (minId === 1) color = '#FF3B30'; 
            else if (minId === 2) color = '#34C759'; 
            else if (minId === 3) color = '#007AFF'; 
            else if (minId === 4) color = '#FF9500'; 
            else if (minId === 5) color = '#AF52DE'; 
            else if (minId === 6) color = '#00C7BE'; 
            else if (minId === 7) color = '#FFCC00'; 
            else if (minId === 8) color = '#FF2D55'; 

            grupo.forEach(id => {
                if (color === '#ccc') window.states.colores['p' + id] = "000000";
                else window.states.colores['p' + id] = color.replace('#', '');

                let btnId = window.edificioActualPiso === 'piso2' ? `btn2-${id}` : `btn-${id}`;
                const btn = document.getElementById(btnId);
                if (btn) {
                    btn.style.backgroundColor = color;
                    if (grupo.length > 1) btn.style.boxShadow = `0 0 15px ${color}`;
                }
            });
        });
    }

    $(document).on('click', '.wall', function() {
        if ($('#maqueta-grid').hasClass('bloqueada') || $('#maqueta-grid-p2').hasClass('bloqueada')) return;
        const id = $(this).data('id');
        const currentState = window.states.servos[id] || 0;
        const newState = currentState === 0 ? 1 : 0;
        let angulo = 0;
        if(newState === 1) { 
            angulo = $(this).hasClass('wall-horizontal') ? 90 : ($(this).hasClass('bisagra-arriba') ? -90 : 90); 
        }
        $(this).css('transform', `rotate(${angulo}deg)`);
        window.states.servos[id] = newState;
        actualizarColoresEnVivo();
    });

    $('#identificar-areas-btn').on('click', function() {
        $('#num-areas').text(`Salones resultantes: ${window.areasDetectadas.length}`);
        $('#maqueta-grid, #maqueta-grid-p2').addClass('bloqueada');
        $('.wall').css('pointer-events', 'none');
        $(this).hide();
        $('#cancelar-identificacion-btn').show();
        if(window.areasDetectadas.length > 0) $('#abrir-modal-areas-btn').show();
        $('#guardar-todo-btn').show();
    });

    $('#cancelar-identificacion-btn').on('click', function() { resetearMaqueta(); });
    $('#cerrar-modal-areas, #cancelar-areas').on('click', function() { $('#modal-areas').hide(); });

    $('#abrir-modal-areas-btn').on('click', function() {
        $('#selector-area').empty().append('<option value="">Seleccione un salón...</option>');
        window.areasDetectadas.forEach((area, i) => {
            $('#selector-area').append(`<option value="${i}">Salón ${i+1} (Conforma cuartos: ${area.join(', ')})</option>`);
        });
        actualizarContadorAreas();
        $('#modal-areas').show();
    });

    function actualizarContadorAreas() {
        let restantes = window.areasDetectadas.length - window.areasGuardadasList.length;
        $('#contador-areas').text(restantes);
        if(restantes > 0) $('#areas-restantes').show(); else $('#areas-restantes').hide();
    }

    $('#selector-area').on('change', function() {
        const val = $(this).val();
        if(val !== '') {
            const areaCuadrantes = window.areasDetectadas[val].join(',');
            const yaGuardada = window.areasGuardadasList.find(a => a.cuadrantes === areaCuadrantes);
            if(yaGuardada) {
                $(this).css({'border':'2px solid #dc3545', 'backgroundColor':'#fff5f5'});
                setTimeout(() => $(this).css({'border':'', 'backgroundColor':''}), 2000);
                return;
            }
            $('#cuadrantes-area').val(areaCuadrantes);
            $('#form-area-individual').show();
        } else {
            $('#form-area-individual').hide();
        }
    });

    $('#guardar-area-individual').on('click', function() {
        let nombreArea = $('#nombre-area').val();
        let idEncargado = $('#encargado-area').val();
        
        if(!nombreArea || !idEncargado) return alert("Complete los campos de nombre y docente.");

        const docenteYaAsignado = window.areasGuardadasList.find(a => a.idEncargado === idEncargado);
        if(docenteYaAsignado) return alert("Atención: Un solo docente le pertenece un área configurada en el piso. Este docente ya ha sido asignado.");

        const nombreEncargado = $("#encargado-area option:selected").text();
        window.areasGuardadasList.push({ nombre: nombreArea, idEncargado: idEncargado, encargado: nombreEncargado, cuadrantes: $('#cuadrantes-area').val() });
        
        $('#form-area-individual')[0].reset();
        $('#form-area-individual').hide();
        $('#selector-area').val('');
        
        $('#lista-areas-guardadas').empty();
        window.areasGuardadasList.forEach(a => {
            $('#lista-areas-guardadas').append(`<div style="background:#f8f9fa; border:1px solid #dee2e6; border-radius:4px; padding:10px; margin-bottom:10px;"><strong>${a.nombre}</strong><br><small>Docente Asignado: ${a.encargado} | Cuartos: ${a.cuadrantes}</small></div>`);
        });
        $('#areas-guardadas').show();
        actualizarContadorAreas();
    });

    $('#guardar-todo-btn').on('click', async function() { 
        if(!confirm('¿Enviar configuración de muros y colores a la maqueta física mediante USB?')) return;

        try {
            if (!writer) {
                port = await navigator.serial.requestPort();
                await port.open({ baudRate: 115200 });
                writer = port.writable.getWriter();
            }

            $(this).text('Enviando...').prop('disabled', true);
            const p = window.states.servos;
            const c = window.states.colores;
            let servosArray = [p['p1']||0, p['p2']||0, p['p3']||0, p['p4']||0, p['p5']||0, p['p6']||0, p['p7']||0, 0, 0, 0];
            let ledsData = [];

            if (window.edificioActualPiso === 'piso1') {
                let estadoLeds = new Array(9).fill(0);
                window.areasDetectadas.forEach(area => { area.forEach(cuad => { if((cuad - 1) < 9) estadoLeds[cuad - 1] = 1; }); });
                ledsData = estadoLeds;
            } else {
                let coloresHex = [c['p1'], c['p2'], c['p3'], c['p4'], c['p5'], c['p6'], c['p7'], "000000", "000000"];
                ledsData = coloresHex.map(hex => {
                    let r = parseInt(hex.substring(0, 2), 16) || 0;
                    let g = parseInt(hex.substring(2, 4), 16) || 0;
                    let b = parseInt(hex.substring(4, 6), 16) || 0;
                    return [r, g, b];
                });
            }

            let payloadJSON = { edificio: window.edificioActualId, servos: servosArray, leds: ledsData };
            const jsonString = JSON.stringify(payloadJSON) + '\n';
            await writer.write(new TextEncoder().encode(jsonString));
            
            alert("¡Diseño enviado a la maqueta física exitosamente!");
            $(this).text('Enviar a Maqueta Física').prop('disabled', false);

        } catch (error) {
            console.error("Error USB:", error);
            alert('Error de conexión con la maqueta. Verifica el puerto COM o si seleccionaste el dispositivo correcto.');
            $(this).text('Enviar a Maqueta Física').prop('disabled', false);
        }
    });

    function cargarListaInactivos(tipo) {
        $.get(`${API_URL}/edificios_inactivos/${tipo}`).done(function(data) {
            let tbody = $('#lista-inactivos-body');
            tbody.empty();
            
            data.forEach(ed => {
                let pisosHtml = '<div style="display:flex; gap:15px; justify-content:center;">';
                if(ed.pisos_info) {
                    ed.pisos_info.split('||').forEach(pStr => {
                        let [idPiso, tipoPiso, config] = pStr.split(':');
                        pisosHtml += `
                        <div class="piso-btn-trigger" data-idpiso="${idPiso}" data-tipo="${tipoPiso}" data-config="${config}" 
                             style="cursor:pointer; border:2px solid #ced4da; border-radius:8px; background:#fff; width:130px; transition:0.3s;">
                            <div style="font-size:11px; font-weight:bold; background:#1a472a; color:white; padding:2px; border-radius:5px 5px 0 0;">PISO ${tipoPiso}</div>
                            <div id="mini-cont-${idPiso}" style="width:120px; height:90px; position:relative; overflow:hidden; transform:scale(0.18); transform-origin:top left; margin:5px;"></div>
                        </div>`;
                    });
                }
                pisosHtml += '</div>';

                tbody.append(`<tr>
                    <td style="padding:15px;"><b>${ed.edificio_nombre}</b></td>
                    <td style="padding:15px;">${ed.areas_info || 'Sin áreas'}</td>
                    <td style="padding:15px; text-align:center;">${pisosHtml}</td>
                </tr>`);

                // Dibujar miniaturas después de insertar el HTML
                if(ed.pisos_info) {
                    ed.pisos_info.split('||').forEach(pStr => {
                        let [idPiso, tipoPiso, config] = pStr.split(':');
                        renderizarMiniatura(`mini-cont-${idPiso}`, tipoPiso, config);
                    });
                }
            });
        });
    }

    function renderizarMiniatura(contId, tipoPiso, config) {
        let $target = $(`#${contId}`);
        let $clon = (tipoPiso == "2") ? $('#maqueta-grid-p2').clone() : $('#maqueta-grid').clone();
        $clon.show().css({'pointer-events': 'none', 'display': 'grid'});
        
        // Función corregida: Aplicar estados de muros al clon
        if(config && config.includes('%')) {
            let servos = config.split('%')[1].split(',');
            servos.forEach((val, i) => {
                if(val == "1") {
                    let $wall = $clon.find(`[data-id="p${i+1}"]`);
                    let angulo = $wall.hasClass('wall-horizontal') ? 90 : ($wall.hasClass('bisagra-arriba') ? -90 : 90);
                    $wall.css('transform', `rotate(${angulo}deg)`);
                }
            });
        }
        $target.append($clon);
    }

    // ABRIR EL EDITOR AL DAR CLIC EN UNA MINIATURA
    $(document).on('click', '.piso-btn-trigger', function() {
        const idPiso = $(this).data('idpiso');
        const tipo = $(this).data('tipo');
        const config = $(this).data('config');

        $('#titulo-editor-piso').text(`Editando Planta: Edificio E - Piso ${tipo}`);
        let $contGrande = $('#contenedor-maqueta-grande');
        $contGrande.empty();

        let $maquetaInteractiva = (tipo == "2") ? $('#maqueta-grid-p2').clone() : $('#maqueta-grid').clone();
        $maquetaInteractiva.attr('id', 'maqueta-activa-editor').show().css('transform', 'scale(1.3)');
        $contGrande.append($maquetaInteractiva);

        // Aquí habilitamos los clics en las paredes del clon
        configurarInteraccionEditor(config);
        $('#modal-editor-piso').fadeIn();
    });

    function configurarInteraccionEditor(configInicial) {
        // Lógica para que al dar clic en .wall dentro de #maqueta-activa-editor rote y cambie colores
        // Usando la lógica de Union-Find que ya tienes en el archivo original
    }

    $('#cerrar-editor-piso').click(() => $('#modal-editor-piso').hide());
});