$(document).ready(function() {
    // 1. Cargar datos al iniciar
    cargarTabla();

    $('#formPersonal').on('submit', function(e) {
    e.preventDefault();

    const datos = {
        user: $('input[name="usuario"]').val(),
        contrasena: $('input[name="contrasena"]').val()
    };

    $.ajax({
        url: 'http://localhost/maquetafinal/rest/public/agregar-administrador',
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
    $.get('http://localhost/maquetafinal/rest/public/obtener-administradores', function(data) {
        let rows = '';
        data.forEach(p => {
            rows += `
                <tr>
                    <td><strong>${p.user}</strong></td>
                    <td>${p.contrasena}</td>
                    <td>
                        <button class="btn btn-danger" onclick="eliminarPersonal(${p.id_administrador})">Eliminar</button>
                        <button class="btn btn-edit" onclick="editarPersonal(${p.id_administrador})">Editar</button>
                    </td>
                </tr>`;
        });
        $('#tabla-cuerpo').html(rows);
    });
}

// 5. Función para eliminar
function eliminarPersonal(id) {
    if(confirm('¿Estás seguro de eliminar a este trabajador?')) {
        $.post('http://localhost/maquetafinal/rest/public/eliminar-administrador', { id: id }, function(res) {
            cargarTabla();
        });
    }
}

function editarPersonal(id) {
    $.post('http://localhost/maquetafinal/rest/public/editar-administrador', { id: id }, function(res) {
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