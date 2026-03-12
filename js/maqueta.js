
$(document).ready(function() {
    
    // Cargar datos al iniciar
    cargarDatosIniciales();

    function cargarDatosIniciales() {
        $.get(`http://localhost/Maqueta/rest/public/datos_iniciales`, function(data) {
            // Llenar select de personal
            let options = '<option value="">Seleccione encargado</option>';
            data.personal.forEach(p => {
                options += `<option value="${p.id_personal}">${p.nombre_completo}</option>`;
            });
            $('#encargado-area').html(options);

            // Renderizar tabla
            let html = '';
            data.edificios.forEach(e => {
                html += `
                <tr>
                    <td>${e.edificio_nombre}</td>
                    <td>${e.edificio_piso}</td>
                    <td>
                        <button class="btn-borrar" data-id="${e.id_edificio}">Borrar</button>
                    </td>
                </tr>`;
            });
            $('#tabla-edificios').html(html);
        });
    }

    // Crear Edificio
    $('#guardar-nuevo-edificio').on('click', function() {
        const nombre = $('#nuevo-edificio-nombre').val();
        const piso = $('#nuevo-edificio-piso').val();
        
        if (!nombre || !piso) return alert('Llene los campos.');

        $.post(`http://localhost/Maqueta/rest/public/edificio/alta`, { nombre: nombre, piso: piso })
            .done(function(res) {
                $('#id-edificio-area').val(res.id_edificio);
                $('#seccion-crear-edificio').hide();
                $('#maqueta-container, #identificar-areas-container').show();
            })
            .fail(function(err) {
                if(err.status === 409) alert('El edificio ya existe');
            });
    });

    // Abrir Modal
    $('#abrir-modal-areas-btn').on('click', function() {
        $('#modal-areas').show();
    });

    $('#cerrar-modal').on('click', function() {
        $('#modal-areas').hide();
    });

    // Guardar Área (con imagen)
    $('#guardar-area-individual').on('click', function() {
        let formData = new FormData($('#form-area-individual')[0]);

        $.ajax({
            url: `http://localhost/Maqueta/rest/public/area/guardar_individual`,
            type: 'POST',
            data: formData,
            processData: false,
            contentType: false,
            success: function(res) {
                alert('Área guardada');
                $('#form-area-individual')[0].reset();
            }
        });
    });

    // Eliminar Edificio
    $(document).on('click', '.btn-borrar', function() {
        const id = $(this).data('id');
        if (confirm('¿Borrar edificio?')) {
            $.post(`http://localhost/Maqueta/rest/public/edificio/eliminar`, { id_edificio: id }, function() {
                cargarDatosIniciales();
            });
        }
    });
});