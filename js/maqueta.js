const API_URL = 'http://localhost/Maqueta/rest/public';
// ====== VARIABLES GLOBALES ======
window.edificioActualId = null;
window.edificioActualNombre = null;
window.edificioActualPiso = null;
window.modoEdicion = false;
window.areasDetectadas = [];
window.areasGuardadasList = [];
window.states = { servos: { p1: 0, p2: 0, p3: 0, p4: 0, p5: 0 } };

$(document).ready(function() {
    
    // 1. CARGA INICIAL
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
                                <button type="button" class="btn-editar" data-id="${e.id_edificio}" data-nombre="${e.edificio_nombre}" data-piso="${e.edificio_piso}" style="background:#007bff; padding:6px 12px; font-size:0.85em; color:white; border:none; border-radius:4px;">Editar</button>
                                <button type="button" class="btn-borrar" data-id="${e.id_edificio}" style="background:#dc3545; padding:6px 12px; font-size:0.85em; color:white; border:none; border-radius:4px;">Borrar</button>
                            </div>
                        </td>
                    </tr>`;
                });
            }
            $('#tabla-edificios').html(html);
        });
    }

    // 2. CREAR EDIFICIO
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

    // 3. MAQUETA: LÓGICA DE PUERTAS Y COLORES
    function resetearMaqueta() {
        window.states = { servos: { p1: 0, p2: 0, p3: 0, p4: 0, p5: 0 } };
        document.querySelectorAll('.wall').forEach(wall => { wall.style.transform = 'rotate(0deg)'; });
        
        $('#maqueta-grid').removeClass('bloqueada');
        $('.wall').css('pointer-events', 'auto');
        $('#identificar-areas-btn').show();
        $('#cancelar-identificacion-btn, #abrir-modal-areas-btn').hide();
        $('#num-areas').text('');
        
        actualizarColoresEnVivo();
    }

    // Lógica para pintar las habitaciones en vivo
    function actualizarColoresEnVivo() {
        const p = window.states.servos;
        let d1 = p['p1'] === 1, d2 = p['p2'] === 1;
        let d3 = p['p3'] === 1, d4 = p['p4'] === 1, d5 = p['p5'] === 1;

        let grupos = [];
        
        // Evaluar Fila Superior
        let g = [1];
        if(d1) g.push(2); else { grupos.push(g); g = [2]; }
        if(d2) g.push(3); else { grupos.push(g); g = [3]; }
        grupos.push(g);

        // NOTA: EL PASILLO (4) YA NO SE AGREGA A LOS GRUPOS

        // Evaluar Fila Inferior
        g = [5];
        if(d3) g.push(6); else { grupos.push(g); g = [6]; }
        if(d4) g.push(7); else { grupos.push(g); g = [7]; }
        if(d5) g.push(8); else { grupos.push(g); g = [8]; }
        grupos.push(g);

        window.areasDetectadas = grupos;

        // Limpiar (solo las que no son pasillo)
        $('.room-btn:not(#btn-4)').css({'box-shadow': '', 'transform': ''});

        // Pintar según las reglas especificadas
        grupos.forEach((grupo) => {
            let color = '#ccc';
            if (grupo.includes(1)) color = '#FFD54F';      // Amarillo
            else if (grupo.includes(2)) color = '#AED581'; // Verde Claro
            else if (grupo.includes(3)) color = '#64B5F6'; // Azul
            else if (grupo.includes(5)) color = '#81C784'; // Verde Oscuro
            else if (grupo.includes(6)) color = '#BA68C8'; // Morado
            else if (grupo.includes(7)) color = '#FFB74D'; // Naranja
            else if (grupo.includes(8)) color = '#4DD0E1'; // Cyan

            grupo.forEach(id => {
                const btn = document.getElementById(`btn-${id}`);
                if (btn) {
                    btn.style.backgroundColor = color;
                    if (grupo.length > 1) btn.style.boxShadow = `0 0 15px ${color}`;
                }
            });
        });
    }

    // Clic en Puertas Verdes
    $(document).on('click', '.wall', function() {
        if ($('#maqueta-grid').hasClass('bloqueada')) return;
        
        const id = $(this).data('id');
        const currentState = window.states.servos[id] || 0;
        const newState = currentState === 0 ? 1 : 0;
        
        // Girar solo a la derecha
        let angulo = 0;
        if(newState === 1) { angulo = $(this).hasClass('bisagra-arriba') ? -90 : 90; }

        $(this).css('transform', `rotate(${angulo}deg)`);
        window.states.servos[id] = newState;

        actualizarColoresEnVivo();
    });

    // 4. CONFIRMAR ÁREAS Y ENVIAR AL BACKEND
    $('#identificar-areas-btn').on('click', function() {
        const areas = window.areasDetectadas;
        $('#num-areas').text(`Salones formados: ${areas.length}`);

        $('#maqueta-grid').addClass('bloqueada');
        $('.wall').css('pointer-events', 'none');
        
        $(this).hide();
        $('#cancelar-identificacion-btn').show();
        if(areas.length > 0) $('#abrir-modal-areas-btn').show();

        // Mandar formato Piso%Servos%LEDs a la BD
        const numeroPiso = (window.edificioActualPiso === 'piso1') ? '1' : '2';
        const p = window.states.servos;
        
        // Array de 10 servos (usamos 5)
        const comandosServos = [p['p1'], p['p2'], p['p3'], p['p4'], p['p5'], 0,0,0,0,0].join(',');

        // Array de 9 LEDs (usamos 8, el 4 siempre estará apagado "0" porque lo quitamos de los grupos)
        const estadoLeds = new Array(9).fill('0');
        areas.forEach(area => {
            area.forEach(cuad => { estadoLeds[cuad - 1] = '1'; });
        });

        const configuracion = numeroPiso + '%' + comandosServos + '%' + estadoLeds.join('');
        
        $.post(`${API_URL}/edificio/actualizar_configuracion`, {
            id_edificio: window.edificioActualId,
            configuracion: configuracion
        });
    });

    $('#cancelar-identificacion-btn').on('click', function() { resetearMaqueta(); });

    // 5. FLUJO DE GUARDADO INDIVIDUAL
    $('#abrir-modal-areas-btn').on('click', function() {
        window.areasGuardadasList = [];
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
        if(window.modoEdicion) formData.append('modo_edicion', '1');

        if(!formData.get('nombre_area') || !formData.get('encargado_area')) return alert("Complete los campos requeridos");

        $.ajax({
            url: `${API_URL}/area/guardar_individual`,
            type: 'POST',
            data: formData,
            processData: false, contentType: false,
            success: function(res) {
                const nombreEncargado = $("#encargado-area option:selected").text();
                window.areasGuardadasList.push({
                    nombre: formData.get('nombre_area'),
                    encargado: nombreEncargado,
                    cuadrantes: formData.get('cuadrantes_area')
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
                
                if(window.areasDetectadas.length === window.areasGuardadasList.length) {
                    $('#finalizar-registro').show().text('Guardando imagen...').css('background', '#28a745');
                    html2canvas(document.getElementById('maqueta-container'), { backgroundColor: '#f8f9fa', scale: 2 }).then(canvas => {
                        $.post(`${API_URL}/edificio/guardar_maqueta`, { id_edificio: window.edificioActualId, imagen_base64: canvas.toDataURL('image/png') })
                        .done(() => { $('#finalizar-registro').text('Finalizar Registro').css('background', '#1a472a'); });
                    });
                }
            }
        });
    });

    $('#cerrar-modal-areas, #cancelar-areas').on('click', function() { $('#modal-areas').hide(); });
    $('#finalizar-registro').on('click', function() { if(confirm('¿Finalizar?')) location.reload(); });

    // 6. EDITAR Y BORRAR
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
        window.modoEdicion = true;

        $('#contenedor-formulario-edificio').hide();
        $('#maqueta-container, #identificar-areas-container').show();
        $('#identificar-areas-btn').text('Reconfigurar Salones');
        resetearMaqueta();
    });
});