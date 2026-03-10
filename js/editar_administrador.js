$(document).ready(function() {
    $.get('http://localhost/maquetafinal/rest/public/datos-administrador-editar', function(res) {
        if(res.status === 'success') {
            $('#usuario').val(res.personal.user);
            $('#contra').val(res.personal.contrasena);
        }
    });
    $('#formEditarPersonal').submit(function(e) {
        e.preventDefault();
        $.post('http://localhost/maquetafinal/rest/public/actualizar-administrador', $(this).serialize(), function(res) {
            if(res.status === 'success') {
                Swal.fire({
                    icon: 'success',
                    title: '¡Actualizado!',
                    text: res.msg,
                    timer: 1500,
                    showConfirmButton: false
                }).then(() => {
                    window.location.href = 'gestion_admin.html';
                });
            }
        });
    });
});