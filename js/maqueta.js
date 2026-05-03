const API_URL = 'http://localhost/Maqueta/rest/public';
window.edificioActualId = null;
window.edificioActualNombre = null;
window.edificioActualPiso = null;
window.modoEdicion = false;
window.areasDetectadas = [];
window.areasGuardadasList = [];
window.configuracionPendiente = null; 
window.states = { servos: { p1: 0, p2: 0, p3: 0, p4: 0, p5: 0, p6: 0, p7: 0 }, colores:{ p1: "000000", p2: "000000", p3: "000000", p4: "000000", p5: "000000", p6: "000000", p7: "000000", p8: "000000", p9: "000000" } };

$(document).ready(function() {
    
    cargarDatosIniciales();
    actualizarColoresEnVivo();

    function cargarDatosIniciales() {
        $.get(`${API_URL}/datos_iniciales`, function(data) {
            let options = '<option value="">Seleccione encargado</option>';
            data.personal.forEach(p => { options += `<option value="${p.id_personal}">${p.nombre_completo}</option>`; });
            $('#encargado-area').html(options);

            let html = '';
            if(data.edificios.length === 0) {
                html = '<tr><td colspan="6" style="text-align:center;">No hay edificios registrados</td></tr>';
            } else {
                data.edificios.forEach(e => {
                    let imagenesHtml = '<span style="color: #6c757d;">Sin áreas</span>';
                    let detallesHtml = '<span style="color: #6c757d;">Sin áreas registradas</span>';
                    
                    if(e.areas_info) {
                        imagenesHtml = '<div style="display:flex; flex-direction:column; gap:10px;">';
                        detallesHtml = '<div class="areas-info" style="max-height: 300px; overflow-y: auto;">';
                        
                        let areasArray = e.areas_info.split('||');
                        areasArray.forEach(areaData => {
                            let partes = areaData.split(':');
                            if(partes.length >= 7) {
                                let id_area = partes[0], nombre_area = partes[1], nombre_personal = partes[3];
                                let imagen = partes[4], cuadrantes = partes[5], no_area = partes[6];

                                if(imagen && imagen !== 'Sin imagen') {
                                    imagenesHtml += `<div style="text-align:center;"><img src="uploads/areas/${imagen}" style="width:100px; height:100px; object-fit:cover; border-radius:6px; border:2px solid #dee2e6;"><div style="font-size:0.8em; color:#6c757d; margin-top:4px;">${nombre_area}</div></div>`;
                                } else {
                                    imagenesHtml += `<div style="text-align:center;"><div style="width:100px; height:100px; background:#e9ecef; border:2px solid #dee2e6; border-radius:6px; display:flex; align-items:center; justify-content:center;">Sin imagen</div><div style="font-size:0.8em; color:#6c757d; margin-top:4px;">${nombre_area}</div></div>`;
                                }

                                detallesHtml += `<div style="background:#f8f9fa; border:1px solid #dee2e6; border-radius:4px; padding:10px; margin-bottom:8px;">
                                    <div style="margin-bottom:4px; font-size:0.9em;"><strong>${nombre_area}</strong></div>
                                    <div style="margin-bottom:4px; font-size:0.9em;"><strong>Encargado:</strong> ${nombre_personal}</div>
                                    <div style="margin-bottom:4px; font-size:0.9em;"><strong>Cuartos unidos:</strong> ${cuadrantes}</div>
                                    <div style="margin-bottom:4px; font-size:0.9em;"><strong>Número de Área:</strong> ${no_area}</div>
                                </div>`;
                            }
                        });
                        imagenesHtml += '</div>';
                        detallesHtml += '</div>';
                    }

                    let maquetaHtml = e.imgMaqueta 
                        ? `<img src="uploads/configuraciones/${e.imgMaqueta}" style="width:100px; height:100px; object-fit:cover; border-radius:6px; border:2px solid #dee2e6;">`
                        : `<div style="width:100px; height:100px; background:#e9ecef; border:2px solid #dee2e6; border-radius:6px; display:flex; align-items:center; justify-content:center;">Sin imagen</div>`;

                    html += `
                    <tr>
                        <td><strong>${e.edificio_nombre}</strong></td>
                        <td>${e.edificio_piso}</td>
                        <td>${maquetaHtml}</td>
                        <td>${imagenesHtml}</td>
                        <td>${detallesHtml}</td>
                        <td>
                            <div style="display:flex; flex-direction:column; gap:8px;">
                                <button type="button" class="btn-cargar" data-id="${e.id_edificio}" data-config="${e.configuracion}" data-piso="${e.edificio_piso}">Cargar</button>
                                <button type="button" class="btn-editar" data-id="${e.id_edificio}" data-nombre="${e.edificio_nombre}" data-piso="${e.edificio_piso}" data-config="${e.configuracion}" style="background:#007bff; padding:6px 12px; font-size:0.85em; color:white; border:none; border-radius:4px;">Editar</button>
                                <button type="button" class="btn-borrar" data-id="${e.id_edificio}" style="background:#dc3545; padding:6px 12px; font-size:0.85em; color:white; border:none; border-radius:4px;">Borrar</button>
                            </div>
                        </td>
                    </tr>`;
                });
            }
            $('#tabla-edificios').html(html);
        });
    }

    $('#guardar-nuevo-edificio').on('click', function() {
        const nombre = $('#nuevo-edificio-nombre').val().trim();
        const piso = $('#nuevo-edificio-piso').val();
        
        if (!nombre || !piso) return alert('Por favor, ingrese el nombre y seleccione el piso.');

        $.post(`${API_URL}/edificio/alta`, { nombre: nombre, piso: piso })
            .done(function(res) {
                window.edificioActualId = res.id_edificio;
                window.edificioActualNombre = nombre;
                window.edificioActualPiso = piso;
                window.modoEdicion = false;
                window.configuracionPendiente = null;
                
                $('#nuevo-edificio-nombre').val('');
                $('#nuevo-edificio-piso').val('');
                $('#contenedor-formulario-edificio').hide();
                $('#maqueta-container, #identificar-areas-container').show();
                resetearMaqueta();
            })
            .fail(function(err) {
                if(err.status === 409) alert('Ya existe un edificio con ese nombre y piso.');
                else alert('Error al crear el edificio.');
            });
    });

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
        $('#identificar-areas-btn').show();
        $('#cancelar-identificacion-btn, #abrir-modal-areas-btn', '#guardar-todo-btn').hide();
        $('#num-areas').text('');
        
        actualizarColoresEnVivo();
    }

    function actualizarColoresEnVivo() {
        const p = window.states.servos;
        let d1 = p['p1'] === 1, d2 = p['p2'] === 1;
        let d3 = p['p3'] === 1, d4 = p['p4'] === 1, d5 = p['p5'] === 1;
        let d6 = p['p6'] === 1, d7 = p['p7'] === 1;

        let grupos = [];
        
        if (window.edificioActualPiso === 'piso2') {
            let parent = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
            function find(i) { return parent[i] === i ? i : (parent[i] = find(parent[i])); }
            function union(i, j) { 
                let rootI = find(i), rootJ = find(j);
                if(rootI !== rootJ) parent[rootI] = rootJ;
            }

            if(d1) union(1, 2);
            if(d2) union(2, 3);
            if(d3) union(3, 4);
            if(d4) union(6, 7);
            if(d5) union(8, 9);
            if(d6) union(1, 5);
            if(d7) union(5, 6);

            let map = {};
            for(let i = 1; i <= 9; i++) {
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
            
            if (window.edificioActualPiso === 'piso2') {
                if (minId === 1) color = '#FFD54F'; 
                else if (minId === 2) color = '#AED581';
                else if (minId === 3) color = '#64B5F6';
                else if (minId === 4) color = '#FF8A65';
                else if (minId === 5) color = '#81C784';
                else if (minId === 6) color = '#BA68C8';
                else if (minId === 7) color = '#FFB74D';
                else if (minId === 8) color = '#4DD0E1';
                else if (minId === 9) color = '#F06292';
            } else {
                if (minId === 1) color = '#FFD54F';
                else if (minId === 2) color = '#AED581';
                else if (minId === 3) color = '#64B5F6';
                else if (minId === 5) color = '#81C784';
                else if (minId === 6) color = '#BA68C8';
                else if (minId === 7) color = '#FFB74D';
                else if (minId === 8) color = '#4DD0E1';
            }

            grupo.forEach(id => {
                if (color === '#ccc') {
                    window.states.colores['p' + id] = "000000";
                } else {
                    window.states.colores['p' + id] = color.replace('#', '');
                }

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
            if($(this).hasClass('wall-horizontal')) {
                angulo = 90;
            } else {
                angulo = $(this).hasClass('bisagra-arriba') ? -90 : 90; 
            }
        }

        $(this).css('transform', `rotate(${angulo}deg)`);
        window.states.servos[id] = newState;

        actualizarColoresEnVivo();
    });

    $('#identificar-areas-btn').on('click', function() {
        const areas = window.areasDetectadas;
        $('#num-areas').text(`Salones formados: ${areas.length}`);

        $('#maqueta-grid, #maqueta-grid-p2').addClass('bloqueada');
        $('.wall').css('pointer-events', 'none');
        
        $(this).hide();
        $('#cancelar-identificacion-btn').show();
        
        if(areas.length > 0) $('#abrir-modal-areas-btn').show();
        $('#guardar-todo-btn').show();

        const numeroPiso = (window.edificioActualPiso === 'piso1') ? '1' : '2';
        const p = window.states.servos;
        const c = window.states.colores;
        
        const comandosServos = [p['p1'], p['p2'], p['p3'], p['p4'], p['p5'], p['p6'], p['p7'], 0, 0, 0].join(',');

        const estadoLeds = new Array(9).fill('0');
        areas.forEach(area => {
            area.forEach(cuad => { 
                if((cuad - 1) < 9) estadoLeds[cuad - 1] = '1';
            });
        });

        window.configuracionPendiente = numeroPiso == 2 ? 
        (numeroPiso + '%' + comandosServos + '%' + [c['p1'], c['p2'], c['p3'], c['p4'], c['p5'], c['p6'], c['p7'], c['p8'], c['p9']].join(',')):
        (numeroPiso + '%' + comandosServos + '%' + estadoLeds.join(','));
    });

    $('#cancelar-identificacion-btn').on('click', function() { 
        $('#modal-areas').hide();
        
        $('#maqueta-grid, #maqueta-grid-p2').removeClass('bloqueada');
        $('.wall').css('pointer-events', 'auto');
        
        $('#maqueta-container, #identificar-areas-container').hide();
        
        $('#contenedor-formulario-edificio').show();
        
        resetearMaqueta();
        window.areasGuardadasList = [];
        window.configuracionPendiente = null;
        
        $('#identificar-areas-btn').text('Identificar Áreas').show();
        $('#cancelar-identificacion-btn, #abrir-modal-areas-btn, #guardar-todo-btn').hide();
        $('#num-areas').text('');
    });

    $('#cerrar-modal-areas, #cancelar-areas').on('click', function() { $('#modal-areas').hide(); });

    $('#abrir-modal-areas-btn').on('click', function() {
        $('#selector-area').empty().append('<option value="">Seleccione un salón...</option>');
        window.areasDetectadas.forEach((area, i) => {
            $('#selector-area').append(`<option value="${i}">Salón ${i+1} (Conforma: ${area.join(', ')})</option>`);
        });
        actualizarContadorAreas();
        $('#modal-areas').show();
    });

    function actualizarContadorAreas() {
        let restantes = window.areasDetectadas.length - window.areasGuardadasList.length;
        $('#contador-areas').text(restantes);
        if(restantes > 0) $('#areas-restantes').show();
        else $('#areas-restantes').hide();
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
            $('#no-area').val(parseInt(val) + 1);
            $('#id-edificio-area').val(window.edificioActualId);
            $('#form-area-individual').show();
        } else {
            $('#form-area-individual').hide();
        }
    });

    $('#guardar-area-individual').on('click', function() {
        let formData = new FormData($('#form-area-individual')[0]);
        if(!formData.get('nombre_area') || !formData.get('encargado_area')) return alert("Complete los campos requeridos");

        const nombreEncargado = $("#encargado-area option:selected").text();
        
        window.areasGuardadasList.push({
            nombre: formData.get('nombre_area'),
            encargado: nombreEncargado,
            cuadrantes: formData.get('cuadrantes_area'),
            formDataObj: formData
        });
        
        $('#form-area-individual')[0].reset();
        $('#form-area-individual').hide();
        $('#selector-area').val('');
        
        $('#lista-areas-guardadas').empty();
        window.areasGuardadasList.forEach(a => {
            $('#lista-areas-guardadas').append(`<div style="background:#f8f9fa; border:1px solid #dee2e6; border-radius:4px; padding:10px; margin-bottom:10px;"><strong>${a.nombre}</strong><br><small>Encargado: ${a.encargado} | Conformado por: ${a.cuadrantes}</small></div>`);
        });
        $('#areas-guardadas').show();
        
        actualizarContadorAreas();
    });

    $('#guardar-todo-btn').on('click', async function() { 
        if(!confirm('¿Estás seguro de guardar toda la configuración en la base de datos?')) return;

        $(this).text('Guardando...').css('background', '#6c757d').prop('disabled', true);

        try {
            if (window.configuracionPendiente) {
                await $.post(`${API_URL}/edificio/actualizar_configuracion`, {
                    id_edificio: window.edificioActualId,
                    configuracion: window.configuracionPendiente
                });
            }

            if (window.modoEdicion) {
                await $.post(`${API_URL}/area/limpiar_edificio`, {
                    id_edificio: window.edificioActualId
                });
            }

            if (window.areasGuardadasList.length > 0) {
                for (const area of window.areasGuardadasList) {
                    area.formDataObj.set('id_edificio', window.edificioActualId);

                    await $.ajax({
                        url: `${API_URL}/area/guardar_individual`,
                        type: 'POST',
                        data: area.formDataObj,
                        processData: false, 
                        contentType: false
                    });
                }
            }

            const canvas = await html2canvas(document.getElementById('maqueta-container'), { backgroundColor: '#f8f9fa', scale: 2 });
            await $.post(`${API_URL}/edificio/guardar_maqueta`, { 
                id_edificio: window.edificioActualId, 
                imagen_base64: canvas.toDataURL('image/png') 
            });

            alert('¡Configuración guardada exitosamente!');
            location.reload(); 

        } catch (error) {
            console.error("Error al guardar:", error);
            alert('Ocurrió un error al intentar guardar los datos. Revisa la consola.');
            $(this).text('Guardar').css('background', '#28a745').prop('disabled', false);
        }
    });

    $(document).on('click', '.btn-borrar', function() {
        const id = $(this).data('id');
        if (confirm('¿Seguro que deseas borrar este edificio y sus salones?')) {
            $.post(`${API_URL}/edificio/eliminar`, { id_edificio: id }, function() { cargarDatosIniciales(); });
        }
    });

    $(document).on('click', '.btn-editar', function() {
        window.edificioActualId = $(this).data('id');
        window.edificioActualNombre = $(this).data('nombre');
        window.edificioActualPiso = $(this).data('piso');
        const configGuardada = $(this).data('config');
        
        window.modoEdicion = true;
        window.configuracionPendiente = null; 

        $('#contenedor-formulario-edificio').hide();
        $('#maqueta-container, #identificar-areas-container').show();
        $('#identificar-areas-btn').text('Reconfigurar Salones').show();
        $('#cancelar-identificacion-btn, #abrir-modal-areas-btn, #guardar-todo-btn').hide();
        
        resetearMaqueta();
        if (configGuardada) {
            let partes = configGuardada.split('%');
            if (partes.length >= 2) {
                let servosConfig = partes[1].split(',');
                
                for(let i = 1; i <= 7; i++) {
                    let idServo = 'p' + i;
                    let estado = parseInt(servosConfig[i-1]);
                    window.states.servos[idServo] = estado;
                    
                    if(estado === 1) {
                        let $wall = $(`.wall[data-id="${idServo}"]`);
                        let angulo = $wall.hasClass('wall-horizontal') ? 90 : ($wall.hasClass('bisagra-arriba') ? -90 : 90);
                        $wall.css('transform', `rotate(${angulo}deg)`);
                    }
                }
                actualizarColoresEnVivo();
            }
        }
    });

    let port;
    let writer;

    $('#btn-conectar-usb').on('click', async function() {
        try {
            port = await navigator.serial.requestPort();
            await port.open({ baudRate: 115200 });
            writer = port.writable.getWriter();
            $(this).text("✅ Maqueta Conectada").css("background", "#28a745");
        } catch (err) {
            console.error("Error al conectar:", err);
            alert("No se pudo conectar al puerto serial.");
        }
    });

    let configuracionParaCargar = null;

    $(document).on('click', '.btn-cargar', function() {
        const piso = $(this).data('piso');
        const configGuardada = $(this).data('config');
        configuracionParaCargar = configGuardada; 

        const contenedorMiniatura = $('#mini-maqueta-container');
        contenedorMiniatura.empty();
        let $maquetaClon = piso === 'piso2' ? $('#maqueta-grid-p2').clone() : $('#maqueta-grid').clone();
        $maquetaClon.css('display', 'grid');

        $maquetaClon.find('.wall').removeClass('wall').addClass('wall-static');

        if (configGuardada) {
            let partes = configGuardada.split('%');
            if (partes.length >= 2) {
                let servosConfig = partes[1].split(',').map(Number);
                
                for(let i = 1; i <= 7; i++) {
                    let estado = servosConfig[i-1];
                    if(estado === 1) {
                        let $wall = $maquetaClon.find(`[data-id="p${i}"]`);
                        let angulo = $wall.hasClass('wall-horizontal') ? 90 : ($wall.hasClass('bisagra-arriba') ? -90 : 90);
                        $wall.css('transform', `rotate(${angulo}deg)`);
                    }
                }

                let d1 = servosConfig[0] === 1, d2 = servosConfig[1] === 1, d3 = servosConfig[2] === 1;
                let d4 = servosConfig[3] === 1, d5 = servosConfig[4] === 1, d6 = servosConfig[5] === 1, d7 = servosConfig[6] === 1;
                let grupos = [];

                if (piso === 'piso2') {
                    let parent = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
                    function find(i) { return parent[i] === i ? i : (parent[i] = find(parent[i])); }
                    function union(i, j) { 
                        let rootI = find(i), rootJ = find(j);
                        if(rootI !== rootJ) parent[rootI] = rootJ;
                    }
                    if(d1) union(1, 2); if(d2) union(2, 3); if(d3) union(3, 4);
                    if(d4) union(6, 7); if(d5) union(8, 9); if(d6) union(1, 5); if(d7) union(5, 6);

                    let map = {};
                    for(let i = 1; i <= 9; i++) {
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

                $maquetaClon.find('.room-btn:not(.pasillo-static)').css({'box-shadow': '', 'background-color': '#ccc'});

                grupos.forEach((grupo) => {
                    let color = '#ccc';
                    let minId = Math.min(...grupo);
                    
                    if (piso === 'piso2') {
                        if (minId === 1) color = '#FFD54F'; else if (minId === 2) color = '#AED581';
                        else if (minId === 3) color = '#64B5F6'; else if (minId === 4) color = '#FF8A65';
                        else if (minId === 5) color = '#81C784'; else if (minId === 6) color = '#BA68C8';
                        else if (minId === 7) color = '#FFB74D'; else if (minId === 8) color = '#4DD0E1';
                        else if (minId === 9) color = '#F06292';
                    } else {
                        if (minId === 1) color = '#FFD54F'; else if (minId === 2) color = '#AED581';
                        else if (minId === 3) color = '#64B5F6'; else if (minId === 5) color = '#81C784';
                        else if (minId === 6) color = '#BA68C8'; else if (minId === 7) color = '#FFB74D';
                        else if (minId === 8) color = '#4DD0E1';
                    }

                    grupo.forEach(id => {
                        let btnSelector = piso === 'piso2' ? `#btn2-${id}` : `#btn-${id}`;
                        let $btn = $maquetaClon.find(btnSelector);
                        if ($btn.length) {
                            $btn.css('background-color', color);
                            if (grupo.length > 1) $btn.css('box-shadow', `0 0 15px ${color}`);
                        }
                    });
                });
            }
        }

        $maquetaClon.removeAttr('id');
        $maquetaClon.find('*').removeAttr('id'); 
        
        let $wrapper = $('<div class="mini-maqueta-wrapper"></div>').append($maquetaClon);
        contenedorMiniatura.append($wrapper);

        $('#modal-cargar').show();
    });

    $('#cerrar-modal-cargar, #cancelar-carga-btn').on('click', function() {
        $('#modal-cargar').hide();
    });

    // Evento para Confirmar la Carga y Enviar por Serial en formato JSON
    $('#confirmar-carga-btn').on('click', async function() {
        if (!writer) {
            alert("¡Error! La maqueta no está conectada. Por favor conecta el puerto USB primero.");
            $('#modal-cargar').hide();
            return;
        }

        try {
            if (configuracionParaCargar) {
                // Separamos la configuración que viene de la BD (ej. "2%1,0...%FFD54F,AED581...")
                let partes = configuracionParaCargar.split('%');
                
                if (partes.length >= 3) {
                    let edificioNum = parseInt(partes[0]);
                    
                    // 1. SERVOS: Convertimos la cadena de la BD a un array de enteros (1 y 0)
                    let servosArray = partes[1].split(',').map(Number);
                    
                    let ledsData;

                    // 2. LEDS: Dependiendo del piso, armamos la estructura
                    if (edificioNum === 1) {
                        // Edificio 1: lista simple de 1 y 0
                        ledsData = partes[2].split(',').map(Number);
                        
                    } else if (edificioNum === 2) {
                        // Edificio 2: Convertir Hex a Matriz RGB de 3x7
                        let coloresHex = partes[2].split(',');
                        let matrizRGB = [];
                        
                        // Iteramos exactamente 7 veces para armar la matriz 3x7 para los NeoPixel
                        for (let i = 0; i < 7; i++) {
                            let hex = coloresHex[i] || "000000"; // Por si algún color viene vacío, ponemos negro
                            hex = hex.replace('#', ''); // Limpiamos el # por si acaso
                            
                            // Extraemos los canales R, G y B
                            let r = parseInt(hex.substring(0, 2), 16) || 0;
                            let g = parseInt(hex.substring(2, 4), 16) || 0;
                            let b = parseInt(hex.substring(4, 6), 16) || 0;
                            
                            // Guardamos como un array de 3 elementos (byte)
                            matrizRGB.push([r, g, b]);
                        }
                        ledsData = matrizRGB;
                    }

                    // 3. ARMADO DEL PAYLOAD JSON
                    let payloadJSON = {
                        edificio: edificioNum,
                        servos: servosArray,
                        leds: ledsData
                    };

                    // Convertimos el objeto a un string JSON y agregamos un salto de línea al final
                    // (El ESP32 suele usar el salto de línea '\n' para saber cuándo terminó de recibir el mensaje)
                    const jsonString = JSON.stringify(payloadJSON) + '\n';
                    
                    // Enviamos los datos
                    const data = new TextEncoder().encode(jsonString);
                    await writer.write(data);
                    
                    alert("Diseño enviado a la maqueta exitosamente.");
                } else {
                    alert("Error: La configuración guardada no tiene el formato esperado.");
                }
            }
            $('#modal-cargar').hide();
        } catch (err) {
            console.error("Error al enviar datos:", err);
            alert("Ocurrió un error al intentar enviar el diseño por USB.");
        }
    });

});