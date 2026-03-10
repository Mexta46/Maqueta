$(document).ready(function() {
    $.get('http://localhost/maquetafinal/rest/public/check-session', function(data) {
        if (data.logged === true) {
            $('#saludo').text('Bienvenido, ' + data.nombre);
            if(!data.valor)
                $("#admin").remove();
        } else {
            window.location.href = 'index.html';
        }
    });
});

$(".logout-btn").click(function(e) {
    e.preventDefault();
    $.get('http://localhost/maquetafinal/rest/public/closesession', function(url){window.location.href=url});
});