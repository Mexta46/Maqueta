<?php
$app->get('/prueba', function ($request, $response) {
    echo "Hola";
}); 

// index
$app->post('/login', function ($request, $response) {
    try{
        $params = $request->getParsedBody();
        $user = $params['user'];
        $pass = $params['contrasena'];

        $db = (ClaseConexion::singleton())->dbh;
        $stmt = $db->prepare("SELECT * FROM administrador WHERE user = ? AND contrasena = ?");
        $stmt->bindParam(1, $user);
        $stmt->bindParam(2, $pass);
        $stmt->execute();
        $result = $stmt->fetch(PDO::FETCH_ASSOC);
        if ($result) {
            $db=null;
            $stmt=null;
            $_SESSION['user_id'] = $result['id_administrador'];
            $_SESSION['user_name'] = $result['user'];
            $_SESSION['is_logged'] = true;
            $_SESSION['admin_id']=$_SESSION['user_id'];
            $_SESSION['last_activity'] = time();

            return $response->withRedirect('/Maqueta/inicio.html');
        } else {
            $db=null;
            $stmt=null;
            $mensaje="Credenciales de inicio denegadas";
            return $response->withRedirect('/Maqueta/index.html?msg='.$mensaje);
        }
    }
    catch(Exception $e){
        $db=null;
        $stmt=null;
        return $response->withRedirect('/Maqueta/index.html?msg='.$e);
    }
});

$app->get('/check-session', function ($request, $response) {
    return $response->withJson([
        'logged' => $_SESSION['is_logged'] ?? false,
        'nombre' => $_SESSION['user_name'] ?? '',
        'valor' => $_SESSION['user_name'] === "admin" ? true:false
    ]);
});

$app->get('/closesession', function ($request, $response) {
    session_destroy();
    return $response->withJson('/Maqueta/index.html');
});

//personal
$app->get('/obtener-personal', function ($request, $response) {
    try {
        $db = (ClaseConexion::singleton())->dbh;
        $sql = "SELECT p.*, 
                GROUP_CONCAT(
                    CONCAT('<li>', h.dia, ': ', TIME_FORMAT(h.hora_inicio, '%H:%i'), ' - ', TIME_FORMAT(h.hora_fin, '%H:%i'), '</li>')
                    ORDER BY FIELD(h.dia, 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo')
                    SEPARATOR ''
                ) as horarios_html
                FROM personal p
                LEFT JOIN horario h ON p.id_personal = h.id_personal
                GROUP BY p.id_personal
                ORDER BY p.apellidos, p.nombres";
        
        $stmt = $db->prepare($sql);
        $stmt->execute();
        $result = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        $db = null;
        return $response->withJson($result);
    } catch (Exception $e) {
        return $response->withJson(['error' => $e->getMessage()], 500);
    }
});

$app->post('/agregar-personal', function ($request, $response) {
    try {
        $params = $request->getParsedBody();
        
        $nombres = $params['nombres'];
        $apellidos = $params['apellidos'];
        $correo = $params['correo'];
        $telefono = $params['telefono'];
        $horarios = $params['horarios'] ?? [];

        $db = (ClaseConexion::singleton())->dbh;
        $db->beginTransaction();

        $stmt = $db->prepare("INSERT INTO personal (nombres, apellidos, correo, telefono) VALUES (?, ?, ?, ?)");
        $stmt->execute([$nombres, $apellidos, $correo, $telefono]);
        $id_personal = $db->lastInsertId();

        if (!empty($horarios)) {
            $stmtH = $db->prepare("INSERT INTO horario (dia, hora_inicio, hora_fin, id_personal) VALUES (?, ?, ?, ?)");
            foreach ($horarios as $h) {
                if (!empty($h['dia'])) {
                    $stmtH->execute([$h['dia'], $h['inicio'], $h['fin'], $id_personal]);
                }
            }
        }

        $db->commit();
        return $response->withJson(['status' => 'success', 'msg' => 'Personal agregado']);
    } catch (Exception $e) {
        if(isset($db)) $db->rollBack();
        return $response->withJson(['status' => 'error', 'msg' => $e->getMessage()], 500);
    }
});

$app->post('/eliminar-personal', function ($request, $response) {
    try {
        $params = $request->getParsedBody();
        $id = $params['id'];

        $db = (ClaseConexion::singleton())->dbh;
        $stmt = $db->prepare("DELETE FROM personal WHERE id_personal = ?");
        $stmt->execute([$id]);
        
        $db = null;
        return $response->withJson(['status' => 'success']);
    } catch (Exception $e) {
        return $response->withJson(['status' => 'error', 'msg' => $e->getMessage()], 500);
    }
});

$app->post('/editar-personal', function ($request, $response) {
    try {
        $params = $request->getParsedBody();
        $_SESSION['idEdiar']=$params['id'];
        return $response->withJson(['status' => 'success','url'=>'/Maqueta/editar_personal.html']);
    } catch (Exception $e) {
        return $response->withJson(['status' => 'error', 'msg' => $e->getMessage()], 500);
    }
});


//administradores
$app->get('/obtener-administradores', function ($request, $response) {
    try {
        $db = (ClaseConexion::singleton())->dbh;

        $sql = "SELECT id_administrador, user, contrasena
                FROM administrador WHERE id_administrador <> 3";

        $stmt = $db->prepare($sql);
        $stmt->execute();
        $result = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $db = null;
        return $response->withJson($result);
    } catch (Exception $e) {
        return $response->withJson(['error' => $e->getMessage()], 500);
    }
});

$app->post('/agregar-administrador', function ($request, $response) {
    try {
        $params = $request->getParsedBody();

        $user = $params['user'];
        $contrasena = $params['contrasena'];

        $db = (ClaseConexion::singleton())->dbh;

        $stmt = $db->prepare(
            "INSERT INTO administrador (user, contrasena) VALUES (?, ?)"
        );
        $stmt->execute([$user, $contrasena]);

        return $response->withJson([
            'status' => 'success',
            'msg' => 'Administrador agregado'
        ]);
    } catch (Exception $e) {
        return $response->withJson([
            'status' => 'error',
            'msg' => $e->getMessage()
        ], 500);
    }
});

$app->post('/eliminar-administrador', function ($request, $response) {
    try {
        $params = $request->getParsedBody();
        $id = $params['id'];

        $db = (ClaseConexion::singleton())->dbh;

        $stmt = $db->prepare(
            "DELETE FROM administrador WHERE id_administrador = ?"
        );
        $stmt->execute([$id]);

        return $response->withJson(['status' => 'success']);
    } catch (Exception $e) {
        return $response->withJson([
            'status' => 'error',
            'msg' => $e->getMessage()
        ], 500);
    }
});

$app->post('/editar-administrador', function ($request, $response) {
    try {
        $params = $request->getParsedBody();
        $_SESSION['idEditar'] = $params['id'];

        return $response->withJson([
            'status' => 'success',
            'url' => '/Maqueta/editar_administrador.html'
        ]);
    } catch (Exception $e) {
        return $response->withJson([
            'status' => 'error',
            'msg' => $e->getMessage()
        ], 500);
    }
});

$app->get('/datos-administrador-editar', function ($request, $response) {
    try {
        if (!isset($_SESSION['idEditar'])) {
            return $response->withJson(['status' => 'error', 'msg' => 'No hay ID de edición'], 400);
        }

        $id = $_SESSION['idEditar'];
        $db = (ClaseConexion::singleton())->dbh;

        $stmt = $db->prepare("SELECT * FROM administrador WHERE id_administrador = ?");
        $stmt->execute([$id]);
        $personal = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$personal) {
            return $response->withJson(['status' => 'error', 'msg' => 'Personal no encontrado'], 404);
        }

        $db = null;
        return $response->withJson([
            'status' => 'success',
            'personal' => $personal
        ]);
    } catch (Exception $e) {
        return $response->withJson(['status' => 'error', 'msg' => $e->getMessage()], 500);
    }
});

$app->post('/actualizar-administrador', function ($request, $response) {
    try {
        $id = $_SESSION['idEditar'];
        $params = $request->getParsedBody();
        
        $db = (ClaseConexion::singleton())->dbh;
        $db->beginTransaction();

        $stmt = $db->prepare("UPDATE administrador SET user = ?, contrasena = ? WHERE id_administrador = ?");
        $stmt->execute([
            $params['usuario'], 
            $params['contra'], 
            $id
        ]);

        $db->commit();
        $db = null;
        return $response->withJson(['status' => 'success', 'msg' => 'Cambios guardados correctamente']);
    } catch (Exception $e) {
        if(isset($db)) $db->rollBack();
        return $response->withJson(['status' => 'error', 'msg' => $e->getMessage()], 500);
    }
});

// editar personal
$app->get('/datos-personal-editar', function ($request, $response) {
    try {
        if (!isset($_SESSION['idEdiar'])) {
            return $response->withJson(['status' => 'error', 'msg' => 'No hay ID de edición'], 400);
        }

        $id = $_SESSION['idEdiar'];
        $db = (ClaseConexion::singleton())->dbh;

        $stmt = $db->prepare("SELECT * FROM personal WHERE id_personal = ?");
        $stmt->execute([$id]);
        $personal = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$personal) {
            return $response->withJson(['status' => 'error', 'msg' => 'Personal no encontrado'], 404);
        }

        $stmtH = $db->prepare("SELECT dia, hora_inicio as inicio, hora_fin as fin FROM horario WHERE id_personal = ?");
        $stmtH->execute([$id]);
        $horarios = $stmtH->fetchAll(PDO::FETCH_ASSOC);

        $db = null;
        return $response->withJson([
            'status' => 'success',
            'personal' => $personal,
            'horarios' => $horarios
        ]);
    } catch (Exception $e) {
        return $response->withJson(['status' => 'error', 'msg' => $e->getMessage()], 500);
    }
});

$app->post('/actualizar-personal', function ($request, $response) {
    try {
        $id = $_SESSION['idEdiar'];
        $params = $request->getParsedBody();
        
        $db = (ClaseConexion::singleton())->dbh;
        $db->beginTransaction();

        $stmt = $db->prepare("UPDATE personal SET nombres = ?, apellidos = ?, correo = ?, telefono = ? WHERE id_personal = ?");
        $stmt->execute([
            $params['nombres'], 
            $params['apellidos'], 
            $params['correo'], 
            $params['telefono'], 
            $id
        ]);

        $stmtDel = $db->prepare("DELETE FROM horario WHERE id_personal = ?");
        $stmtDel->execute([$id]);

        if (isset($params['horarios']) && is_array($params['horarios'])) {
            $stmtH = $db->prepare("INSERT INTO horario (dia, hora_inicio, hora_fin, id_personal) VALUES (?, ?, ?, ?)");
            foreach ($params['horarios'] as $h) {
                if (!empty($h['dia'])) {
                    $stmtH->execute([$h['dia'], $h['inicio'], $h['fin'], $id]);
                }
            }
        }

        $db->commit();
        $db = null;
        return $response->withJson(['status' => 'success', 'msg' => 'Cambios guardados correctamente']);
    } catch (Exception $e) {
        if(isset($db)) $db->rollBack();
        return $response->withJson(['status' => 'error', 'msg' => $e->getMessage()], 500);
    }
});

// funcionamiento de la maqueta
use \Psr\Http\Message\ServerRequestInterface as Request;
use \Psr\Http\Message\ResponseInterface as Response;

// Función auxiliar
function generarConfiguracionInicial($piso) {
    $numeroPiso = ($piso == 'piso1') ? '2' : '1';
    return $numeroPiso . '%0,0,0,0,0,0,0,0,0,0%000000000';
}

// 1. Obtener datos iniciales
$app->get('/datos_iniciales', function (Request $request, Response $response) {
    $conexion = new mysqli("localhost", "root", "", "gestion_edificio");
    
    $personal_query = $conexion->query("SELECT id_personal, CONCAT(nombres, ' ', apellidos) as nombre_completo FROM personal");
    $personal = [];
    while ($row = $personal_query->fetch_assoc()) { $personal[] = $row; }

    $queryEdificios = "SELECT e.id_edificio, e.nombre as edificio_nombre, e.piso as edificio_piso, e.imgMaqueta, e.configuracion,
                       GROUP_CONCAT(CONCAT(a.id_area, ':', a.nombre, ':', COALESCE(p.id_personal, 0), ':', 
                       COALESCE(CONCAT(p.nombres, ' ', p.apellidos), 'No asignado'), ':', COALESCE(a.imagen, 'Sin imagen'), ':', 
                       COALESCE(a.cuadrantes, 'No especificados'), ':', COALESCE(a.NoArea, 0)) SEPARATOR '||') as areas_info
                       FROM edificio e 
                       LEFT JOIN area a ON e.id_edificio = a.id_edificio 
                       LEFT JOIN personal p ON a.id_personal = p.id_personal
                       GROUP BY e.id_edificio ORDER BY e.nombre, e.piso";
    $edificios_query = $conexion->query($queryEdificios);
    $edificios = [];
    while ($row = $edificios_query->fetch_assoc()) { $edificios[] = $row; }

    return $response->withJson(['personal' => $personal, 'edificios' => $edificios]);
});

// 2. Alta de edificio
$app->post('/edificio/alta', function (Request $request, Response $response) {
    $conexion = new mysqli("localhost", "root", "", "gestion_edificio");
    $parsedBody = $request->getParsedBody();
    
    $nombre = $conexion->real_escape_string($parsedBody['nombre'] ?? '');
    $piso = $conexion->real_escape_string($parsedBody['piso'] ?? '');

    if (!$nombre || !in_array($piso, ['piso1', 'piso2'])) {
        return $response->withStatus(400);
    }

    $existe = $conexion->query("SELECT 1 FROM edificio WHERE nombre = '$nombre' AND piso = '$piso' LIMIT 1");
    if ($existe && $existe->num_rows > 0) return $response->withStatus(409);

    $config = generarConfiguracionInicial($piso);
    $conexion->query("INSERT INTO edificio (nombre, piso, configuracion) VALUES ('$nombre', '$piso', '$config')");
    
    return $response->withJson(['id_edificio' => $conexion->insert_id]);
});

// 3. Guardar área individual
$app->post('/area/guardar_individual', function (Request $request, Response $response) {
    $conexion = new mysqli("localhost", "root", "", "gestion_edificio");
    $parsedBody = $request->getParsedBody();
    $uploadedFiles = $request->getUploadedFiles();
    
    $id_edificio = (int)($parsedBody['id_edificio'] ?? 0);
    $nombre = $conexion->real_escape_string($parsedBody['nombre_area'] ?? '');
    $id_personal = (int)($parsedBody['encargado_area'] ?? 0);
    $cuadrantes = $conexion->real_escape_string($parsedBody['cuadrantes_area'] ?? '');
    $no_area = (int)($parsedBody['no_area'] ?? 0);

    $imagen = '';
    if (isset($uploadedFiles['imagen_area']) && $uploadedFiles['imagen_area']->getError() === UPLOAD_ERR_OK) {
        $file = $uploadedFiles['imagen_area'];
        $extension = pathinfo($file->getClientFilename(), PATHINFO_EXTENSION);
        $imagen = uniqid() . '.' . $extension;
        $target_dir = __DIR__ . '/../../uploads/areas/'; // Ajusta la ruta según la raíz de tu proyecto
        if (!file_exists($target_dir)) mkdir($target_dir, 0777, true);
        $file->moveTo($target_dir . $imagen);
    }

    $sql = "INSERT INTO area (nombre, id_edificio, id_personal, imagen, cuadrantes, NoArea) 
            VALUES ('$nombre', $id_edificio, $id_personal, '$imagen', '$cuadrantes', $no_area)";
    $conexion->query($sql);

    return $response->withJson(['success' => true, 'area_id' => $conexion->insert_id]);
});

// 4. Guardar maqueta
$app->post('/edificio/guardar_maqueta', function (Request $request, Response $response) {
    $conexion = new mysqli("localhost", "root", "", "gestion_edificio");
    $parsedBody = $request->getParsedBody();
    
    $id_edificio = (int)$parsedBody['id_edificio'];
    $imagen_base64 = $parsedBody['imagen_base64'];

    $imagen_data = base64_decode(preg_replace('#^data:image/\w+;base64,#i', '', $imagen_base64));
    $nombre_archivo = 'maqueta_' . $id_edificio . '_' . uniqid() . '.png';
    $target_dir = __DIR__ . '/../../uploads/configuraciones/';
    if (!file_exists($target_dir)) mkdir($target_dir, 0777, true);
    
    file_put_contents($target_dir . $nombre_archivo, $imagen_data);

    $conexion->query("UPDATE edificio SET imgMaqueta = '$nombre_archivo' WHERE id_edificio = $id_edificio");

    return $response->withJson(['success' => true, 'archivo' => $nombre_archivo]);
});

// 5. Eliminar edificio y sus áreas
$app->post('/edificio/eliminar', function (Request $request, Response $response) {
    $conexion = new mysqli("localhost", "root", "", "gestion_edificio");
    $id_edificio = (int)$request->getParsedBody()['id_edificio'];
    
    $conexion->query("DELETE FROM area WHERE id_edificio = $id_edificio");
    $conexion->query("DELETE FROM edificio WHERE id_edificio = $id_edificio");
    
    return $response->withJson(['success' => true]);
});

?>