<?php
$app->get('/prueba', function ($request, $response) {
    echo "Hola";
}); 

$app->post('/login', function ($request, $response) {
    try{
        $params = $request->getParsedBody();
        $user = $params['user'];
        $pass = $params['contrasena'];

        $db = (ClaseConexion::singleton())->dbh;
        $stmt = $db->prepare("SELECT * FROM Administrador WHERE User = ? AND Contrasena = ?");
        $stmt->bindParam(1, $user);
        $stmt->bindParam(2, $pass);
        $stmt->execute();
        $result = $stmt->fetch(PDO::FETCH_ASSOC);
        if ($result) {
            $db=null;
            $stmt=null;
            $_SESSION['user_id'] = $result['IdAdministrador'];
            $_SESSION['user_name'] = $result['User'];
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
                    CONCAT('<li>', h.Dia, ': ', TIME_FORMAT(h.HoraInicio, '%H:%i'), ' - ', TIME_FORMAT(h.HoraFin, '%H:%i'), '</li>')
                    ORDER BY FIELD(h.Dia, 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo')
                    SEPARATOR ''
                ) as horarios_html
                FROM Personal p
                LEFT JOIN Horario h ON p.IdPersonal = h.IdPersonal
                GROUP BY p.IdPersonal
                ORDER BY p.ApellidoPaterno, p.ApellidoMaterno, p.Nombres";
        
        $stmt = $db->prepare($sql);
        $stmt->execute();
        $result = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        $db = null;
        return $response->withJson($result);
    } catch (Exception $e) {
        return $response->withJson(['error' => $e->getMessage()], 500);
    }
}); //modificado

$app->post('/agregar-personal', function ($request, $response) {
    try {
        $params = $request->getParsedBody();
        
        $nombres = $params['nombres'];
        $apellidoP = $params['apellidoP'];
        $apellidoM = $params['apellidoM'];
        $correo = $params['correo'];
        $telefono = $params['telefono'];
        $horarios = $params['horarios'] ?? [];

        $db = (ClaseConexion::singleton())->dbh;
        $db->beginTransaction();

        $stmt = $db->prepare("INSERT INTO Personal (Nombres, ApellidoPaterno, ApellidoMaterno, Correo, NumeroTelefonico) VALUES (?, ?, ?, ?, ?)");
        $stmt->execute([$nombres, $apellidoP, $apellidoM, $correo, $telefono]);
        $id_personal = $db->lastInsertId();

        if (!empty($horarios)) {
            $stmtH = $db->prepare("INSERT INTO Horario (Dia, HoraInicio, HoraFin, IdPersonal) VALUES (?, ?, ?, ?)");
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
}); //modificado

$app->post('/eliminar-personal', function ($request, $response) {
    try {
        $params = $request->getParsedBody();
        $id = $params['id'];

        $db = (ClaseConexion::singleton())->dbh;
        $stmt = $db->prepare("DELETE FROM Personal WHERE IdPersonal = ?");
        $stmt->execute([$id]);
        
        $db = null;
        return $response->withJson(['status' => 'success']);
    } catch (Exception $e) {
        return $response->withJson(['status' => 'error', 'msg' => $e->getMessage()], 500);
    }
}); //modificado

$app->post('/editar-personal', function ($request, $response) {
    try {
        $params = $request->getParsedBody();
        $_SESSION['idEdiar']=$params['id'];
        return $response->withJson(['status' => 'success','url'=>'/Maqueta/editar_personal.html']);
    } catch (Exception $e) {
        return $response->withJson(['status' => 'error', 'msg' => $e->getMessage()], 500);
    }
}); //modificado


//administradores
$app->get('/obtener-administradores', function ($request, $response) {
    try {
        $db = (ClaseConexion::singleton())->dbh;

        $sql = "SELECT IdAdministrador, User, Contrasena
                FROM Administrador WHERE IdAdministrador <> 1";

        $stmt = $db->prepare($sql);
        $stmt->execute();
        $result = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $db = null;
        return $response->withJson($result);
    } catch (Exception $e) {
        return $response->withJson(['error' => $e->getMessage()], 500);
    }
}); //modificado

$app->post('/agregar-administrador', function ($request, $response) {
    try {
        $params = $request->getParsedBody();

        $user = $params['user'];
        $contrasena = $params['contrasena'];

        $db = (ClaseConexion::singleton())->dbh;

        $stmt = $db->prepare(
            "INSERT INTO Administrador (User, Contrasena) VALUES (?, ?)"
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
}); //modificado

$app->post('/eliminar-administrador', function ($request, $response) {
    try {
        $params = $request->getParsedBody();
        $id = $params['id'];

        $db = (ClaseConexion::singleton())->dbh;

        $stmt = $db->prepare(
            "DELETE FROM Administrador WHERE IdAdministrador = ?"
        );
        $stmt->execute([$id]);

        return $response->withJson(['status' => 'success']);
    } catch (Exception $e) {
        return $response->withJson([
            'status' => 'error',
            'msg' => $e->getMessage()
        ], 500);
    }
}); //modificado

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

        $stmt = $db->prepare("SELECT * FROM Administrador WHERE IdAdministrador = ?");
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
}); //modificado

$app->post('/actualizar-administrador', function ($request, $response) {
    try {
        $id = $_SESSION['idEditar'];
        $params = $request->getParsedBody();
        
        $db = (ClaseConexion::singleton())->dbh;
        $db->beginTransaction();

        $stmt = $db->prepare("UPDATE Administrador SET User = ?, Contrasena = ? WHERE IdAdministrador = ?");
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
}); // modificado

$app->get('/datos-personal-editar', function ($request, $response) {
    try {
        if (!isset($_SESSION['idEdiar'])) {
            return $response->withJson(['status' => 'error', 'msg' => 'No hay ID de edición'], 400);
        }

        $id = $_SESSION['idEdiar'];
        $db = (ClaseConexion::singleton())->dbh;

        $stmt = $db->prepare("SELECT * FROM Personal WHERE IdPersonal = ?");
        $stmt->execute([$id]);
        $personal = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$personal) {
            return $response->withJson(['status' => 'error', 'msg' => 'Personal no encontrado'], 404);
        }

        $stmtH = $db->prepare("SELECT Dia, HoraInicio as inicio, HoraFin as fin FROM Horario WHERE IdPersonal = ?");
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
}); //modificado

$app->post('/actualizar-personal', function ($request, $response) {
    try {
        $id = $_SESSION['idEdiar'];
        $params = $request->getParsedBody();
        
        $db = (ClaseConexion::singleton())->dbh;
        $db->beginTransaction();

        $stmt = $db->prepare("UPDATE Personal SET Nombres = ?, ApellidoPaterno = ?, ApellidoMaterno = ?, Correo = ?, NumeroTelefonico = ? WHERE IdPersonal = ?");
        $stmt->execute([
            $params['nombres'], 
            $params['apellidoP'], 
            $params['apellidoM'],
            $params['correo'], 
            $params['telefono'], 
            $id
        ]);

        $stmtDel = $db->prepare("DELETE FROM Horario WHERE IdPersonal = ?");
        $stmtDel->execute([$id]);

        if (isset($params['horarios']) && is_array($params['horarios'])) {
            $stmtH = $db->prepare("INSERT INTO Horario (Dia, HoraInicio, HoraFin, IdPersonal) VALUES (?, ?, ?, ?)");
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
}); //modificado

use \Psr\Http\Message\ServerRequestInterface as Request;
use \Psr\Http\Message\ResponseInterface as Response;
/*
VIEJO
function generarConfiguracionInicial($piso) {
    $numeroPiso = ($piso == 'piso1') ? '1' : '2';
    return $numeroPiso . '%0,0,0,0,0,0,0,0,0,0%000000000';
}

$app->get('/datos_iniciales', function (Request $request, Response $response) {
    $conexion = (ClaseConexion::singleton())->dbh;
    
    $stmtP = $conexion->prepare("SELECT id_personal, CONCAT(nombres, ' ', apellidos) as nombre_completo FROM personal");
    $stmtP->execute();
    $personal = $stmtP->fetchAll(PDO::FETCH_ASSOC);

    $conexion->exec("SET SESSION group_concat_max_len = 1000000");
    
    $queryEdificios = "SELECT e.id_edificio, e.nombre as edificio_nombre, e.piso as edificio_piso, e.imgMaqueta, e.configuracion,
                       GROUP_CONCAT(CONCAT(a.id_area, ':', a.nombre, ':', COALESCE(p.id_personal, 0), ':', 
                       COALESCE(CONCAT(p.nombres, ' ', p.apellidos), 'No asignado'), ':', COALESCE(a.imagen, 'Sin imagen'), ':', 
                       COALESCE(a.cuadrantes, 'No especificados'), ':', COALESCE(a.NoArea, 0)) SEPARATOR '||') as areas_info
                       FROM edificio e 
                       LEFT JOIN area a ON e.id_edificio = a.id_edificio 
                       LEFT JOIN personal p ON a.id_personal = p.id_personal
                       GROUP BY e.id_edificio ORDER BY e.nombre, e.piso";
    
    $stmtE = $conexion->prepare($queryEdificios);
    $stmtE->execute();
    $edificios = $stmtE->fetchAll(PDO::FETCH_ASSOC);

    return $response->withJson(['personal' => $personal, 'edificios' => $edificios]);
});

$app->post('/edificio/alta', function (Request $request, Response $response) {
    $conexion = (ClaseConexion::singleton())->dbh;
    $parsedBody = $request->getParsedBody();
    
    $nombre = $parsedBody['nombre'] ?? '';
    $piso = $parsedBody['piso'] ?? '';

    if (!$nombre || !in_array($piso, ['piso1', 'piso2'])) return $response->withStatus(400);

    $stmtCheck = $conexion->prepare("SELECT 1 FROM edificio WHERE nombre = ? AND piso = ? LIMIT 1");
    $stmtCheck->execute([$nombre, $piso]);
    
    if ($stmtCheck->fetch()) return $response->withStatus(409);

    $config = generarConfiguracionInicial($piso);
    $stmtIns = $conexion->prepare("INSERT INTO edificio (nombre, piso, configuracion) VALUES (?, ?, ?)");
    $stmtIns->execute([$nombre, $piso, $config]);
    
    return $response->withJson(['id_edificio' => $conexion->lastInsertId()]);
});

$app->post('/area/guardar_individual', function (Request $request, Response $response) {
    $conexion = (ClaseConexion::singleton())->dbh;
    $parsedBody = $request->getParsedBody();
    $uploadedFiles = $request->getUploadedFiles();
    
    $id_edificio = (int)($parsedBody['id_edificio'] ?? 0);
    $nombre = $parsedBody['nombre_area'] ?? '';
    $id_personal = (int)($parsedBody['encargado_area'] ?? 0);
    $cuadrantes = $parsedBody['cuadrantes_area'] ?? '';
    $no_area = (int)($parsedBody['no_area'] ?? 0);

    $imagen = '';
    if (isset($uploadedFiles['imagen_area']) && $uploadedFiles['imagen_area']->getError() === UPLOAD_ERR_OK) {
        $file = $uploadedFiles['imagen_area'];
        $imagen = uniqid() . '.' . pathinfo($file->getClientFilename(), PATHINFO_EXTENSION);
        $file->moveTo(__DIR__ . '/../../uploads/areas/' . $imagen);
    }

    $stmt = $conexion->prepare("INSERT INTO area (nombre, id_edificio, id_personal, imagen, cuadrantes, NoArea) VALUES (?, ?, ?, ?, ?, ?)");
    $stmt->execute([$nombre, $id_edificio, $id_personal, $imagen, $cuadrantes, $no_area]);

    return $response->withJson(['success' => true, 'area_id' => $conexion->lastInsertId()]);
});

$app->post('/area/limpiar_edificio', function (Request $request, Response $response) {
    $conexion = (ClaseConexion::singleton())->dbh;
    $id_edificio = (int)($request->getParsedBody()['id_edificio'] ?? 0);
    
    try {
        $stmt = $conexion->prepare("DELETE FROM area WHERE id_edificio = ?");
        $stmt->execute([$id_edificio]);
        
        return $response->withJson(['success' => true]);
    } catch (Exception $e) {
        return $response->withJson(['success' => false, 'error' => $e->getMessage()], 500);
    }
});

$app->post('/edificio/guardar_maqueta', function (Request $request, Response $response) {
    $conexion = (ClaseConexion::singleton())->dbh;
    $parsedBody = $request->getParsedBody();
    
    $id_edificio = (int)$parsedBody['id_edificio'];
    $imagen_base64 = $parsedBody['imagen_base64'];

    $imagen_data = base64_decode(preg_replace('#^data:image/\w+;base64,#i', '', $imagen_base64));
    $nombre_archivo = 'maqueta_' . $id_edificio . '_' . uniqid() . '.png';
    file_put_contents(__DIR__ . '/../../uploads/configuraciones/' . $nombre_archivo, $imagen_data);

    $stmt = $conexion->prepare("UPDATE edificio SET imgMaqueta = ? WHERE id_edificio = ?");
    $stmt->execute([$nombre_archivo, $id_edificio]);

    return $response->withJson(['success' => true, 'archivo' => $nombre_archivo]);
});

$app->post('/edificio/eliminar', function (Request $request, Response $response) {
    $conexion = (ClaseConexion::singleton())->dbh;
    $id_edificio = (int)($request->getParsedBody()['id_edificio'] ?? 0);
    
    try {
        $conexion->beginTransaction();

        $stmt1 = $conexion->prepare("DELETE FROM area WHERE id_edificio = ?");
        $stmt1->execute([$id_edificio]);

        $stmt2 = $conexion->prepare("DELETE FROM edificio WHERE id_edificio = ?");
        $stmt2->execute([$id_edificio]);

        $conexion->commit();
        return $response->withJson(['success' => true]);
    } catch (Exception $e) {
        $conexion->rollBack();
        return $response->withJson(['success' => false, 'error' => $e->getMessage()], 500);
    }
});

$app->post('/edificio/actualizar_configuracion', function(Request $request,Response $response){
    $conexion=(ClaseConexion::singleton())->dbh;
    $id_edificio = (int)($request->getParsedBody()['id_edificio'] ?? 0);
    $configuracion = $request->getParsedBody()['configuracion'];

    try {
        $conexion->beginTransaction();

        $stmt1 = $conexion->prepare("UPDATE edificio SET configuracion = ? WHERE id_edificio = ?");
        $stmt1->execute([$configuracion,$id_edificio]);

        $conexion->commit();
        return $response->withJson(['success' => true]);
    } catch (Exception $e) {
        $conexion->rollBack();
        return $response->withJson(['success' => false, 'error' => $e->getMessage()], 500);
    }
});*/

//Nuevo

function tipoEdificioCanonicoMaqueta($tipo) {
    $t = strtoupper(trim((string)$tipo));

    if ($t === '1') return 'A';
    if ($t === '2') return 'E';

    return $t;
}

function tiposEdificioCompatiblesMaqueta($tipo) {
    $t = tipoEdificioCanonicoMaqueta($tipo);

    if ($t === 'A') return ['A', '1'];
    if ($t === 'E') return ['E', '2'];

    return [$t];
}

function placeholdersMaqueta($cantidad) {
    return implode(',', array_fill(0, $cantidad, '?'));
}

$app->get('/mapa/nombres_activos', function (Request $request, Response $response) {
    try {
        $conexion = (ClaseConexion::singleton())->dbh;
        $stmt = $conexion->prepare("SELECT TipoEdificio, Nombre FROM Edificio WHERE Seleccionado = 1");
        $stmt->execute();
        $edificiosActivos = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $nombreE = "Edificio E";
        $nombreA = "Edificio A";

        foreach($edificiosActivos as $ed) {
            $tipo = tipoEdificioCanonicoMaqueta($ed['TipoEdificio'] ?? '');

            if ($tipo === 'E') { $nombreE = $ed['Nombre']; }
            if ($tipo === 'A') { $nombreA = $ed['Nombre']; }
        }

        return $response->withJson([
            'nombre_edificio_e' => $nombreE,
            'nombre_edificio_a' => $nombreA
        ]);
    } catch (Exception $e) {
        return $response->withJson([
            'nombre_edificio_e' => 'Edificio E',
            'nombre_edificio_a' => 'Edificio A',
            'error' => $e->getMessage()
        ], 500);
    }
});

$app->post('/edificio/alta_configuracion_e', function (Request $request, Response $response) {
    try {
        $conexion = (ClaseConexion::singleton())->dbh;
        $nombre = trim($request->getParsedBody()['nombre'] ?? '');

        if ($nombre === '') {
            return $response->withJson(['success' => false, 'error' => 'Nombre requerido'], 400);
        }

        $conexion->beginTransaction();

        $stmtEd = $conexion->prepare("INSERT INTO Edificio (TipoEdificio, Nombre, ImgMaqueta, Seleccionado) VALUES ('E', ?, '', 0)");
        $stmtEd->execute([$nombre]);
        $idEdificio = $conexion->lastInsertId();

        $configPiso1 = "0,0,0,0,0,0,0,0,0,0%000000000";
        $configPiso2 = "0,0,0,0,0,0,0,0,0,0%FF3B30,34C759,007AFF,FF9500,AF52DE,00C7BE,FFCC00";

        $stmtPiso = $conexion->prepare("INSERT INTO Piso (IdEdificio, IdEsp, TipoPiso, Imagen, Configuracion) VALUES (?, ?, ?, '', ?)");

        $stmtPiso->execute([$idEdificio, 3, 1, $configPiso1]);
        $stmtPiso->execute([$idEdificio, 4, 2, $configPiso2]);

        $conexion->commit();
        return $response->withJson(['success' => true, 'id_edificio' => $idEdificio]);

    } catch (Exception $e) {
        if(isset($conexion)) $conexion->rollBack();
        return $response->withJson(['success' => false, 'error' => $e->getMessage()], 500);
    }
});

$app->post('/edificio/alta_configuracion_a', function (Request $request, Response $response) {
    try {
        $conexion = (ClaseConexion::singleton())->dbh;
        $nombre = trim($request->getParsedBody()['nombre'] ?? '');

        if ($nombre === '') {
            return $response->withJson(['success' => false, 'error' => 'Nombre requerido'], 400);
        }

        $conexion->beginTransaction();

        $stmtEd = $conexion->prepare("INSERT INTO Edificio (TipoEdificio, Nombre, ImgMaqueta, Seleccionado) VALUES ('A', ?, '', 0)");
        $stmtEd->execute([$nombre]);
        $idEdificio = $conexion->lastInsertId();

        $configPiso1 = "0,0,0,0,0,0,0,0%0000000000";
        $configPiso2 = "0,0,0,0,0,0%00000000";

        $stmtPiso = $conexion->prepare("INSERT INTO Piso (IdEdificio, IdEsp, TipoPiso, Imagen, Configuracion) VALUES (?, ?, ?, '', ?)");

        $stmtPiso->execute([$idEdificio, 1, 1, $configPiso1]);
        $stmtPiso->execute([$idEdificio, 2, 2, $configPiso2]);

        $conexion->commit();
        return $response->withJson(['success' => true, 'id_edificio' => $idEdificio]);

    } catch (Exception $e) {
        if(isset($conexion)) $conexion->rollBack();
        return $response->withJson(['success' => false, 'error' => $e->getMessage()], 500);
    }
});

$app->post('/edificio/alta_configuracion_basica', function (Request $request, Response $response) {
    try {
        $conexion = (ClaseConexion::singleton())->dbh;
        $params = $request->getParsedBody();

        $nombre = trim($params['nombre'] ?? '');
        $tipoEdificio = tipoEdificioCanonicoMaqueta($params['tipo_edificio'] ?? '');

        if ($nombre === '') {
            return $response->withJson(['success' => false, 'error' => 'Nombre requerido'], 400);
        }

        if ($tipoEdificio === '' || in_array($tipoEdificio, ['A', 'E'], true)) {
            return $response->withJson(['success' => false, 'error' => 'Tipo de edificio no válido para configuración básica'], 400);
        }

        $stmtEd = $conexion->prepare("INSERT INTO Edificio (TipoEdificio, Nombre, ImgMaqueta, Seleccionado) VALUES (?, ?, '', 0)");
        $stmtEd->execute([$tipoEdificio, $nombre]);

        return $response->withJson([
            'success' => true,
            'id_edificio' => $conexion->lastInsertId()
        ]);

    } catch (Exception $e) {
        return $response->withJson(['success' => false, 'error' => $e->getMessage()], 500);
    }
});

$app->get('/edificios_configuraciones/{tipo}', function (Request $request, Response $response, array $args) {
    try {
        $conexion = (ClaseConexion::singleton())->dbh;
        $tipo = tipoEdificioCanonicoMaqueta($args['tipo'] ?? '');
        $tiposCompatibles = tiposEdificioCompatiblesMaqueta($tipo);

        if ($tipo === '') {
            return $response->withJson([]);
        }

        $conexion->exec("SET SESSION group_concat_max_len = 1000000");

        $placeholders = placeholdersMaqueta(count($tiposCompatibles));

        $query = "SELECT 
                  e.IdEdificio, 
                  e.Nombre as edificio_nombre, 
                  e.Seleccionado,

                  GROUP_CONCAT(
                    DISTINCT CONCAT(pi.IdPiso, ':', pi.TipoPiso, ':', pi.Configuracion)
                    ORDER BY pi.TipoPiso ASC
                    SEPARATOR '||'
                  ) as pisos_info,

                  GROUP_CONCAT(
                    DISTINCT CONCAT(pi.IdPiso, '::', a.Nombre, '::', a.Cuadrantes)
                    SEPARATOR '|||'
                  ) as raw_areas_info,

                  GROUP_CONCAT(
                    DISTINCT CONCAT(pi.IdPiso, '::', a.Cuadrantes, '::', COALESCE(a.IdPersonal, ''))
                    SEPARATOR '|||'
                  ) as raw_personal_info,

                  GROUP_CONCAT(
                    DISTINCT CONCAT(
                        '<div style=\"border-left: 3px solid #1a472a; padding-left: 8px; margin-bottom:4px;\"><b>',
                        a.Nombre,
                        '</b> - ',
                        COALESCE(CONCAT(p.Nombres, ' ', p.ApellidoPaterno), 'Sin asignar'),
                        '</div>'
                    )
                    SEPARATOR ''
                  ) as areas_info

                  FROM Edificio e 
                  LEFT JOIN Piso pi ON e.IdEdificio = pi.IdEdificio
                  LEFT JOIN Area a ON pi.IdPiso = a.IdPiso 
                  LEFT JOIN Personal p ON a.IdPersonal = p.IdPersonal
                  WHERE e.TipoEdificio IN ($placeholders)
                  GROUP BY e.IdEdificio, e.Nombre, e.Seleccionado 
                  ORDER BY e.Seleccionado DESC, e.Nombre ASC";

        $stmt = $conexion->prepare($query);
        $stmt->execute($tiposCompatibles);

        return $response->withJson($stmt->fetchAll(PDO::FETCH_ASSOC));

    } catch (Exception $e) {
        return $response->withJson(['error' => $e->getMessage()], 500);
    }
});


$app->post('/edificio/seleccionar', function (Request $request, Response $response) {
    $conexion = (ClaseConexion::singleton())->dbh;
    $id_edificio = (int)($request->getParsedBody()['id_edificio'] ?? 0);
    $tipo_edificio = tipoEdificioCanonicoMaqueta($request->getParsedBody()['tipo_edificio'] ?? '');

    if (!$id_edificio || $tipo_edificio === '') {
        return $response->withJson(['success' => false, 'error' => 'Faltan datos'], 400);
    }

    try {
        $conexion->beginTransaction();

        $tiposCompatibles = tiposEdificioCompatiblesMaqueta($tipo_edificio);
        $placeholders = placeholdersMaqueta(count($tiposCompatibles));

        $stmtDesact = $conexion->prepare("UPDATE Edificio SET Seleccionado = 0 WHERE TipoEdificio IN ($placeholders)");
        $stmtDesact->execute($tiposCompatibles);

        $stmtAct = $conexion->prepare("UPDATE Edificio SET Seleccionado = 1 WHERE IdEdificio = ?");
        $stmtAct->execute([$id_edificio]);

        $conexion->commit();
        return $response->withJson(['success' => true]);
    } catch (Exception $e) {
        $conexion->rollBack();
        return $response->withJson(['success' => false, 'error' => $e->getMessage()], 500);
    }
});

$app->post('/edificio/renombrar_inactivo', function (Request $request, Response $response) {
    $conexion = (ClaseConexion::singleton())->dbh;
    $parsedBody = $request->getParsedBody();

    $id_edificio = (int)($parsedBody['id_edificio'] ?? 0);
    $nuevo_nombre = trim($parsedBody['nuevo_nombre'] ?? '');

    if (!$id_edificio || $nuevo_nombre === '') {
         return $response->withJson(['success' => false, 'error' => 'Datos incompletos'], 400);
    }

    try {
        $stmt = $conexion->prepare("UPDATE Edificio SET Nombre = ? WHERE IdEdificio = ?");
        $stmt->execute([$nuevo_nombre, $id_edificio]);

        return $response->withJson(['success' => true]);
    } catch (Exception $e) {
        return $response->withJson(['success' => false, 'error' => $e->getMessage()], 500);
    }
});

$app->post('/edificio/eliminar_inactivo', function (Request $request, Response $response) {
    $conexion = (ClaseConexion::singleton())->dbh;
    $id_edificio = (int)($request->getParsedBody()['id_edificio'] ?? 0);

    if (!$id_edificio) {
        return $response->withJson(['success' => false, 'error' => 'ID de edificio no proporcionado'], 400);
    }

    try {
        $conexion->beginTransaction();

        $stmtAreas = $conexion->prepare("DELETE a FROM Area a INNER JOIN Piso p ON a.IdPiso = p.IdPiso WHERE p.IdEdificio = ?");
        $stmtAreas->execute([$id_edificio]);

        $stmtPisos = $conexion->prepare("DELETE FROM Piso WHERE IdEdificio = ?");
        $stmtPisos->execute([$id_edificio]);

        $stmtEdif = $conexion->prepare("DELETE FROM Edificio WHERE IdEdificio = ?");
        $stmtEdif->execute([$id_edificio]);

        $conexion->commit();
        return $response->withJson(['success' => true]);
    } catch (Exception $e) {
        $conexion->rollBack();
        return $response->withJson(['success' => false, 'error' => $e->getMessage()], 500);
    }
});

$app->post('/piso/guardar_todo', function (Request $request, Response $response) {
    $conexion = (ClaseConexion::singleton())->dbh;
    $params = $request->getParsedBody();

    $id_piso = (int)($params['id_piso'] ?? 0);
    $configuracion = trim($params['configuracion'] ?? '');
    $areas = $params['areas'] ?? []; 

    if (!$id_piso || empty($configuracion)) {
        return $response->withJson([
            'success' => false,
            'error' => 'Datos incompletos'
        ], 400);
    }

    if (!is_array($areas) || count($areas) === 0) {
        return $response->withJson([
            'success' => false,
            'error' => 'Debes identificar y nombrar todas las áreas antes de guardar.'
        ], 400);
    }

    $nombresAreas = [];

    foreach ($areas as $index => $area) {
        $nombre = trim($area['nombre'] ?? '');
        $cuadrantes = trim($area['cuadrantes'] ?? '');

        if ($nombre === '') {
            return $response->withJson([
                'success' => false,
                'error' => 'Todas las áreas deben tener un nombre. Falta el nombre del área número ' . ($index + 1) . '.'
            ], 400);
        }

        if ($cuadrantes === '') {
            return $response->withJson([
                'success' => false,
                'error' => 'Todas las áreas deben tener cuadrantes asignados. Falta información en el área número ' . ($index + 1) . '.'
            ], 400);
        }

        $nombreNormalizado = strtolower(preg_replace('/\s+/', ' ', $nombre));

        if (in_array($nombreNormalizado, $nombresAreas, true)) {
            return $response->withJson([
                'success' => false,
                'error' => 'No puedes repetir nombres de áreas dentro del mismo piso: "' . $nombre . '".'
            ], 400);
        }

        $nombresAreas[] = $nombreNormalizado;

        $areas[$index]['nombre'] = preg_replace('/\s+/', ' ', $nombre);
        $areas[$index]['cuadrantes'] = $cuadrantes;
    }

    try {
        $conexion->beginTransaction();

        $stmtInfoPiso = $conexion->prepare("SELECT IdEdificio FROM Piso WHERE IdPiso = ?");
        $stmtInfoPiso->execute([$id_piso]);
        $pisoActual = $stmtInfoPiso->fetch(PDO::FETCH_ASSOC);

        if (!$pisoActual) {
            $conexion->rollBack();
            return $response->withJson([
                'success' => false,
                'error' => 'Piso no encontrado'
            ], 404);
        }

        $id_edificio = (int)$pisoActual['IdEdificio'];

        $personalNuevo = [];

        foreach ($areas as $area) {
            if (!empty($area['id_personal'])) {
                $personalNuevo[] = (int)$area['id_personal'];
            }
        }

        if (count($personalNuevo) !== count(array_unique($personalNuevo))) {
            $conexion->rollBack();
            return $response->withJson([
                'success' => false,
                'error' => 'No puedes asignar el mismo personal a más de un área dentro del mismo piso.'
            ], 400);
        }

        if (!empty($personalNuevo)) {
            $placeholders = implode(',', array_fill(0, count($personalNuevo), '?'));

            $sqlDuplicado = "SELECT 
                                a.IdPersonal,
                                CONCAT(p.Nombres, ' ', p.ApellidoPaterno) AS NombrePersonal
                             FROM Area a
                             INNER JOIN Piso pi ON a.IdPiso = pi.IdPiso
                             LEFT JOIN Personal p ON a.IdPersonal = p.IdPersonal
                             WHERE pi.IdEdificio = ?
                             AND pi.IdPiso <> ?
                             AND a.IdPersonal IN ($placeholders)
                             LIMIT 1";

            $stmtDup = $conexion->prepare($sqlDuplicado);
            $stmtDup->execute(array_merge([$id_edificio, $id_piso], $personalNuevo));
            $duplicado = $stmtDup->fetch(PDO::FETCH_ASSOC);

            if ($duplicado) {
                $conexion->rollBack();
                return $response->withJson([
                    'success' => false,
                    'error' => 'El personal ' . ($duplicado['NombrePersonal'] ?? '') . ' ya está asignado en otro piso de este mismo edificio.'
                ], 400);
            }
        }

        $stmtPiso = $conexion->prepare("UPDATE Piso SET Configuracion = ? WHERE IdPiso = ?");
        $stmtPiso->execute([$configuracion, $id_piso]);

        $stmtDel = $conexion->prepare("DELETE FROM Area WHERE IdPiso = ?");
        $stmtDel->execute([$id_piso]);

        $stmtArea = $conexion->prepare("
            INSERT INTO Area 
            (Nombre, IdPiso, IdPersonal, Cuadrantes, NoArea, Imagen) 
            VALUES (?, ?, ?, ?, ?, '')
        ");

        foreach ($areas as $index => $area) {
            $id_personal = !empty($area['id_personal']) ? (int)$area['id_personal'] : null;

            $stmtArea->execute([
                $area['nombre'],
                $id_piso,
                $id_personal,
                $area['cuadrantes'],
                $index + 1 
            ]);
        }

        $conexion->commit();

        return $response->withJson([
            'success' => true
        ]);

    } catch (Exception $e) {
        if (isset($conexion)) {
            $conexion->rollBack();
        }

        return $response->withJson([
            'success' => false,
            'error' => $e->getMessage()
        ], 500);
    }
});


$app->get('/esp32/listar', function (Request $request, Response $response) {
    try {
        $conexion = (ClaseConexion::singleton())->dbh;

        $stmt = $conexion->prepare("
            SELECT 
                IdEsp,
                DireccionIp
            FROM Esp32
            ORDER BY IdEsp ASC
        ");

        $stmt->execute();

        return $response->withJson([
            'success' => true,
            'esp32' => $stmt->fetchAll(PDO::FETCH_ASSOC)
        ]);

    } catch (Exception $e) {
        return $response->withJson([
            'success' => false,
            'error' => $e->getMessage()
        ], 500);
    }
});


$app->post('/esp32/actualizar_ip', function (Request $request, Response $response) {
    $conexion = (ClaseConexion::singleton())->dbh;
    $params = $request->getParsedBody();

    $id_esp = (int)($params['id_esp'] ?? 0);
    $direccion_ip = trim($params['direccion_ip'] ?? '');

    if (!$id_esp) {
        return $response->withJson([
            'success' => false,
            'error' => 'ID de ESP32 no proporcionado'
        ], 400);
    }

    if ($direccion_ip !== '' && !filter_var($direccion_ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) {
        return $response->withJson([
            'success' => false,
            'error' => 'La dirección IP no tiene un formato válido'
        ], 400);
    }

    try {
        $stmt = $conexion->prepare("
            UPDATE Esp32 
            SET DireccionIp = ? 
            WHERE IdEsp = ?
        ");

        $stmt->execute([$direccion_ip, $id_esp]);

        return $response->withJson([
            'success' => true,
            'direccion_ip' => $direccion_ip
        ]);

    } catch (Exception $e) {
        return $response->withJson([
            'success' => false,
            'error' => $e->getMessage()
        ], 500);
    }
});

$app->get('/maqueta/datos_sincronizacion', function (Request $request, Response $response) {
    try {
        $conexion = (ClaseConexion::singleton())->dbh;
        $query = "SELECT 
                    CASE 
                        WHEN UPPER(TRIM(e.TipoEdificio)) IN ('A', '1') THEN 'A'
                        WHEN UPPER(TRIM(e.TipoEdificio)) IN ('E', '2') THEN 'E'
                        ELSE UPPER(TRIM(e.TipoEdificio))
                    END as TipoEdificio,
                    p.IdPiso,
                    p.IdEsp,
                    p.TipoPiso,
                    p.Configuracion,
                    esp.DireccionIp 
                  FROM Piso p 
                  INNER JOIN Edificio e ON p.IdEdificio = e.IdEdificio 
                  INNER JOIN Esp32 esp ON p.IdEsp = esp.IdEsp 
                  WHERE e.Seleccionado = 1 
                  AND esp.DireccionIp IS NOT NULL 
                  AND esp.DireccionIp != ''";

        $stmt = $conexion->prepare($query);
        $stmt->execute();

        return $response->withJson($stmt->fetchAll(PDO::FETCH_ASSOC));

    } catch (Exception $e) {
        return $response->withJson(['error' => $e->getMessage()], 500);
    }
});
?>
