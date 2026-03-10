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
            $_SESSION['last_activity'] = time();

            return $response->withRedirect('/maquetafinal/inicio.html');
        } else {
            $db=null;
            $stmt=null;
            $mensaje="Credenciales de inicio denegadas";
            return $response->withRedirect('/maquetafinal/index.html?msg='.$mensaje);
        }
    }
    catch(Exception $e){
        $db=null;
        $stmt=null;
        return $response->withRedirect('/maquetafinal/index.html?msg='.$e);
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
    return $response->withJson('/maquetafinal/index.html');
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
        return $response->withJson(['status' => 'success','url'=>'/maquetafinal/editar_personal.html']);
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
            'url' => '/maquetafinal/editar_administrador.html'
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
?>