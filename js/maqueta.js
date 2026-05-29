const API_URL = 'http://localhost/Maqueta/rest/public';
window.edificioActualId = null;
window.edificioActualPiso = null;
window.edificioActualIdPiso = null; 
window.areasDetectadas = [];
window.listaPersonal = []; 
window.currentRawAreas = ""; 
window.currentRawPersonal = ""; 
window.modalEdificioActivo = null;
window.ultimoPisosSincronizacion = [];
window.states = { servos: { p1: 0, p2: 0, p3: 0, p4: 0, p5: 0, p6: 0, p7: 0, p8: 0 } };
window.tipoEdificioActivo = 'E'; // A = Edificio A, E = Edificio E

function normalizarTipoEdificio(tipo) {
    const t = String(tipo ?? '').trim().toUpperCase();

    // Compatibilidad por si todavía existen registros anteriores con números.
    if (t === '1') return 'A';
    if (t === '2') return 'E';

    return t;
}

function tipoEdificioParaEsp32(tipo) {
    const t = normalizarTipoEdificio(tipo);

    // Los ESP32 se dejan recibiendo el código numérico anterior para no romper el firmware.
    if (t === 'A') return 1;
    if (t === 'E') return 2;

    return t;
}

function obtenerIdsEsp32PorTipoEdificio(tipo) {
    const t = normalizarTipoEdificio(tipo);

    if (t === 'A') return [1, 2];
    if (t === 'E') return [3, 4];

    return [];
}

function enviarEstadoLucesEsp32(ip, activo) {
    if (!ip) return;

    fetch(`http://${ip}/luces`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ activo: !!activo })
    }).catch(() => {});
}

function apagarLucesPorEsp32Directo(tipoEdificio) {
    const tipoNormalizado = normalizarTipoEdificio(tipoEdificio);
    const idsPermitidos = obtenerIdsEsp32PorTipoEdificio(tipoNormalizado);

    if (idsPermitidos.length === 0) {
        return $.Deferred().resolve().promise();
    }

    return $.get(`${API_URL}/esp32/listar`).done(function(res) {
        if (!res || !res.success || !Array.isArray(res.esp32)) return;

        res.esp32.forEach(esp => {
            const idEsp = parseInt(esp.IdEsp);
            const ip = esp.DireccionIp || '';

            if (idsPermitidos.includes(idEsp) && ip) {
                enviarEstadoLucesEsp32(ip, false);
            }
        });
    }).fail(function() {
        // Si no se puede leer la tabla Esp32, simplemente no bloqueamos la interfaz.
    });
}

function apagarLucesSiNoHayConfiguracionActiva(tipoEdificio) {
    const tipoNormalizado = normalizarTipoEdificio(tipoEdificio);

    if (!esEdificioConMaqueta(tipoNormalizado)) return;

    $.get(`${API_URL}/edificios_configuraciones/${tipoNormalizado}`)
        .done(function(data) {
            const tieneActiva = Array.isArray(data) && data.some(ed => String(ed.Seleccionado) === '1');

            if (!tieneActiva) {
                window.cambiarLucesEdificio(tipoNormalizado, false);
            }
        })
        .fail(function() {
            window.cambiarLucesEdificio(tipoNormalizado, false);
        });
}

function esEdificioA(tipo = window.tipoEdificioActivo) {
    return normalizarTipoEdificio(tipo) === 'A';
}

function esEdificioE(tipo = window.tipoEdificioActivo) {
    return normalizarTipoEdificio(tipo) === 'E';
}

function esEdificioConMaqueta(tipo = window.tipoEdificioActivo) {
    const t = normalizarTipoEdificio(tipo);
    return t === 'A' || t === 'E';
}

function asegurarElementosModalConfiguraciones() {
    const $modal = $('#modal-edificios-inactivos');
    const $contenedor = $modal.children('div').first();

    if (!$modal.length || !$contenedor.length) return;

    const $h2 = $contenedor.children('h2').first();
    if ($h2.length && !$h2.attr('id')) {
        $h2.attr('id', 'titulo-modal-configuraciones');
    }

    const $parrafo = $contenedor.children('p').first();
    if ($parrafo.length && !$parrafo.attr('id')) {
        $parrafo.attr('id', 'descripcion-modal-configuraciones');
    }

    if (!$('#configuracion-activa-edificio').length) {
        const htmlActiva = `
            <div id="configuracion-activa-edificio" style="display:none; background:#e8f5e9; border-left:5px solid #28a745; color:#1a472a; padding:10px 14px; border-radius:6px; margin-bottom:15px; font-weight:bold;"></div>
        `;
        $('#descripcion-modal-configuraciones').after(htmlActiva);
    }
}

function mostrarConfiguracionActiva(data) {
    asegurarElementosModalConfiguraciones();

    const activa = (data || []).find(ed => String(ed.Seleccionado) === '1');

    if (activa) {
        $('#configuracion-activa-edificio')
            .show()
            .html(`Configuración activa: <span id="nombre-configuracion-activa">${activa.edificio_nombre}</span>`);
    } else {
        $('#configuracion-activa-edificio')
            .show()
            .html('Configuración activa: <span id="nombre-configuracion-activa">Sin configuración activa</span>');
    }
}

function cargarListaConfiguracionesBasicas(tipo) {
    const tipoNormalizado = normalizarTipoEdificio(tipo);
    const tbody = $('#lista-inactivos-body');

    tbody.html(`
        <tr>
            <td colspan="3" style="padding:18px; color:#777; text-align:center;">
                Cargando configuraciones...
            </td>
        </tr>
    `);

    $.get(`${API_URL}/edificios_configuraciones/${tipoNormalizado}`)
        .done(function(data) {
            if (!Array.isArray(data)) {
                console.error('Respuesta inesperada en configuraciones básicas:', data);
                tbody.html(`
                    <tr>
                        <td colspan="3" style="padding:18px; color:#b00020; text-align:center;">
                            No se pudo interpretar la lista de configuraciones.
                        </td>
                    </tr>
                `);
                mostrarConfiguracionActiva([]);
                return;
            }

            tbody.empty();
            mostrarConfiguracionActiva(data);

            if (data.length === 0) {
                tbody.append(`
                    <tr>
                        <td colspan="3" style="padding:18px; color:#777; text-align:center;">
                            Aún no hay configuraciones registradas para este edificio.
                        </td>
                    </tr>
                `);
                return;
            }

            data.forEach(ed => {
                let isSelected = ed.Seleccionado == 1;

                let bgStyle = isSelected
                    ? 'background-color: #e8f5e9; border-left: 6px solid #28a745;'
                    : 'background-color: white; border-left: 6px solid transparent;';

                let btnSeleccionar = isSelected
                    ? `<span style="background: #28a745; color: white; padding: 4px 10px; border-radius: 4px; font-size: 0.85em; font-weight: bold; display: inline-block; margin-bottom: 5px;">★ ACTIVA</span>`
                    : `<button class="btn-seleccionar-config" data-id="${ed.IdEdificio}" data-tipo="${tipoNormalizado}" style="background:#ff9500; color:white; border:none; padding:4px 10px; border-radius:4px; cursor:pointer; font-size:0.85em; font-weight: bold; margin-bottom: 5px;">Activar</button>`;

                tbody.append(`
                    <tr style="${bgStyle}">
                        <td colspan="3" style="padding:15px; border-bottom: 1px solid #eee;">
                            <b>${ed.edificio_nombre}</b>
                            <br>
                            ${btnSeleccionar}

                            <div style="margin-top: 10px; display: flex; gap: 8px;">
                                <button class="btn-editar-nombre" data-id="${ed.IdEdificio}" data-nombre="${ed.edificio_nombre}" style="background:#007AFF; color:white; border:none; padding:4px 10px; border-radius:4px; cursor:pointer; font-size:0.85em;">Editar</button>
                                <button class="btn-eliminar-config" data-id="${ed.IdEdificio}" style="background:#FF3B30; color:white; border:none; padding:4px 10px; border-radius:4px; cursor:pointer; font-size:0.85em;">Eliminar</button>
                            </div>
                        </td>
                    </tr>
                `);
            });
        })
        .fail(function(xhr) {
            console.error('Error al cargar configuraciones básicas:', xhr.responseText || xhr.statusText);
            mostrarConfiguracionActiva([]);
            tbody.html(`
                <tr>
                    <td colspan="3" style="padding:18px; color:#b00020; text-align:center;">
                        Error al cargar configuraciones. Revisa que la ruta /edificios_configuraciones/${tipoNormalizado} responda correctamente.
                    </td>
                </tr>
            `);
        });
}

function prepararModalConfiguracionesCompleto() {
    asegurarElementosModalConfiguraciones();
    $('#panel-esp32-general').show();
    $('#modal-edificios-inactivos table thead tr th:nth-child(1)').css('width', '35%').text('Nombre de Configuración');
    $('#modal-edificios-inactivos table thead tr th:nth-child(2)').css('width', '45%').show().text('Áreas y Personal Asignado');
    $('#modal-edificios-inactivos table thead tr th:nth-child(3)').css('width', '20%').show().text('Maquetas');
    $('#modal-edificios-inactivos > div').css('max-width', '800px');
    $('#descripcion-modal-configuraciones').text('Selecciona una configuración de la lista para editarla o activarla.');
    $('#btn-crear-config').text('Crear Edificio y Pisos');
}

function prepararModalConfiguracionesBasico(nombreEdificio) {
    asegurarElementosModalConfiguraciones();
    $('#panel-esp32-general').hide();
    $('#modal-edificios-inactivos table thead tr th:nth-child(2)').hide();
    $('#modal-edificios-inactivos table thead tr th:nth-child(3)').hide();
    $('#modal-edificios-inactivos table thead tr th:nth-child(1)').css('width', '100%').text('Nombre de Configuración');
    $('#modal-edificios-inactivos > div').css('max-width', '560px');
    $('#descripcion-modal-configuraciones').text(`Estas configuraciones solo guardan el nombre para ${nombreEdificio}. Solo se almacena el nombre en la tabla Edificio.`);
    $('#btn-crear-config').text('Crear nueva configuración');
}

function abrirModalConfiguracionesEdificio(tipoEdificio, nombreEdificio, tieneMaqueta = false) {
    asegurarElementosModalConfiguraciones();
    const tipo = normalizarTipoEdificio(tipoEdificio);

    if (window.modalEdificioActivo !== null && normalizarTipoEdificio(window.modalEdificioActivo) !== tipo) {
        window.cambiarLucesEdificio(window.modalEdificioActivo, false);
    }

    window.tipoEdificioActivo = tipo;
    window.modalEdificioActivo = tieneMaqueta ? tipo : null;

    $('#nuevo-nombre-config').val('');
    $('#titulo-modal-configuraciones').text(`Gestión de Configuraciones - ${nombreEdificio}`);

    if (tieneMaqueta) {
        prepararModalConfiguracionesCompleto();

        if (typeof window.cargarListaConfiguraciones === 'function') {
            window.cargarListaConfiguraciones(tipo);
        }

        if (typeof window.cargarPanelEsp32 === 'function') {
            window.cargarPanelEsp32(tipo);
        }

        $('#modal-edificios-inactivos').fadeIn();

        window.sincronizarMaquetaFisica({ tipoEdificio: tipo, luces: true })
            .done(function(pisos) {
                const tienePisosActivos = (pisos || []).some(piso => {
                    return normalizarTipoEdificio(piso.TipoEdificio) === tipo;
                });

                if (!tienePisosActivos) {
                    window.cambiarLucesEdificio(tipo, false);
                }
            })
            .fail(function() {
                window.cambiarLucesEdificio(tipo, false);
            });
    } else {
        prepararModalConfiguracionesBasico(nombreEdificio);
        cargarListaConfiguracionesBasicas(tipo);
        $('#modal-edificios-inactivos').fadeIn();
    }
}

window.sincronizarMaquetaFisica = function(opciones = {}) {
    const tipoEdificioFiltro = opciones.tipoEdificio ?? null;
    const lucesActivas = opciones.luces === true;

    return $.get(`${API_URL}/maqueta/datos_sincronizacion`).done(function(pisos) {
        window.ultimoPisosSincronizacion = pisos || [];

        (pisos || []).forEach(piso => {
            if(!piso.DireccionIp) return; 

            if (
                tipoEdificioFiltro !== null &&
                normalizarTipoEdificio(piso.TipoEdificio) !== normalizarTipoEdificio(tipoEdificioFiltro)
            ) {
                return;
            }

            let tipo = parseInt(piso.TipoPiso);
            let tipoEdificio = normalizarTipoEdificio(piso.TipoEdificio);
            let tipoEdificioEsp32 = tipoEdificioParaEsp32(tipoEdificio);
            let config = piso.Configuracion || ""; 
            let parts = config.split('%');
            if(parts.length < 2) return;

            let servosRaw = parts[0] || "";
            let lucesRaw = parts[1] || "";

            let servosArr = servosRaw
                .split(',')
                .map(n => parseInt(n))
                .filter(n => !isNaN(n));

            let isNeopixel = lucesRaw.includes(',');

            let payload = {
                tipo: tipo,
                tipoPiso: tipo,
                tipoEdificio: tipoEdificioEsp32,
                tipoEdificioLetra: tipoEdificio,
                formatoLuces: isNeopixel ? "rgb" : "binario",
                lucesRaw: lucesRaw,
                servos: servosArr,
                leds: [],
                ledsRGB: [],
                lights: lucesActivas
            };

            if (!isNeopixel) { 
                payload.leds = lucesRaw
                    .split('')
                    .map(n => parseInt(n))
                    .filter(n => !isNaN(n));
            } else { 
                let hexArray = lucesRaw.split(',');
                let matrizRGB = [];
                for (let i = 0; i < hexArray.length; i++) {
                    let hex = String(hexArray[i] || "000000").replace('#', '').trim();

                    let r = parseInt(hex.substring(0, 2), 16);
                    let g = parseInt(hex.substring(2, 4), 16);
                    let b = parseInt(hex.substring(4, 6), 16);

                    matrizRGB.push([
                        isNaN(r) ? 0 : r,
                        isNaN(g) ? 0 : g,
                        isNaN(b) ? 0 : b
                    ]);
                }
                payload.ledsRGB = matrizRGB;
            }

            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 8000); 

            fetch(`http://${piso.DireccionIp}/config`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
                signal: controller.signal 
            })
            .then(response => {
                if(!response.ok) throw new Error("El servidor ESP32 rechazó la petición");
                return response.json();
            })
            .then(data => { clearTimeout(timeoutId); })
            .catch(err => { clearTimeout(timeoutId); });
        });
    });
};

window.cambiarLucesEdificio = function(tipoEdificio, activo) {
    const tipoNormalizado = normalizarTipoEdificio(tipoEdificio);
    let enviadosDesdePisos = 0;

    return $.get(`${API_URL}/maqueta/datos_sincronizacion`)
        .done(function(pisos) {
            window.ultimoPisosSincronizacion = pisos || [];

            (pisos || []).forEach(piso => {
                if(!piso.DireccionIp) return;
                if(normalizarTipoEdificio(piso.TipoEdificio) !== tipoNormalizado) return;

                enviadosDesdePisos++;
                enviarEstadoLucesEsp32(piso.DireccionIp, activo);
            });

            // Caso importante:
            // Si se eliminó la configuración activa, /maqueta/datos_sincronizacion ya no trae pisos.
            // En ese caso se apagan directamente los ESP32 asignados al edificio para que no queden
            // encendidos con la última configuración física.
            if (enviadosDesdePisos === 0 && activo === false) {
                apagarLucesPorEsp32Directo(tipoNormalizado);
            }
        })
        .fail(function() {
            if (activo === false) {
                apagarLucesPorEsp32Directo(tipoNormalizado);
            }
        });
};

window.apagarLucesEdificioActivo = function() {
    if (window.modalEdificioActivo !== null) {
        window.cambiarLucesEdificio(window.modalEdificioActivo, false);
        window.modalEdificioActivo = null;
    }
};

window.addEventListener('pagehide', function() {
    const pisos = window.ultimoPisosSincronizacion || [];
    const tipoActivo = window.modalEdificioActivo;

    if (tipoActivo === null) return;

    pisos.forEach(piso => {
        if(!piso.DireccionIp) return;
        if(normalizarTipoEdificio(piso.TipoEdificio) !== normalizarTipoEdificio(tipoActivo)) return;

        const payload = JSON.stringify({ activo: false });

        try {
            navigator.sendBeacon(
                `http://${piso.DireccionIp}/luces`,
                new Blob([payload], { type: 'application/json' })
            );
        } catch(e) {
            try {
                fetch(`http://${piso.DireccionIp}/luces`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: payload,
                    keepalive: true
                });
            } catch(err) {}
        }
    });
});;

$(document).ready(function() {
    window.sincronizarMaquetaFisica({ luces: false });
    cargarNombresMapa();
    
    $.get(`${API_URL}/obtener-personal`).done(function(data) { window.listaPersonal = data || []; });

    function cargarNombresMapa() {
        /*$.get(`${API_URL}/mapa/nombres_activos`)
            .done(function(data) {
                if(data.nombre_edificio_e) { 
                    $('#texto-ed-e').text(data.nombre_edificio_e); 
                    $('#shape-ed-e title').text(data.nombre_edificio_e); 
                }

                if(data.nombre_edificio_a) { 
                    $('#texto-ed-a').text(data.nombre_edificio_a); 
                    $('#shape-ed-a title').text(data.nombre_edificio_a); 
                }
            })
            .fail(function() {
                // No bloquea el funcionamiento si no se pueden cargar los nombres activos.
            });*/
    }
    function cargarListaConfiguraciones(tipo) {
        const tipoNormalizado = normalizarTipoEdificio(tipo);
        const tbody = $('#lista-inactivos-body');

        tbody.html(`
            <tr>
                <td colspan="3" style="padding:18px; color:#777; text-align:center;">
                    Cargando configuraciones...
                </td>
            </tr>
        `);

        $.get(`${API_URL}/edificios_configuraciones/${tipoNormalizado}`)
            .done(function(data) {
                if (!Array.isArray(data)) {
                    console.error('Respuesta inesperada en configuraciones:', data);
                    mostrarConfiguracionActiva([]);
                    tbody.html(`
                        <tr>
                            <td colspan="3" style="padding:18px; color:#b00020; text-align:center;">
                                No se pudo interpretar la lista de configuraciones.
                            </td>
                        </tr>
                    `);
                    return;
                }

                tbody.empty();
                mostrarConfiguracionActiva(data);

                const tieneConfiguracionActiva = data.some(ed => String(ed.Seleccionado) === '1');
                if (!tieneConfiguracionActiva) {
                    window.cambiarLucesEdificio(tipoNormalizado, false);
                }

                if (data.length === 0) {
                    tbody.append(`
                        <tr>
                            <td colspan="3" style="padding:18px; color:#777; text-align:center;">
                                Aún no hay configuraciones registradas para este edificio.
                            </td>
                        </tr>
                    `);
                    return;
                }

                data.forEach(ed => {
                    let pisosHtml = '<div style="display:flex; gap:15px; justify-content:center; flex-wrap:wrap;">';
                    let rawPersonalInfo = ed.raw_personal_info || '';

                    if(ed.pisos_info) {
                        ed.pisos_info.split('||').forEach(pStr => {
                            let pisoParts = pStr.split(':');

                            let idPiso = pisoParts[0];
                            let tipoPiso = pisoParts[1];
                            let config = pisoParts.slice(2).join(':');

                            let rawAreasInfo = ed.raw_areas_info || '';

                            pisosHtml += `
                            <div class="piso-btn-trigger" data-idpiso="${idPiso}" data-tipo="${tipoPiso}" data-config="${config}" data-rawareas="${rawAreasInfo}" data-rawpersonal="${rawPersonalInfo}"
                                 style="cursor:pointer; border:2px solid #ced4da; border-radius:8px; background:#fff; width:134px; transition:0.3s; overflow:hidden;">
                                <div style="font-size:12px; font-weight:bold; background:#1a472a; color:white; padding:4px; text-align:center;">PISO ${tipoPiso}</div>
                                <div style="padding: 5px; background: #f8f9fa;">
                                    <div id="mini-cont-${idPiso}" style="width:120px; height:80px; position:relative; overflow:hidden; border-radius:4px; background:#e6c89a;"></div>
                                </div>
                            </div>`;
                        });
                    } else {
                        pisosHtml += '<span style="color:#888;">Sin pisos registrados</span>';
                    }

                    pisosHtml += '</div>';

                    let isSelected = ed.Seleccionado == 1;

                    let bgStyle = isSelected 
                        ? 'background-color: #e8f5e9; border-left: 6px solid #28a745;' 
                        : 'background-color: white; border-left: 6px solid transparent;';

                    let btnSeleccionar = isSelected
                        ? `<span style="background: #28a745; color: white; padding: 4px 10px; border-radius: 4px; font-size: 0.85em; font-weight: bold; display: inline-block; margin-bottom: 5px;">★ ACTIVA</span>`
                        : `<button class="btn-seleccionar-config" data-id="${ed.IdEdificio}" data-tipo="${tipoNormalizado}" style="background:#ff9500; color:white; border:none; padding:4px 10px; border-radius:4px; cursor:pointer; font-size:0.85em; font-weight: bold; margin-bottom: 5px;">Activar</button>`;

                    tbody.append(`
                        <tr style="${bgStyle}">
                            <td style="padding:15px; border-bottom: 1px solid #eee;">
                                <b>${ed.edificio_nombre}</b> 
                                <br> 
                                ${btnSeleccionar}

                                <div style="margin-top: 10px; display: flex; gap: 8px;">
                                    <button class="btn-editar-nombre" data-id="${ed.IdEdificio}" data-nombre="${ed.edificio_nombre}" style="background:#007AFF; color:white; border:none; padding:4px 10px; border-radius:4px; cursor:pointer; font-size:0.85em;">Editar</button>
                                    <button class="btn-eliminar-config" data-id="${ed.IdEdificio}" style="background:#FF3B30; color:white; border:none; padding:4px 10px; border-radius:4px; cursor:pointer; font-size:0.85em;">Eliminar</button>
                                </div>
                            </td>

                            <td style="padding:15px; font-size:0.9em; border-bottom: 1px solid #eee;">
                                ${ed.areas_info || '<span style="color:#888;">Sin áreas asignadas</span>'}
                            </td>

                            <td style="padding:15px; text-align:center; border-bottom: 1px solid #eee;">
                                ${pisosHtml}
                            </td>
                        </tr>
                    `);

                    if(ed.pisos_info) {
                        ed.pisos_info.split('||').forEach(pStr => {
                            let pisoParts = pStr.split(':');

                            let idPiso = pisoParts[0];
                            let tipoPiso = pisoParts[1];
                            let config = pisoParts.slice(2).join(':');

                            renderizarMiniatura(`mini-cont-${idPiso}`, tipoPiso, config, ed.raw_areas_info || '');
                        });
                    }
                });
            })
            .fail(function(xhr) {
                console.error('Error al cargar configuraciones:', xhr.responseText || xhr.statusText);
                mostrarConfiguracionActiva([]);
                tbody.html(`
                    <tr>
                        <td colspan="3" style="padding:18px; color:#b00020; text-align:center;">
                            Error al cargar configuraciones. Revisa que la ruta /edificios_configuraciones/${tipoNormalizado} responda correctamente.
                        </td>
                    </tr>
                `);
            });
    }

    window.cargarListaConfiguraciones = cargarListaConfiguraciones;

    function renderizarMiniatura(contId, tipoPiso, config, rawAreasStr = "") {
        let $target = $(`#${contId}`);
        let $clon;
        if (esEdificioA()) { 
            $clon = (tipoPiso == "1") ? $('.grid-a-p1').first().clone() : $('.grid-a-p2').first().clone(); 
        } else { 
            $clon = (tipoPiso == "2") ? $('#maqueta-grid-p2').clone() : $('#maqueta-grid').clone(); 
        }
        
        $clon.removeAttr('id').show().css({
            'pointer-events': 'none',
            'display': 'grid',
            'position': 'absolute',
            'top': '0',
            'left': '0',
            'margin': '0',
            'transform': 'scale(0.2)',
            'transform-origin': 'top left'
        });
        
        let servosArray = [];
        if(config && config.includes('%')) {
            servosArray = config.split('%')[0].split(',').map(Number);
            servosArray.forEach((val, i) => {
                if(val === 1) {
                    let $wall = $clon.find(`[data-id="p${i+1}"]`);
                    if($wall.length) {
                        let idWallLocal = 'p'+(i+1);
                        let angulo = 0;
                        if ($wall.hasClass('wall-horizontal')) { 
                            angulo = (idWallLocal === 'p1') ? -90 : 90; 
                        } else { 
                            angulo = $wall.hasClass('bisagra-arriba') ? -90 : 90; 
                        }
                        $wall.css('transform', `rotate(${angulo}deg)`);
                    }
                }
            });
        }

        aplicarColores($clon, tipoPiso, servosArray, rawAreasStr);
        $target.append($clon);
    }

    function aplicarColores($grid, tipoPiso, servosArray, rawAreasStr = "") {
        let grupos = [];

        if (esEdificioA()) {
            if (tipoPiso == "1") {
                let parent = [0,1,2,3,4,5,6,7,8,9,10]; 

                function find(i) { 
                    return parent[i] === i ? i : (parent[i] = find(parent[i])); 
                }

                function union(i, j) { 
                    let rI = find(i), rJ = find(j); 
                    if(rI !== rJ) parent[rI] = rJ; 
                }

                if(servosArray[0] === 1) union(1, 10);
                if(servosArray[1] === 1) union(2, 10);

                if(servosArray[2] === 1) union(3, 4);
                if(servosArray[3] === 1) union(4, 5);
                if(servosArray[4] === 1) union(5, 6);

                if(servosArray[5] === 1) union(7, 8);
                if(servosArray[6] === 1) union(8, 9);

                let map = {};
                for(let i = 1; i <= 9; i++) { 
                    let root = find(i); 
                    if(!map[root]) map[root] = []; 
                    map[root].push(i); 
                }

                grupos = Object.values(map);
            } else {
                let parent = [0,1,2,3,4,5,6,7,8,9]; 

                function find(i) { 
                    return parent[i] === i ? i : (parent[i] = find(parent[i])); 
                }

                function union(i, j) { 
                    let rI = find(i), rJ = find(j); 
                    if(rI !== rJ) parent[rI] = rJ; 
                }

                if(servosArray[0] === 1) union(1, 9);
                if(servosArray[1] === 1) union(2, 9);
                if(servosArray[2] === 1) union(3, 4);
                if(servosArray[3] === 1) union(4, 5);
                if(servosArray[4] === 1) union(6, 7);
                if(servosArray[5] === 1) union(7, 8);

                let map = {};
                for(let i = 1; i <= 8; i++) { 
                    let root = find(i); 
                    if(!map[root]) map[root] = []; 
                    map[root].push(i); 
                }

                grupos = Object.values(map);
            }
        } else {
            let d1 = servosArray[0] === 1, d2 = servosArray[1] === 1, d3 = servosArray[2] === 1;
            let d4 = servosArray[3] === 1, d5 = servosArray[4] === 1, d6 = servosArray[5] === 1;

            if (tipoPiso == "2") {
                let parent = [0, 1, 2, 3, 4, 5, 6, 7]; 

                function find(i) { 
                    return parent[i] === i ? i : (parent[i] = find(parent[i])); 
                }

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
        }

        let mapaNombres = {};

        if (rawAreasStr) {
            rawAreasStr.split('|||').forEach(area => {
                let parts = area.split('::');

                if (parts.length >= 3) {
                    let idPisoArea = String(parts[0] || '').trim();
                    let nombre = String(parts[1] || '').trim();
                    let cuadrantes = String(parts[2] || '').trim();

                    if (cuadrantes && String(idPisoArea) === String(window.edificioActualIdPiso)) {
                        let key = cuadrantes.split(',').sort().join(',');
                        mapaNombres[key] = nombre;
                    }
                } else if (parts.length >= 2) {
                    let nombre = String(parts[0] || '').trim();
                    let cuadrantes = String(parts[1] || '').trim();

                    if (cuadrantes) {
                        let key = cuadrantes.split(',').sort().join(',');
                        mapaNombres[key] = nombre;
                    }
                }
            });
        }

        $grid.find('.room-btn:not(.pasillo-static)').css({'background-color': '#ccc'}).text('');

        let paletaColores = ['#FF3B30', '#34C759', '#007AFF', '#FF9500', '#AF52DE', '#00C7BE', '#FFCC00', '#FF2D55', '#A2845E', '#32C5FF'];

        grupos.forEach((grupo, index) => {
            let color = paletaColores[index % paletaColores.length]; 
            let minId = Math.min(...grupo);
            
            if (!esEdificioA()) { 
                if (tipoPiso == "2") {
                    let realMinId = minId - 8; 
                    if (realMinId === 1) color = '#FF3B30'; 
                    else if (realMinId === 2) color = '#34C759';
                    else if (realMinId === 3) color = '#007AFF'; 
                    else if (realMinId === 4) color = '#FF9500';
                    else if (realMinId === 5) color = '#AF52DE'; 
                    else if (realMinId === 6) color = '#00C7BE';
                    else if (realMinId === 7) color = '#FFCC00'; 
                } else {
                    if (minId === 1) color = '#FF3B30'; 
                    else if (minId === 2) color = '#34C759';
                    else if (minId === 3) color = '#007AFF'; 
                    else if (minId === 5) color = '#AF52DE';
                    else if (minId === 6) color = '#00C7BE'; 
                    else if (minId === 7) color = '#FFCC00';
                    else if (minId === 8) color = '#FF2D55';
                }
            } else { 
                if (tipoPiso == "1") {
                    if (minId === 1) color = '#FF3B30'; 
                    else if (minId === 2) color = '#34C759';
                    else if (minId === 3) color = '#007AFF'; 
                    else if (minId === 4) color = '#FF9500';
                    else if (minId === 5) color = '#AF52DE'; 
                    else if (minId === 6) color = '#00C7BE';
                    else if (minId === 7) color = '#FFCC00'; 
                    else if (minId === 8) color = '#FF2D55';
                    else if (minId === 9) color = '#A2845E'; 
                    else if (minId === 10) color = '#32C5FF';
                } else {
                    if (minId === 1) color = '#FF3B30'; 
                    else if (minId === 2) color = '#34C759';
                    else if (minId === 3) color = '#007AFF'; 
                    else if (minId === 4) color = '#FF9500';
                    else if (minId === 5) color = '#AF52DE'; 
                    else if (minId === 6) color = '#00C7BE';
                    else if (minId === 7) color = '#FFCC00'; 
                    else if (minId === 8) color = '#FF2D55';
                }
            }

            let keyGrupo = grupo.slice().sort().join(',');
            let nombreAsignado = mapaNombres[keyGrupo] || "";

            grupo.forEach(id => {
                let btnSelector = "";

                if (esEdificioA()) {
                    btnSelector = tipoPiso == "1" ? `#btn-a-${id}` : `#btn-a2-${id}`;
                } else {
                    btnSelector = tipoPiso == "2" ? `#btn2-${id - 8}` : `#btn-${id}`;
                }

                let $btn = $grid.find(btnSelector);
                let isEditor = $grid.attr('id') === 'maqueta-activa-editor';

                if ($btn.length) {
                    $btn.css('background-color', color);
                    
                    if (!esEdificioA() && grupo.length > 1) {
                        $btn.css('box-shadow', `0 0 15px ${color}`);
                    }
                    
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

    $('#shape-ed-e').off('click').on('click', function() {
        abrirModalConfiguracionesEdificio('E', 'Edificio E', true);
    });

    $('#shape-ed-a').off('click').on('click', function() {
        abrirModalConfiguracionesEdificio('A', 'Edificio A', true);
    });

    $('#cerrar-modal-inactivos').on('click', function() {
        window.apagarLucesEdificioActivo();
        $('#modal-edificios-inactivos').fadeOut();
    });

    $('#modal-edificios-inactivos').on('click', function(e) {
        if (e.target === this) {
            window.apagarLucesEdificioActivo();
            $('#modal-edificios-inactivos').fadeOut();
        }
    });

    function esIpValida(ip) {
        if (!ip) return true;

        const regex = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
        return regex.test(ip.trim());
    }

    function asegurarPanelEsp32() {
        if ($('#panel-esp32-general').length) return;

        const panelHtml = `
            <div id="panel-esp32-general" class="panel-esp32-general">
                <div class="panel-esp32-header">
                    <div>
                        <h3>Configuración general de ESP32</h3>
                        <p>Estas direcciones IP son compartidas por todos los edificios o pisos que usen el mismo ESP32.</p>
                    </div>

                    <button id="btn-recargar-esp32" type="button">
                        Recargar
                    </button>
                </div>

                <div id="lista-esp32-general" class="lista-esp32-general">
                    <p class="texto-cargando-esp32">Cargando ESP32...</p>
                </div>
            </div>
        `;

        $('#modal-edificios-inactivos > div').find('p').first().before(panelHtml);
    }

    function cargarPanelEsp32(tipoEdificio = window.tipoEdificioActivo) {
        asegurarPanelEsp32();

        const $lista = $('#lista-esp32-general');

        let espPermitidos = [];
        let nombreEdificio = '';

        const tipoNormalizado = normalizarTipoEdificio(tipoEdificio);

        if (tipoNormalizado === 'A') {
            espPermitidos = [1, 2];
            nombreEdificio = 'Edificio A';
        } else if (tipoNormalizado === 'E') {
            espPermitidos = [3, 4];
            nombreEdificio = 'Edificio E';
        } else {
            espPermitidos = [];
            nombreEdificio = 'este edificio';
        }

        $('#panel-esp32-general .panel-esp32-header h3').text(`Configuración de ESP32 - ${nombreEdificio}`);
        $('#panel-esp32-general .panel-esp32-header p').text(
            `Aquí solo se muestran los ESP32 asignados a ${nombreEdificio}.`
        );

        $lista.html('<p class="texto-cargando-esp32">Cargando ESP32...</p>');

        $.get(`${API_URL}/esp32/listar`)
            .done(function(res) {
                if (!res.success) {
                    $lista.html('<p class="texto-error-esp32">No se pudieron cargar los ESP32.</p>');
                    return;
                }

                if (!res.esp32 || res.esp32.length === 0) {
                    $lista.html('<p class="texto-error-esp32">No hay ESP32 registrados.</p>');
                    return;
                }

                const espFiltrados = res.esp32.filter(esp => {
                    return espPermitidos.includes(parseInt(esp.IdEsp));
                });

                if (espFiltrados.length === 0) {
                    $lista.html(`<p class="texto-error-esp32">No hay ESP32 registrados para ${nombreEdificio}.</p>`);
                    return;
                }

                let html = '';
                let contador = 0;

                espFiltrados.forEach(esp => {
                    contador++;
                    const ipActual = esp.DireccionIp || '';

                    html += `
                        <div class="tarjeta-esp32-general">
                            <div class="info-esp32-general">
                                <strong>Piso ${contador}</strong>
                                <span>IP actual registrada: ${ipActual ? ipActual : 'Sin IP registrada'}</span>
                            </div>

                            <div class="acciones-esp32-general">
                                <input 
                                    type="text" 
                                    class="input-ip-general" 
                                    data-idesp="${esp.IdEsp}"
                                    data-ip-original="${ipActual}"
                                    value="${ipActual}"
                                    placeholder="Ej. 192.168.1.50"
                                >

                                <span class="estado-ip-general"></span>
                            </div>
                        </div>
                    `;
                });

                $lista.html(html);
            })
            .fail(function() {
                $lista.html('<p class="texto-error-esp32">Error de conexión al cargar los ESP32.</p>');
            });
    }

    window.cargarPanelEsp32 = cargarPanelEsp32;

    function guardarIpGeneral($input) {
        const idEsp = $input.data('idesp');
        const direccionIp = $input.val().trim();
        const ipOriginal = $input.data('ip-original') || '';
        const $estado = $input.closest('.acciones-esp32-general').find('.estado-ip-general');
        const $tarjeta = $input.closest('.tarjeta-esp32-general');

        if (direccionIp === ipOriginal) {
            $estado.text('');
            return;
        }

        if (!esIpValida(direccionIp)) {
            $estado.removeClass('guardando guardado').addClass('error').text('✕');
            $input.css('border-color', '#dc3545');
            return;
        }

        $input.css('border-color', '#b7c7bd');
        $estado.removeClass('guardado error').addClass('guardando').text('…');

        $.post(`${API_URL}/esp32/actualizar_ip`, {
            id_esp: idEsp,
            direccion_ip: direccionIp
        })
        .done(function(res) {
            if (res.success) {
                $input.data('ip-original', direccionIp);

                $tarjeta.find('.info-esp32-general span').text(
                    `IP actual registrada: ${direccionIp ? direccionIp : 'Sin IP registrada'}`
                );

                $estado.removeClass('guardando error').addClass('guardado').text('✓');

                if (typeof window.sincronizarMaquetaFisica === 'function') {
                    window.sincronizarMaquetaFisica();
                }

                setTimeout(() => {
                    $estado.text('');
                }, 1800);

            } else {
                $estado.removeClass('guardando guardado').addClass('error').text('✕');
                alert('No se pudo guardar la IP: ' + (res.error || 'Error desconocido'));
            }
        })
        .fail(function(xhr) {
            $estado.removeClass('guardando guardado').addClass('error').text('✕');

            let msg = xhr.responseJSON?.error || 'Error de conexión al guardar la IP.';
            alert(msg);
        });
    }

    let timerGuardarIpGeneral = null;

    $(document).on('input', '.input-ip-general', function() {
        const $input = $(this);

        clearTimeout(timerGuardarIpGeneral);

        timerGuardarIpGeneral = setTimeout(() => {
            guardarIpGeneral($input);
        }, 900);
    });

    $(document).on('blur', '.input-ip-general', function() {
        clearTimeout(timerGuardarIpGeneral);
        guardarIpGeneral($(this));
    });

    $(document).on('click', '#btn-recargar-esp32', function() {
        cargarPanelEsp32(window.tipoEdificioActivo);
    });

    const tiposEdificiosBasicos = {
        'shape-ed-b': 'B',
        'shape-ed-c': 'C',
        'shape-vinculacion': 'D',
        'shape-ed-f': 'F',
        'shape-ed-g': 'G',
        'shape-cafeteria': 'CAFETERIA',
        'shape-polideportivo': 'POLIDEPORTIVO'
    };

    $('.edificio-shape.en-desarrollo').off('click').on('click', function() {
        const idShape = $(this).attr('id');
        const tipo = tiposEdificiosBasicos[idShape];
        const nombreEdificio = $(this).find('title').text() || 'Edificio';

        if (!tipo) return;

        abrirModalConfiguracionesEdificio(tipo, nombreEdificio, false);
    });

    $(document).on('click', '.btn-seleccionar-config', function() {
        let idEdificio = $(this).data('id');
        let tipoEdificio = normalizarTipoEdificio($(this).data('tipo'));
        let btn = $(this);

        btn.prop('disabled', true).text('Activando...');

        $.post(`${API_URL}/edificio/seleccionar`, { 
            id_edificio: idEdificio, 
            tipo_edificio: tipoEdificio 
        })
        .done(function(res) {
            if (res.success) {
                window.tipoEdificioActivo = tipoEdificio;

                if (esEdificioConMaqueta(tipoEdificio)) {
                    window.modalEdificioActivo = tipoEdificio;

                    cargarListaConfiguraciones(tipoEdificio);
                    cargarPanelEsp32(tipoEdificio);

                    window.sincronizarMaquetaFisica({
                        tipoEdificio: tipoEdificio,
                        luces: true
                    });
                } else {
                    window.modalEdificioActivo = null;
                    cargarListaConfiguracionesBasicas(tipoEdificio);
                }

                cargarNombresMapa();
                $('#modal-edificios-inactivos').fadeIn();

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

    $('#btn-crear-config').off('click').on('click', function() {
        let nombre = $('#nuevo-nombre-config').val().trim();

        if (!nombre) {
            return alert("Por favor, ingresa un nombre para la nueva configuración.");
        }

        let btn = $(this);
        btn.prop('disabled', true).text('Creando...');

        let endpoint = esEdificioA()
            ? '/edificio/alta_configuracion_a'
            : esEdificioE()
                ? '/edificio/alta_configuracion_e'
                : '/edificio/alta_configuracion_basica';

        $.post(`${API_URL}${endpoint}`, {
            nombre: nombre,
            tipo_edificio: normalizarTipoEdificio(window.tipoEdificioActivo)
        })
        .done(function(res) {
            if (res.success) {
                $('#nuevo-nombre-config').val('');

                if (esEdificioConMaqueta()) {
                    cargarListaConfiguraciones(window.tipoEdificioActivo);
                    window.sincronizarMaquetaFisica();
                } else {
                    cargarListaConfiguracionesBasicas(window.tipoEdificioActivo);
                }
            } else {
                alert("Error en base de datos: " + res.error);
            }
        })
        .fail(function() {
            alert("Error de conexión al crear.");
        })
        .always(function() {
            btn.prop('disabled', false).text(
                esEdificioConMaqueta() ? 'Crear Edificio y Pisos' : 'Crear nueva configuración'
            );
        });
    });

    $(document).on('click', '.piso-btn-trigger', function() {
        const idPiso = $(this).data('idpiso');
        const tipo = $(this).data('tipo');
        const config = $(this).data('config');
        const rawAreas = $(this).data('rawareas') || "";
        const rawPersonal = $(this).data('rawpersonal') || "";
        const nombre = $(this).closest('tr').find('td:first').contents().filter(function () {
            return this.nodeType === 3;
        }).text().trim();

        window.edificioActualIdPiso = idPiso; 
        window.edificioActualPiso = tipo; 
        window.currentRawAreas = rawAreas; 
        window.currentRawPersonal = rawPersonal; 

        $('#titulo-editor-piso').text(`Editando Planta: ${nombre} - Piso ${tipo}`);
        $('#panel-asignacion-areas').hide(); 
        $('#lista-formularios-areas').empty(); 
        $('#btn-identificar-modal').show(); 
        $('#btn-guardar-cambios-piso').hide();

        let $contGrande = $('#contenedor-maqueta-grande');
        $contGrande.empty();

        let $maquetaInteractiva;
        if (esEdificioA()) { 
            $maquetaInteractiva = (tipo == "1") ? $('.grid-a-p1').first().clone() : $('.grid-a-p2').first().clone(); 
        } else { 
            $maquetaInteractiva = (tipo == "2") ? $('#maqueta-grid-p2').clone() : $('#maqueta-grid').clone(); 
        }

        $maquetaInteractiva.attr('id', 'maqueta-activa-editor').show().css({
            'transform': 'scale(1.1)',
            'margin': '20px 0'
        });

        $contGrande.append($maquetaInteractiva);

        let servosArray = [0,0,0,0,0,0,0,0];

        if(config && config.includes('%')) { 
            let parsed = config.split('%')[0].split(',').map(Number);
            for(let i = 0; i < parsed.length; i++) servosArray[i] = parsed[i];
        }
        
        for(let i = 0; i < 8; i++){
            window.states.servos['p'+(i+1)] = servosArray[i] || 0;

            if(servosArray[i] === 1) {
                let $wall = $maquetaInteractiva.find(`[data-id="p${i+1}"]`);
                if($wall.length) {
                    let idWallLocal = 'p'+(i+1);
                    let angulo = 0;

                    if ($wall.hasClass('wall-horizontal')) { 
                        angulo = (idWallLocal === 'p1') ? -90 : 90; 
                    } else { 
                        angulo = $wall.hasClass('bisagra-arriba') ? -90 : 90; 
                    }

                    $wall.css('transform', `rotate(${angulo}deg)`);
                }
            }
        }
        
        window.areasDetectadas = aplicarColores($maquetaInteractiva, tipo, servosArray, window.currentRawAreas);

        $maquetaInteractiva.find('.wall').off('click').on('click', function() {
            const idWall = $(this).data('id'); 
            const currentState = window.states.servos[idWall] || 0;
            const newState = currentState === 0 ? 1 : 0;
            
            let angulo = 0;

            if(newState === 1) { 
                if ($(this).hasClass('wall-horizontal')) { 
                    angulo = (idWall === 'p1') ? -90 : 90; 
                } else { 
                    angulo = $(this).hasClass('bisagra-arriba') ? -90 : 90; 
                }
            }

            $(this).css('transform', `rotate(${angulo}deg)`);
            window.states.servos[idWall] = newState;

            let currentServosArray = [
                window.states.servos['p1'], 
                window.states.servos['p2'], 
                window.states.servos['p3'], 
                window.states.servos['p4'], 
                window.states.servos['p5'], 
                window.states.servos['p6'], 
                window.states.servos['p7'], 
                window.states.servos['p8']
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
                    if (esEdificioConMaqueta()) {
                        cargarListaConfiguraciones(window.tipoEdificioActivo);
                        window.sincronizarMaquetaFisica();
                    } else {
                        cargarListaConfiguracionesBasicas(window.tipoEdificioActivo);
                    }
                } else {
                    alert("Error al renombrar: " + res.error);
                }
            })
            .fail(() => alert("Error de conexión al intentar renombrar."));
        }
    });

    $(document).on('click', '.btn-eliminar-config', function() {
        let idEdificio = $(this).data('id');

        if (confirm("¿Estás seguro de que deseas eliminar esta configuración? Se perderán los pisos y las áreas asignadas. Esta acción no se puede deshacer.")) {
            let btn = $(this); 
            btn.prop('disabled', true).text('⏳...');

            $.post(`${API_URL}/edificio/eliminar_inactivo`, { 
                id_edificio: idEdificio 
            })
            .done(function(res) {
                if(res.success) {
                    if (esEdificioConMaqueta()) {
                        cargarListaConfiguraciones(window.tipoEdificioActivo);
                        apagarLucesSiNoHayConfiguracionActiva(window.tipoEdificioActivo);
                        window.sincronizarMaquetaFisica({ luces: false });
                    } else {
                        cargarListaConfiguracionesBasicas(window.tipoEdificioActivo);
                    }
                } else { 
                    alert("Error al eliminar: " + res.error); 
                    btn.prop('disabled', false).text('Eliminar'); 
                }
            })
            .fail(function() { 
                alert("Error de conexión."); 
                btn.prop('disabled', false).text('Eliminar'); 
            });
        }
    });

    function rgb2hex(rgb) {
        if (!rgb) return "CCCCCC";
        if (/^#[0-9A-F]{3,6}$/i.test(rgb)) return rgb.replace('#', '').toUpperCase(); 

        let match = rgb.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/);

        function hex(x) { 
            return ("0" + parseInt(x).toString(16)).slice(-2); 
        }

        return match ? (hex(match[1]) + hex(match[2]) + hex(match[3])).toUpperCase() : "CCCCCC";
    }

    function obtenerMapaPersonalAsignadoEdificio() {
        let asignaciones = [];

        if (!window.currentRawPersonal) return asignaciones;

        String(window.currentRawPersonal).split('|||').forEach(item => {
            let parts = item.split('::');

            if (parts.length >= 3) {
                let idPiso = parts[0];
                let cuadrantes = parts[1];
                let idPersonal = parts[2];

                if (idPersonal && idPersonal !== '0' && idPersonal !== 'null') {
                    asignaciones.push({
                        idPiso: String(idPiso),
                        cuadrantes: String(cuadrantes).split(',').sort().join(','),
                        idPersonal: String(idPersonal)
                    });
                }
            }
        });

        return asignaciones;
    }

    function obtenerPersonalGuardadoParaArea(idPiso, cuadrantes) {
        let key = String(cuadrantes).split(',').sort().join(',');
        let asignaciones = obtenerMapaPersonalAsignadoEdificio();

        let encontrada = asignaciones.find(a => {
            return String(a.idPiso) === String(idPiso) && a.cuadrantes === key;
        });

        return encontrada ? encontrada.idPersonal : "";
    }

    function obtenerPersonalBloqueadoPorOtrosPisos() {
        let actual = String(window.edificioActualIdPiso);
        let bloqueados = new Set();

        obtenerMapaPersonalAsignadoEdificio().forEach(a => {
            if (String(a.idPiso) !== actual) {
                bloqueados.add(String(a.idPersonal));
            }
        });

        return bloqueados;
    }

    function actualizarOpcionesPersonalDuplicado() {
        let usadosEnFormulario = {};
        let bloqueadosPorOtrosPisos = obtenerPersonalBloqueadoPorOtrosPisos();

        $('.select-personal-area').each(function() {
            let val = $(this).val();

            if (val) {
                usadosEnFormulario[val] = (usadosEnFormulario[val] || 0) + 1;
            }
        });

        $('.select-personal-area').each(function() {
            let $select = $(this);
            let valorActual = $select.val();
            let $tarjeta = $select.closest('.tarjeta-area');
            let mensaje = "";

            $select.find('option').each(function() {
                let val = $(this).attr('value');

                if (!val) {
                    $(this).prop('disabled', false);
                    return;
                }

                let bloqueado = false;

                if (bloqueadosPorOtrosPisos.has(String(val)) && String(val) !== String(valorActual)) {
                    bloqueado = true;
                }

                if (usadosEnFormulario[val] && usadosEnFormulario[val] > 0 && String(val) !== String(valorActual)) {
                    bloqueado = true;
                }

                $(this).prop('disabled', bloqueado);
            });

            if (valorActual && bloqueadosPorOtrosPisos.has(String(valorActual))) {
                mensaje = "Este personal ya está asignado en otro piso de este mismo edificio.";
            } else if (valorActual && usadosEnFormulario[valorActual] > 1) {
                mensaje = "Este personal ya fue seleccionado en otra área de este mismo piso.";
            }

            let $aviso = $tarjeta.find('.aviso-personal-duplicado');

            if (mensaje) {
                $aviso.text(mensaje).show();
                $select.css('border-color', '#dc3545');
            } else {
                $aviso.hide().text('');
                $select.css('border-color', '#ccc');
            }
        });
    }

    function limpiarTextoArea(texto) {
        return String(texto || '').trim().replace(/\s+/g, ' ');
    }

    function marcarInputNombreArea($input, mensaje) {
        let $tarjeta = $input.closest('.tarjeta-area');
        let $aviso = $tarjeta.find('.aviso-nombre-area');

        if (!$aviso.length) {
            $aviso = $('<div class="aviso-nombre-area"></div>');
            $input.after($aviso);
        }

        if (mensaje) {
            $input.css('border-color', '#dc3545');
            $aviso
                .text(mensaje)
                .css({
                    'display': 'block',
                    'color': '#dc3545',
                    'font-size': '0.85em',
                    'margin-top': '-6px',
                    'margin-bottom': '10px',
                    'font-weight': 'bold'
                });
        } else {
            $input.css('border-color', '#ccc');
            $aviso.hide().text('');
        }
    }

    function validarNombresAreasCompletos() {
        let valido = true;
        let nombres = {};
        let primerInputInvalido = null;

        $('.input-nombre-area').each(function() {
            let $input = $(this);
            let nombre = limpiarTextoArea($input.val());

            marcarInputNombreArea($input, "");

            if (!nombre) {
                valido = false;
                marcarInputNombreArea($input, "Debes escribir el nombre de esta área.");
                if (!primerInputInvalido) primerInputInvalido = $input;
                return;
            }

            let key = nombre.toLowerCase();

            if (nombres[key]) {
                valido = false;
                marcarInputNombreArea($input, "Este nombre de área está repetido.");
                marcarInputNombreArea(nombres[key], "Este nombre de área está repetido.");
                if (!primerInputInvalido) primerInputInvalido = $input;
                return;
            }

            nombres[key] = $input;
        });

        if (primerInputInvalido) {
            primerInputInvalido.focus();
        }

        return valido;
    }

    $('#btn-identificar-modal').off('click').on('click', function() {
        if (!window.areasDetectadas || window.areasDetectadas.length === 0) return;

        let $lista = $('#lista-formularios-areas');
        $lista.empty();

        window.areasDetectadas.forEach((grupo, index) => {
            let btnSelector = "";

            if (esEdificioA()) {
                btnSelector = window.edificioActualPiso == "1" ? `#btn-a-${grupo[0]}` : `#btn-a2-${grupo[0]}`;
            } else {
                btnSelector = window.edificioActualPiso == "2" ? `#btn2-${grupo[0] - 8}` : `#btn-${grupo[0]}`;
            }

            let $bloqueMaqueta = $('#maqueta-activa-editor').find(btnSelector);
            let colorFondo = $bloqueMaqueta.css('background-color') || '#ccc';
            let nombreActual = limpiarTextoArea($bloqueMaqueta.text());
            let cuadrantesKey = grupo.slice().sort().join(',');
            let personalGuardado = obtenerPersonalGuardadoParaArea(window.edificioActualIdPiso, cuadrantesKey);

            let opcionesPersonal = '<option value="">Sin asignar / Seleccionar responsable...</option>';

            window.listaPersonal.forEach(p => {
                let selected = String(p.IdPersonal) === String(personalGuardado) ? 'selected' : '';
                opcionesPersonal += `<option value="${p.IdPersonal}" ${selected}>${p.Nombres} ${p.ApellidoPaterno}</option>`;
            });

            let formHtml = `
                <div class="tarjeta-area" style="background: white; padding: 15px; border-radius: 8px; border-left: 20px solid ${colorFondo}; box-shadow: 0 4px 6px rgba(0,0,0,0.05);">
                    <h4 style="margin-top:0; font-size: 1em; color: #555;">Área formada por bloques: ${grupo.join(', ')}</h4>

                    <input type="text" class="input-nombre-area" data-index="${index}" placeholder="Escribe el nombre del área" value="${nombreActual}"
                        style="width: 100%; padding: 10px; margin-bottom: 12px; border: 1px solid #ccc; border-radius: 4px; font-weight: bold;">

                    <select class="select-personal-area" data-index="${index}" style="width: 100%; padding: 10px; border: 1px solid #ccc; border-radius: 4px;">
                        ${opcionesPersonal}
                    </select>

                    <div class="aviso-personal-duplicado"></div>
                </div>
            `;

            $lista.append(formHtml);
        });

        actualizarOpcionesPersonalDuplicado();

        $('#panel-asignacion-areas').slideDown();
        $(this).hide();
        $('#btn-guardar-cambios-piso').show(); 
    });

    $(document).on('input', '.input-nombre-area', function() {
        let $input = $(this);
        let index = $input.data('index');
        let texto = limpiarTextoArea($input.val());
        let grupo = window.areasDetectadas[index];
        let tipoPiso = window.edificioActualPiso;

        marcarInputNombreArea($input, "");

        grupo.forEach(idCuarto => {
            let btnSelector = "";

            if (esEdificioA()) {
                btnSelector = tipoPiso == "1" ? `#btn-a-${idCuarto}` : `#btn-a2-${idCuarto}`;
            } else {
                btnSelector = tipoPiso == "2" ? `#btn2-${idCuarto - 8}` : `#btn-${idCuarto}`;
            }
            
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

    $(document).on('change', '.select-personal-area', function() {
        actualizarOpcionesPersonalDuplicado();
    });

    $('#btn-guardar-cambios-piso').off('click').on('click', function() {
        if (!window.edificioActualIdPiso) {
            alert("Error: No se ha seleccionado un piso válido.");
            return;
        }

        if (!validarNombresAreasCompletos()) {
            alert("Debes escribir el nombre de todas las áreas antes de guardar. No se enviaron los cambios.");
            return;
        }

        let s = window.states.servos;
        let servosArray = [];

        if (esEdificioA()) {
            if (window.edificioActualPiso == "1") {
                servosArray = [
                    parseInt(s.p1) || 0,
                    parseInt(s.p2) || 0,
                    parseInt(s.p3) || 0,
                    parseInt(s.p4) || 0,
                    parseInt(s.p5) || 0,
                    parseInt(s.p6) || 0,
                    parseInt(s.p7) || 0,
                    parseInt(s.p8) || 0
                ];
            } else {
                servosArray = [
                    parseInt(s.p1) || 0,
                    parseInt(s.p2) || 0,
                    parseInt(s.p3) || 0,
                    parseInt(s.p4) || 0,
                    parseInt(s.p5) || 0,
                    parseInt(s.p6) || 0
                ];
            }
        } else {
            servosArray = [
                parseInt(s.p1) || 0,
                parseInt(s.p2) || 0,
                parseInt(s.p3) || 0,
                parseInt(s.p4) || 0,
                parseInt(s.p5) || 0,
                parseInt(s.p6) || 0,
                parseInt(s.p7) || 0,
                0,
                0,
                0
            ];
        }

        let servosStr = servosArray.join(',');
        let ledsStr = "";
        let tipoPiso = window.edificioActualPiso;
        let $maquetaActiva = $('#maqueta-activa-editor');

        if (esEdificioA()) {
            let totalLeds = tipoPiso == "1" ? 10 : 8;
            let ledsArray = [];

            for (let i = 1; i <= totalLeds; i++) {
                let estaUnido = false;

                window.areasDetectadas.forEach(grupo => {
                    if (grupo.includes(i) && grupo.length > 1) {
                        estaUnido = true;
                    }
                });

                ledsArray.push(estaUnido ? "1" : "0");
            }

            ledsStr = ledsArray.join('');
        } else {
            if (tipoPiso == "1") {
                let ledsArray = [];

                for (let i = 1; i <= 9; i++) {
                    let estaUnido = false;

                    window.areasDetectadas.forEach(grupo => {
                        if (grupo.includes(i) && grupo.length > 1) {
                            estaUnido = true;
                        }
                    });

                    ledsArray.push(estaUnido ? "1" : "0");
                }

                ledsStr = ledsArray.join('');

                if (ledsStr === "111011100") {
                    ledsStr = "111011110";
                }

                console.log("EDIFICIO E - PISO 1");
                console.log("Servos enviados:", servosStr);
                console.log("LEDs enviados:", ledsStr);
                console.log("Áreas detectadas:", window.areasDetectadas);
            } else if (tipoPiso == "2") {
                let ledsArrayHex = [];

                for (let i = 1; i <= 7; i++) {
                    let btnColor = $maquetaActiva.find(`#btn2-${i}`).css('background-color') || 'rgb(204, 204, 204)';
                    ledsArrayHex.push(rgb2hex(btnColor));
                }

                ledsStr = ledsArrayHex.join(',');
            }
        }

        let configuracionFinal = `${servosStr}%${ledsStr}`;
        let areasParaGuardar = [];

        $('.tarjeta-area').each(function() {
            let id_personal = $(this).find('.select-personal-area').val();
            let index = $(this).find('.input-nombre-area').data('index');
            let nombre = limpiarTextoArea($(this).find('.input-nombre-area').val());
            let cuadrantes = window.areasDetectadas[index].join(',');

            if (!nombre) {
                return;
            }

            areasParaGuardar.push({
                nombre: nombre,
                id_personal: id_personal,
                cuadrantes: cuadrantes
            });
        });

        if (areasParaGuardar.length !== $('.tarjeta-area').length) {
            alert("Hay áreas sin nombre. Completa todos los nombres antes de guardar.");
            validarNombresAreasCompletos();
            return;
        }

        let personalSeleccionado = areasParaGuardar
            .map(a => a.id_personal)
            .filter(v => v && v !== "0");

        let duplicados = personalSeleccionado.filter((id, index) => {
            return personalSeleccionado.indexOf(id) !== index;
        });

        if (duplicados.length > 0) {
            alert("No puedes asignar el mismo personal a más de un área dentro del mismo piso.");
            actualizarOpcionesPersonalDuplicado();
            return;
        }

        let bloqueadosPorOtrosPisos = obtenerPersonalBloqueadoPorOtrosPisos();
        let repetidoEnOtroPiso = personalSeleccionado.find(id => {
            return bloqueadosPorOtrosPisos.has(String(id));
        });

        if (repetidoEnOtroPiso) {
            alert("Ese personal ya está asignado en otro piso de este mismo edificio. Selecciona otro responsable.");
            actualizarOpcionesPersonalDuplicado();
            return;
        }

        console.log("Configuración final que se guardará:", configuracionFinal);

        let $btn = $(this);
        $btn.prop('disabled', true).text('Guardando...');

        $.post(`${API_URL}/piso/guardar_todo`, {
            id_piso: window.edificioActualIdPiso,
            configuracion: configuracionFinal,
            areas: areasParaGuardar
        })
        .done(function(res) {
            if (res.success) {
                alert("Configuración enviada al ESP32 y áreas guardadas exitosamente.");
                $('#modal-editor-piso').hide();

                window.sincronizarMaquetaFisica({
                    tipoEdificio: window.tipoEdificioActivo,
                    luces: normalizarTipoEdificio(window.modalEdificioActivo) === normalizarTipoEdificio(window.tipoEdificioActivo)
                });

                cargarListaConfiguraciones(window.tipoEdificioActivo);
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