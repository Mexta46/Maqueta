const API_URL = 'http://localhost/Maqueta/rest/public';

window.edificioActualId = null;
window.edificioActualNombre = null;
window.edificioActualPiso = null;
window.modoEdicion = false;
window.areasDetectadas = [];
window.areasGuardadasList = [];
window.states = { servos: {}, leds: new Array(9).fill(0) };
window.puertas = {};

$(document).ready(function() {
    
    cargarDatosIniciales();

    function cargarDatosIniciales() {
        $.get(`${API_URL}/datos_iniciales`, function(data) {
            // Llenar select de personal
            let options = '<option value="">Seleccione encargado</option>';
            data.personal.forEach(p => {
                options += `<option value="${p.id_personal}">${p.nombre_completo}</option>`;
            });
            $('#encargado-area').html(options);

            // Llenar tabla de edificios (Lógica compleja replicada del PHP original)
            let html = '';
            if(data.edificios.length === 0) {
                html = '<tr><td colspan="6" style="text-align:center;">No hay edificios registrados</td></tr>';
            } else {
                data.edificios.forEach(e => {
                    // Procesar las áreas_info que vienen agrupadas por el concat de MYSQL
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

                                // Columna de Imágenes
                                if(imagen && imagen !== 'Sin imagen') {
                                    imagenesHtml += `<div style="text-align:center;"><img src="uploads/areas/${imagen}" style="width:100px; height:100px; object-fit:cover; border-radius:6px; border:2px solid #dee2e6;"><div style="font-size:0.8em; color:#6c757d; margin-top:4px;">${nombre_area}</div></div>`;
                                } else {
                                    imagenesHtml += `<div style="text-align:center;"><div style="width:100px; height:100px; background:#e9ecef; border:2px solid #dee2e6; border-radius:6px; display:flex; align-items:center; justify-content:center;">Sin imagen</div><div style="font-size:0.8em; color:#6c757d; margin-top:4px;">${nombre_area}</div></div>`;
                                }

                                // Columna de Detalles
                                detallesHtml += `<div style="background:#f8f9fa; border:1px solid #dee2e6; border-radius:4px; padding:10px; margin-bottom:8px;">
                                    <div style="margin-bottom:4px; font-size:0.9em;"><strong>${nombre_area}</strong></div>
                                    <div style="margin-bottom:4px; font-size:0.9em;"><strong>Encargado:</strong> ${nombre_personal}</div>
                                    <div style="margin-bottom:4px; font-size:0.9em;"><strong>Secciones:</strong> ${cuadrantes}</div>
                                    <div style="margin-bottom:4px; font-size:0.9em;"><strong>Número de Área:</strong> ${no_area}</div>
                                </div>`;
                            }
                        });
                        imagenesHtml += '</div>';
                        detallesHtml += '</div>';
                    }

                    // Maqueta img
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
                                <button type="button" class="btn-editar" data-id="${e.id_edificio}" data-nombre="${e.edificio_nombre}" data-piso="${e.edificio_piso}" style="background:#007bff; padding:6px 12px; font-size:0.85em;">Editar</button>
                                <button type="button" class="btn-borrar" data-id="${e.id_edificio}" style="background:#dc3545; padding:6px 12px; font-size:0.85em;">Borrar</button>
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

    function verificarRestricciones(wallNumber, newAngle) {
        const p = window.states.servos;
        const puerta1 = p['0px33.3%'] ? p['0px33.3%'] : 0;
        const puerta3 = p['33.3%0px'] ? p['33.3%0px'] : 0;
        const puerta4 = p['33.3%33.3%'] ? p['33.3%33.3%'] : 0;
        const puerta7 = p['66.6%66.6%'] ? p['66.6%66.6%'] : 0;
        const puerta8 = p['66.6%100%'] ? p['66.6%100%'] : 0;
        const puerta10 = p['100%66.6%'] ? p['100%66.6%'] : 0;

        if (wallNumber === 4) {
            if (puerta1 !== 0) return false;
            if (puerta3 !== 0) {
                if (newAngle === 0 || newAngle === -90) return true;
                return 'returnToZero';
            }
            return true;
        }
        if (wallNumber === 7) {
            if (puerta8 !== 0) return false;
            if (puerta10 !== 0) {
                if (newAngle === 90) return true;
                return 'returnToZero';
            }
            return true;
        }
        if (wallNumber === 1 && (puerta4 === -90 || puerta4 === -180)) return false;
        if (wallNumber === 3 && puerta4 === -180) return false;
        if (wallNumber === 8 && (puerta7 === 90 || puerta7 === 180)) return false;
        if (wallNumber === 10 && puerta7 === 180) return false;

        return true;
    }

    function actualizarPuertasGlobal() {
        const mapping = {
            '0px33.3%': 'puerta1', '0px66.6%': 'puerta2', '33.3%0px': 'puerta3',
            '33.3%33.3%': 'puerta4', '33.3%100%': 'puerta5', '66.6%0px': 'puerta6',
            '66.6%66.6%': 'puerta7', '66.6%100%': 'puerta8', '100%33.3%': 'puerta9', '100%66.6%': 'puerta10'
        };
        window.puertas = {};
        for (const [pos, nombre] of Object.entries(mapping)) {
            window.puertas[nombre] = window.states.servos[pos] || 0;
        }
        actualizarFlechasIndicadoras();
    }

    function actualizarFlechasIndicadoras() {
        const mapping = {'0px33.3%': 1, '0px66.6%': 2, '33.3%0px': 3, '33.3%33.3%': 4, '33.3%100%': 5, '66.6%0px': 6, '66.6%66.6%': 7, '66.6%100%': 8, '100%33.3%': 9, '100%66.6%': 10};
        document.querySelectorAll('.wall').forEach(wall => {
            const wallPosition = wall.style.top + wall.style.left;
            const wallNumber = mapping[wallPosition];
            const currentAngle = window.states.servos[wallPosition] || 0;
            const arrowIndicator = wall.querySelector('.arrow-indicator');
            if (arrowIndicator) {
                arrowIndicator.classList.remove('clockwise', 'counterclockwise');
                arrowIndicator.style.display = 'flex';
                if (currentAngle === 0) {
                    if (wallNumber === 4) arrowIndicator.classList.add('counterclockwise');
                    else if (wallNumber === 7) arrowIndicator.classList.add('clockwise');
                    else if ([3, 6, 9, 10].includes(wallNumber)) arrowIndicator.classList.add('counterclockwise');
                    else arrowIndicator.classList.add('clockwise');
                } else {
                    if (currentAngle > 0) arrowIndicator.classList.add('clockwise');
                    else arrowIndicator.classList.add('counterclockwise');
                }
            }
        });
    }

    function resetearMaqueta() {
        window.states = { servos: {}, leds: new Array(9).fill(0) };
        document.querySelectorAll('.wall').forEach(wall => {
            const wallPosition = wall.style.top + wall.style.left;
            const wallNumber = parseInt(wall.querySelector('.wall-number').textContent);
            window.states.servos[wallPosition] = 0;
            if (wallNumber === 7) wall.style.transform = 'rotate(180deg)';
            else wall.style.transform = 'rotate(0deg)';
        });
        actualizarPuertasGlobal();
        
        // Quitar bloqueos y resaltados
        $('.grid-container').removeClass('bloqueada');
        $('.wall').css({'pointerEvents':'', 'opacity':''});
        $('.green-button').removeClass('area-activa').addClass('off').text((i) => i+1).css({'background-color':'', 'border-color':'', 'font-size':'', 'color':''});
        $('#identificar-areas-btn').show();
        $('#cancelar-identificacion-btn, #abrir-modal-areas-btn').hide();
        $('#num-areas').text('');
    }

    $(document).on('click', '.wall', function() {
        if ($('.grid-container').hasClass('bloqueada')) return;
        const wall = $(this);
        const wallPosition = wall[0].style.top + wall[0].style.left;
        const currentAngle = window.states.servos[wallPosition] || 0;
        const wallNumber = parseInt(wall.find('.wall-number').text());
        
        let newAngle;
        if (wallNumber === 4) {
            if (currentAngle === 0) newAngle = -90;
            else if (currentAngle === -90) newAngle = -180;
            else newAngle = 0;
        } else if (wallNumber === 7) {
            if (currentAngle === 0) newAngle = 90;
            else if (currentAngle === 90) newAngle = 180;
            else newAngle = 0;
        } else {
            const rotationDirection = [3, 6, 9, 10].includes(wallNumber) ? -90 : 90;
            newAngle = currentAngle === 0 ? rotationDirection : 0;
        }

        const restrictionResult = verificarRestricciones(wallNumber, newAngle);
        
        if (restrictionResult === true) {
            wall.css('transform', `rotate(${wallNumber === 7 ? newAngle + 180 : newAngle}deg)`);
            window.states.servos[wallPosition] = newAngle;
            actualizarPuertasGlobal();
        } else if (restrictionResult === 'returnToZero') {
            wall.css('transform', `rotate(${wallNumber === 7 ? 180 : 0}deg)`);
            window.states.servos[wallPosition] = 0;
            actualizarPuertasGlobal();
        } else {
            alert('Movimiento no permitido debido a restricciones de colisión');
        }
    });

    $('#identificar-areas-btn').on('click', function() {
        const p = window.puertas;
        let areas = [];

        // Área 1
        if ((p.puerta3 === -90 && p.puerta1 === 90) || (p.puerta3 === -90 && p.puerta4 === -90) || (p.puerta4 === -180)) areas.push([1]);
        // Área 2
        if ((p.puerta1 === 90 && p.puerta2 === 90) || (p.puerta4 === 90 && p.puerta2 === 90)) areas.push([2]);
        // Área 3
        if ((p.puerta2 === 90 && p.puerta5 === 90)) areas.push([3]);
        // Área 4
        if ((p.puerta3 === -90 && p.puerta4 === 0 && p.puerta6 === -90)) areas.push([4]);
        // Área 5,8
        if (p.puerta4 === 0 && p.puerta7 === 90 && p.puerta9 === -90 && p.puerta10 === -90) areas.push([5,8]);
        // Área 5
        if (p.puerta4 === 0 && p.puerta7 === 0) areas.push([5]);
        // Área 8
        if (p.puerta9 === -90 && p.puerta7 === 0 && p.puerta10 === -90) areas.push([8]);
        // Área 6
        if ((p.puerta5 === 90 && p.puerta7 === 0 && p.puerta8 === 90) || (p.puerta5 === 90 && p.puerta7 === 90)) areas.push([6]);
        // Área 7
        if ((p.puerta6 === -90 || p.puerta6 === 90) && (p.puerta9 === -90 || p.puerta9 === 90)) areas.push([7]);
        // Área 9
        if ((p.puerta8 === 90 && p.puerta10 === -90) || (p.puerta7 === 90 && p.puerta10 === -90) || (p.puerta7 === 180)) areas.push([9]);

        // Combinadas
        if ((p.puerta1 === 0 && p.puerta2 === 0 && p.puerta3 === -90 && p.puerta4 === 0 && p.puerta5 === 90)) areas.push([1,2,3]);
        if ((p.puerta1 === 0 && p.puerta2 === 90 && p.puerta3 === -90 && p.puerta4 === 0)) areas.push([1,2]);
        if ((p.puerta1 === 90 && p.puerta2 === 0 && p.puerta4 === 0 && p.puerta5 === 90) || (p.puerta1 === 0 && p.puerta2 === 0 && p.puerta4 === 90 && p.puerta5 === 90) || (p.puerta1 === 0 && p.puerta2 === 0 && p.puerta4 === -90 && p.puerta5 === 90)) areas.push([2,3]);
        if ((p.puerta3 === -90 && p.puerta4 === 90 && p.puerta6 === -90 && p.puerta7 === 0)) areas.push([4,5]);
        if ((p.puerta6 === -90 && p.puerta7 === 0 && p.puerta8 === 90 && p.puerta9 === 0 && p.puerta10 === 0)) areas.push([7,8,9]);
        if ((p.puerta6 === -90 && p.puerta7 === 0 && p.puerta9 === 0 && p.puerta10 === -90)) areas.push([7,8]);
        if ((p.puerta7 === 0 && p.puerta8 === 90 && p.puerta9 === -90 && p.puerta10 === 0)) areas.push([8,9]);
        if ((p.puerta1 === 90 && p.puerta3 === 0 && p.puerta4 === 0 && p.puerta6 === 0 && p.puerta9 === -90)) areas.push([1,4,7]);
        if ((p.puerta1 === 90 && p.puerta3 === 0 && p.puerta4 === 0 && p.puerta9 === -90)) areas.push([1,4]);
        if ((p.puerta3 === -90 && p.puerta4 === 0 && p.puerta6 === 0 && p.puerta9 === -90)) areas.push([4,7]);
        if ((p.puerta2 === 90 && p.puerta5 === 0 && p.puerta7 === 0 && p.puerta8 === 0 && p.puerta10 === -90)) areas.push([3,6,9]);
        if ((p.puerta2 === 90 && p.puerta5 === 0 && p.puerta7 === 0 && p.puerta8 === 90) || (p.puerta2 === 90 && p.puerta5 === 0 && p.puerta7 === 90)) areas.push([3,6]);
        if ((p.puerta5 === 90 && p.puerta7 === 0 && p.puerta8 === 0 && p.puerta10 === -90)) areas.push([6,9]);

        // Priorización
        let cuadrantesOcupados = new Set();
        let areasPriorizadas = [];
        areas.sort((a, b) => b.length - a.length);
        for (let area of areas) {
            let cuadrantesArea = new Set(area);
            let haySuperposicion = false;
            for (let cuadrante of cuadrantesArea) {
                if (cuadrantesOcupados.has(cuadrante)) { haySuperposicion = true; break; }
            }
            if (!haySuperposicion) {
                areasPriorizadas.push(area);
                for (let cuadrante of cuadrantesArea) cuadrantesOcupados.add(cuadrante);
            }
        }
        
        window.areasDetectadas = areasPriorizadas;
        $('#num-areas').text(`Áreas detectadas: ${window.areasDetectadas.length}`);

        // Visualización de colores original
        const coloresAreas = ['#28a745', '#007bff', '#ffc107', '#dc3545', '#17a2b8', '#6f42c1', '#fd7e14', '#20c997', '#e83e8c'];
        let cuadranteToArea = {}, cuadranteToColor = {};
        window.areasDetectadas.forEach((area, i) => {
            area.forEach(cuad => {
                cuadranteToArea[cuad] = i + 1;
                cuadranteToColor[cuad] = coloresAreas[i % coloresAreas.length];
            });
        });

        $('.green-button').each(function(idx) {
            const c = idx + 1;
            if (cuadranteToArea[c]) {
                $(this).addClass('area-activa').removeClass('off').text(cuadranteToArea[c]).css({'background-color': cuadranteToColor[c], 'border-color': cuadranteToColor[c], 'font-size': '16px', 'color': 'white'});
            }
        });

        // Bloqueo
        $('.grid-container').addClass('bloqueada');
        $('.wall').css({'pointerEvents':'none', 'opacity':'0.5'});
        
        $(this).hide();
        $('#cancelar-identificacion-btn').show();
        if(window.areasDetectadas.length > 0) $('#abrir-modal-areas-btn').show();
    });

    $('#cancelar-identificacion-btn').on('click', function() {
        $('.grid-container').removeClass('bloqueada');
        $('.wall').css({'pointerEvents':'', 'opacity':''});
        $('.green-button').removeClass('area-activa').addClass('off').text((i) => i+1).css({'background-color':'', 'border-color':'', 'font-size':'', 'color':''});
        $('#num-areas').text('');
        $(this).hide();
        $('#abrir-modal-areas-btn').hide();
        $('#identificar-areas-btn').show();
    });

    $('#abrir-modal-areas-btn').on('click', function() {
        window.areasGuardadasList = [];
        $('#selector-area').empty().append('<option value="">Seleccione un área...</option>');
        window.areasDetectadas.forEach((area, i) => {
            $('#selector-area').append(`<option value="${i}">Área ${i+1} (Secciones: ${area.join(',')})</option>`);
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
            // Verificar si ya se guardó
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
                
                // Actualizar lista visual
                $('#lista-areas-guardadas').empty();
                window.areasGuardadasList.forEach(a => {
                    $('#lista-areas-guardadas').append(`<div style="background:#f8f9fa; border:1px solid #dee2e6; border-radius:4px; padding:10px; margin-bottom:10px;"><strong>${a.nombre}</strong><br><small>Encargado: ${a.encargado} | Secciones: ${a.cuadrantes}</small></div>`);
                });
                $('#areas-guardadas').show();
                
                actualizarContadorAreas();
                
                if(window.areasDetectadas.length === window.areasGuardadasList.length) {
                    $('#finalizar-registro').show().text('Guardando imagen...').css('background', '#28a745');
                    guardarImagenMaquetaAutomaticamente();
                }
            }
        });
    });

    $('#cerrar-modal-areas, #cancelar-areas').on('click', function() { $('#modal-areas').hide(); });

    function guardarImagenMaquetaAutomaticamente() {
        const maqueta = document.getElementById('maqueta-container');
        html2canvas(maqueta, { backgroundColor: '#f8f9fa', scale: 2 }).then(canvas => {
            const base64 = canvas.toDataURL('image/png');
            $.post(`${API_URL}/edificio/guardar_maqueta`, { id_edificio: window.edificioActualId, imagen_base64: base64 })
            .done(function() {
                $('#finalizar-registro').text('Finalizar Registro').css('background', '#1a472a');
            });
        });
    }

    $('#finalizar-registro').on('click', function() {
        if(confirm('¿Desea finalizar el registro?')) location.reload();
    });

    $(document).on('click', '.btn-borrar', function() {
        const id = $(this).data('id');
        if (confirm('¿Seguro que deseas borrar este edificio y sus áreas?')) {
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
        $('#identificar-areas-btn').text('Reconfigurar Áreas');
        
        $('#info-edicion-container').html(`
            <div style="background: #e3f2fd; border: 1px solid #2196f3; border-radius: 8px; padding: 15px; margin-bottom: 20px; color: #1976d2;">
                <strong>Editando edificio:</strong> ${window.edificioActualNombre} (${window.edificioActualPiso})<br>
                <small>Configure las puertas y haga clic en "Reconfigurar Áreas" para detectar nuevas áreas</small>
            </div>
        `);
        resetearMaqueta();
    });
});