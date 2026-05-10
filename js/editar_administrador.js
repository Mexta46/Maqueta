$(document).ready(function() {
    $.get('http://localhost/Maqueta/rest/public/datos-administrador-editar', function(res) {
        if(res.status === 'success') {
            $('#usuario').val(res.personal.User);
            $('#contra').val(res.personal.Contrasena);
        }
    });
    $('#formEditarPersonal').submit(function(e) {
        e.preventDefault();
        $.post('http://localhost/Maqueta/rest/public/actualizar-administrador', $(this).serialize(), function(res) {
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