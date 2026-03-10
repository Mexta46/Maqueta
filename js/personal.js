$(document).ready(function() {
    // 1. Cargar datos al iniciar
    cargarTabla();

    // 2. Lógica para agregar campos de horario dinámicamente
    $('#btn-add-horario').click(function() {
        const idx = $('.horario-row').length;
        const fila = `
            <div class="horario-row">
                <select name="horarios[${idx}][dia]" required>
                    <option value="">Día...</option>
                    <option value="Lunes">Lunes</option><option value="Martes">Martes</option>
                    <option value="Miércoles">Miércoles</option><option value="Jueves">Jueves</option>
                    <option value="Viernes">Viernes</option><option value="Sábado">Sábado</option>
                    <option value="Domingo">Domingo</option>
                </select>
                <input type="time" name="horarios[${idx}][inicio]" required title="Inicio">
                <input type="time" name="horarios[${idx}][fin]" required title="Fin">
                <button type="button" class="btn btn-danger" onclick="$(this).parent().remove()">×</button>
            </div>`;
        $('#horarios-container').append(fila);
    });

    $('#formPersonal').on('submit', function(e) {
    e.preventDefault();

    const datos = {
        nombres: $('input[name="nombres"]').val(),
        apellidos: $('input[name="apellidos"]').val(),
        correo: $('input[name="correo"]').val(),
        telefono: $('input[name="telefono"]').val(),
        horarios: []
    };

    $('.horario-row').each(function() {
        const fila = $(this);
        datos.horarios.push({
            dia: fila.find('select').val(),
            inicio: fila.find('input[type="time"]').first().val(),
            fin: fila.find('input[type="time"]').last().val()
        });
    });

    $.ajax({
        url: 'http://localhost/maquetafinal/rest/public/agregar-personal',
        type: 'POST',
        contentType: 'application/json',
        data: JSON.stringify(datos),
        success: function(res) {
            if(res.status === 'success') {
                alert('Guardado correctamente');
                location.reload();
            } else {
                alert('Error: ' + res.msg);
            }
        },
        error: function(xhr) {
            console.error("Error en servidor:", xhr.responseText);
        }
    });
});
});

// 4. Función para listar personal
function cargarTabla() {
    $.get('http://localhost/maquetafinal/rest/public/obtener-personal', function(data) {
        let rows = '';
        data.forEach(p => {
            rows += `
                <tr>
                    <td><strong>${p.apellidos}, ${p.nombres}</strong></td>
                    <td>${p.correo}<br><small>${p.telefono || ''}</small></td>
                    <td><ul class="horarios-list">${p.horarios_html || 'Sin horario'}</ul></td>
                    <td>
                        <button class="btn btn-danger" onclick="eliminarPersonal(${p.id_personal})">Eliminar</button>
                        <button class="btn btn-edit" onclick="editarPersonal(${p.id_personal})">Editar</button>
                    </td>
                </tr>`;
        });
        $('#tabla-cuerpo').html(rows);
    });
}

// 5. Función para eliminar
function eliminarPersonal(id) {
    if(confirm('¿Estás seguro de eliminar a este trabajador?')) {
        $.post('http://localhost/maquetafinal/rest/public/eliminar-personal', { id: id }, function(res) {
            cargarTabla();
        });
    }
}

function editarPersonal(id) {
    $.post('http://localhost/maquetafinal/rest/public/editar-personal', { id: id }, function(res) {
        if(res.status)
            window.location.href=res.url;
        else
            Swal.fire({
                icon: "error",
                title: "Error",
                text: res.msg,
                showConfirmButton: false,
                timer: 1500
            });
    });
}