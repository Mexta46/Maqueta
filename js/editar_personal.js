$(document).ready(function() {
    $.get('http://localhost/Maqueta/rest/public/datos-personal-editar', function(res) {
        if(res.status === 'success') {
            $('#edit_nombres').val(res.personal.Nombres);
            $('#edit_apellidoP').val(res.personal.ApellidoPaterno);
            $('#edit_apellidoM').val(res.personal.ApellidoMaterno);
            $('#edit_correo').val(res.personal.Correo);
            $('#edit_telefono').val(res.personal.NumeroTelefonico);

            if(res.horarios.length > 0) {
                res.horarios.forEach((h, index) => {
                    agregarFilaHorario(index, h.Dia, h.inicio, h.fin);
                });
            } else {
                agregarFilaHorario(0, '', '', '');
            }
        }
    });

    $('#btn-add-horario').click(function() {
        const index = $('.horario-row').length;
        agregarFilaHorario(index, '', '', '');
    });

    $('#formEditarPersonal').submit(function(e) {
        e.preventDefault();
        $.post('http://localhost/Maqueta/rest/public/actualizar-personal', $(this).serialize(), function(res) {
            if(res.status === 'success') {
                Swal.fire({
                    icon: 'success',
                    title: '¡Actualizado!',
                    text: res.msg,
                    timer: 1500,
                    showConfirmButton: false
                }).then(() => {
                    window.location.href = 'personal.html';
                });
            }
        });
    });
});

function agregarFilaHorario(idx, dia, inicio, fin) {
    const html = `
        <div class="horario-row">
            <select name="horarios[${idx}][dia]" required>
                <option value="">Día...</option>
                <option value="Lunes" ${dia === 'Lunes' ? 'selected' : ''}>Lunes</option>
                <option value="Martes" ${dia === 'Martes' ? 'selected' : ''}>Martes</option>
                <option value="Miércoles" ${dia === 'Miércoles' ? 'selected' : ''}>Miércoles</option>
                <option value="Jueves" ${dia === 'Jueves' ? 'selected' : ''}>Jueves</option>
                <option value="Viernes" ${dia === 'Viernes' ? 'selected' : ''}>Viernes</option>
                <option value="Sábado" ${dia === 'Sábado' ? 'selected' : ''}>Sábado</option>
                <option value="Domingo" ${dia === 'Domingo' ? 'selected' : ''}>Domingo</option>
            </select>
            <input type="time" name="horarios[${idx}][inicio]" value="${inicio}" required>
            <input type="time" name="horarios[${idx}][fin]" value="${fin}" required>
            <button type="button" class="btn btn-danger" onclick="$(this).parent().remove()">×</button>
        </div>`;
    $('#horarios-container').append(html);
}