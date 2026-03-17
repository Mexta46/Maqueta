<?php
session_start();

// Verificar si el usuario está logueado
if (!isset($_SESSION['admin_id'])) {
    header("Location: index.html");
    exit();
}

// Conexión a la base de datos
$conexion = new mysqli("localhost", "root", "", "gestion_edificio");

if ($conexion->connect_error) {
    die("Error de conexión: " . $conexion->connect_error);
}

// Función para obtener horarios de un personal
function obtenerHorarios($conexion, $id_personal) {
    if (!$id_personal) return 'Sin horario';
    
    $horarios_query = $conexion->query("SELECT CONCAT(dia, ': ', TIME_FORMAT(hora_inicio, '%H:%i'), '-', TIME_FORMAT(hora_fin, '%H:%i')) as horario
                                       FROM horario 
                                       WHERE id_personal = $id_personal 
                                       ORDER BY FIELD(dia, 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo')");
    
    if ($horarios_query && $horarios_query->num_rows > 0) {
        $horarios = [];
        while ($row = $horarios_query->fetch_assoc()) {
            $horarios[] = $row['horario'];
        }
        return implode('; ', $horarios);
    }
    return 'Sin horario';
}

// Función para generar configuración inicial
function generarConfiguracionInicial($piso) {
    $numeroPiso = ($piso == 'piso1') ? '2' : '1';
    $servosIniciales = '0,0,0,0,0,0,0,0,0,0'; // Todos los servos en posición inicial
    $ledsIniciales = '000000000'; // Todos los LEDs apagados
    return $numeroPiso . '%' . $servosIniciales . '%' . $ledsIniciales;
}

// Función para actualizar configuración en la base de datos
function actualizarConfiguracion($conexion, $id_edificio, $configuracion) {
    $configuracion_escaped = $conexion->real_escape_string($configuracion);
    $sql = "UPDATE edificio SET configuracion = '$configuracion_escaped' WHERE id_edificio = $id_edificio";
    return $conexion->query($sql);
}

// Obtener edificios con sus áreas agrupadas
$edificios_con_areas = $conexion->query("SELECT e.id_edificio, e.nombre as edificio_nombre, e.piso as edificio_piso, e.imgMaqueta, e.configuracion,
                                        GROUP_CONCAT(
                                            CONCAT(
                                                a.id_area, ':', a.nombre, ':', COALESCE(p.id_personal, 0), ':', 
                                                COALESCE(CONCAT(p.nombres, ' ', p.apellidos), 'No asignado'), ':', 
                                                COALESCE(a.imagen, 'Sin imagen'), ':', 
                                                COALESCE(a.cuadrantes, 'No especificados'), ':', 
                                                COALESCE(a.NoArea, 0)
                                            ) ORDER BY a.NoArea ASC
                                            SEPARATOR '||'
                                        ) as areas_info,
                                        COUNT(a.id_area) as total_areas
                                        FROM edificio e 
                                        LEFT JOIN area a ON e.id_edificio = a.id_edificio 
                          LEFT JOIN personal p ON a.id_personal = p.id_personal
                                        GROUP BY e.id_edificio, e.nombre, e.piso, e.imgMaqueta, e.configuracion
                                        ORDER BY e.nombre, e.piso");

// Obtener lista de edificios
$edificios = $conexion->query("SELECT * FROM edificio");

// Obtener lista de personal
$personal = $conexion->query("SELECT id_personal, CONCAT(nombres, ' ', apellidos) as nombre_completo FROM personal");

// Procesar el formulario
if ($_SERVER["REQUEST_METHOD"] == "POST") {
    if (isset($_POST['accion'])) {
        switch ($_POST['accion']) {
            case 'crear':
                $nombre = $conexion->real_escape_string($_POST['nombre']);
                $id_edificio = (int)$_POST['edificio_id'];
                $id_personal = (int)$_POST['personal_id'];
                
                // Procesar la imagen
                $imagen = '';
                if (isset($_FILES['imagen']) && $_FILES['imagen']['error'] == 0) {
                    error_log("=== PROCESANDO IMAGEN ===");
                    error_log("Nombre original: " . $_FILES['imagen']['name']);
                    error_log("Tipo: " . $_FILES['imagen']['type']);
                    error_log("Tamaño: " . $_FILES['imagen']['size']);
                    error_log("Error: " . $_FILES['imagen']['error']);
                    
                    $target_dir = "uploads/areas/";
                    if (!file_exists($target_dir)) {
                        mkdir($target_dir, 0777, true);
                        error_log("Directorio creado: $target_dir");
                    }
                    
                    $file_extension = strtolower(pathinfo($_FILES["imagen"]["name"], PATHINFO_EXTENSION));
                    $new_filename = uniqid() . '.' . $file_extension;
                    $target_file = $target_dir . $new_filename;
                    
                    error_log("Archivo destino: $target_file");
                    
                    // Verificar si GD está disponible
                    if (extension_loaded('gd') && function_exists('imagecreatetruecolor')) {
                    // Verificar y redimensionar la imagen
                    list($width, $height) = getimagesize($_FILES["imagen"]["tmp_name"]);
                    $max_width = 800;
                    $max_height = 600;
                    
                    if ($width > $max_width || $height > $max_height) {
                        $ratio = min($max_width/$width, $max_height/$height);
                        $new_width = $width * $ratio;
                        $new_height = $height * $ratio;
                        
                        $new_image = imagecreatetruecolor($new_width, $new_height);
                        $source = imagecreatefromstring(file_get_contents($_FILES["imagen"]["tmp_name"]));
                        
                        imagecopyresampled($new_image, $source, 0, 0, 0, 0, $new_width, $new_height, $width, $height);
                        
                        switch($file_extension) {
                            case 'jpg':
                            case 'jpeg':
                                imagejpeg($new_image, $target_file, 90);
                                break;
                            case 'png':
                                imagepng($new_image, $target_file, 9);
                                break;
                        }
                        
                        imagedestroy($new_image);
                        imagedestroy($source);
                        error_log("Imagen redimensionada y guardada");
                    } else {
                            if (move_uploaded_file($_FILES["imagen"]["tmp_name"], $target_file)) {
                                error_log("Imagen movida exitosamente");
                            } else {
                                error_log("Error al mover imagen: " . error_get_last()['message']);
                            }
                        }
                    } else {
                        // GD no está disponible, simplemente mover la imagen
                        error_log("GD no disponible, moviendo imagen sin redimensionar");
                        if (move_uploaded_file($_FILES["imagen"]["tmp_name"], $target_file)) {
                            error_log("Imagen movida exitosamente");
                        } else {
                            error_log("Error al mover imagen: " . error_get_last()['message']);
                        }
                    }
                    
                    if (file_exists($target_file)) {
                        $imagen = $new_filename;
                        error_log("- imagen procesada: $imagen");
                    } else {
                        error_log("- ERROR: archivo no existe después del procesamiento");
                    }
                } else {
                    error_log("- sin imagen o error en upload");
                    if (isset($_FILES['imagen'])) {
                        error_log("Error de upload: " . $_FILES['imagen']['error']);
                    }
                }
                
                $sql = "INSERT INTO area (nombre, id_edificio, id_personal, imagen) 
                        VALUES ('$nombre', $id_edificio, $id_personal, '$imagen')";
                if ($conexion->query($sql)) {
                    error_log("Área creada exitosamente");
                } else {
                    error_log("Error al crear área: " . $conexion->error);
                }
                break;
                
            case 'eliminar':
                $id = (int)$_POST['id'];
                $sql = "DELETE FROM area WHERE id_area = $id";
                $conexion->query($sql);
                // Redirigir a la misma página para actualizar la tabla
                header("Location: " . $_SERVER['PHP_SELF']);
                exit();
                break;

            case 'alta_edificio':
                $nombre = $conexion->real_escape_string($_POST['nombre']);
                $piso = $conexion->real_escape_string($_POST['piso']);
                if ($nombre && ($piso == 'piso1' || $piso == 'piso2')) {
                    // Verificar si ya existe un edificio con el mismo nombre y piso
                    $existe = $conexion->query("SELECT 1 FROM edificio WHERE nombre = '$nombre' AND piso = '$piso' LIMIT 1");
                    if ($existe && $existe->num_rows > 0) {
                        http_response_code(409); // Conflicto
                        exit;
                    }
                    
                    // Generar configuración inicial
                    $configuracion_inicial = generarConfiguracionInicial($piso);
                    
                    // Insertar edificio con configuración inicial
                    $conexion->query("INSERT INTO edificio (nombre, piso, configuracion) VALUES ('$nombre', '$piso', '$configuracion_inicial')");
                    $edificio_id = $conexion->insert_id;
                    
                    // Log de la configuración creada
                    error_log("Edificio creado - ID: $edificio_id, Configuración: $configuracion_inicial");
                    
                    echo $edificio_id; // Devolver el ID del edificio creado
                    exit;
                } else {
                    http_response_code(400);
                    exit;
                }
                break;

            case 'eliminar_edificio':
                $id_edificio = (int)$_POST['id_edificio'];
                if ($id_edificio > 0) {
                    // Primero eliminar todas las áreas asociadas al edificio
                    $conexion->query("DELETE FROM area WHERE id_edificio = $id_edificio");
                    // Luego eliminar el edificio
                    $conexion->query("DELETE FROM edificio WHERE id_edificio = $id_edificio");
                    exit;
                } else {
                    http_response_code(400);
                    exit;
                }
                break;

            case 'editar_edificio':
                $id_edificio = (int)$_POST['id_edificio'];
                $nombre = $conexion->real_escape_string($_POST['nombre']);
                $piso = $conexion->real_escape_string($_POST['piso']);
                
                if ($id_edificio > 0 && $nombre && ($piso == 'piso1' || $piso == 'piso2')) {
                    // Verificar si ya existe otro edificio con el mismo nombre y piso
                    $existe = $conexion->query("SELECT 1 FROM edificio WHERE nombre = '$nombre' AND piso = '$piso' AND id_edificio != $id_edificio LIMIT 1");
                    if ($existe && $existe->num_rows > 0) {
                        http_response_code(409); // Conflicto
                        exit;
                    }
                    
                    $conexion->query("UPDATE edificio SET nombre = '$nombre', piso = '$piso' WHERE id_edificio = $id_edificio");
                    echo json_encode(['success' => true]);
                    exit;
                } else {
                    http_response_code(400);
                    exit;
                }
                break;

            case 'guardar_areas_detectadas':
                $id_edificio = (int)$_POST['id_edificio'];
                $nombres = $_POST['nombre_area'];
                $encargados = $_POST['encargado_area'];
                $cuadrantes = $_POST['cuadrantes_area'];
                $imagenes = $_FILES['imagen_area'];
                $total = count($nombres);
                $target_dir = "uploads/areas/";
                if (!file_exists($target_dir)) mkdir($target_dir, 0777, true);
                for ($i = 0; $i < $total; $i++) {
                    $nombre = $conexion->real_escape_string($nombres[$i]);
                    $id_personal = (int)$encargados[$i];
                    $cuadrantes_str = $conexion->real_escape_string($cuadrantes[$i]);
                    $imagen = '';
                    if (isset($imagenes['name'][$i]) && $imagenes['error'][$i] == 0) {
                        $file_extension = strtolower(pathinfo($imagenes['name'][$i], PATHINFO_EXTENSION));
                        $new_filename = uniqid() . '.' . $file_extension;
                        $target_file = $target_dir . $new_filename;
                        move_uploaded_file($imagenes['tmp_name'][$i], $target_file);
                        $imagen = $new_filename;
                    }
                    $sql = "INSERT INTO area (nombre, id_edificio, id_personal, imagen, cuadrantes) VALUES ('$nombre', $id_edificio, $id_personal, '$imagen', '$cuadrantes_str')";
                    $conexion->query($sql);
                }
                exit;
                break;

            case 'guardar_area_individual':
                error_log("=== INICIO guardar_area_individual ===");
                
                $id_edificio = (int)$_POST['id_edificio'];
                $nombre = $conexion->real_escape_string($_POST['nombre_area']);
                $id_personal = (int)$_POST['encargado_area'];
                $cuadrantes = $conexion->real_escape_string($_POST['cuadrantes_area']);
                $no_area = (int)$_POST['no_area'];
                $modo_edicion = isset($_POST['modo_edicion']) ? (int)$_POST['modo_edicion'] : 0;
                $borrado_realizado = isset($_SESSION['borrado_areas_edificio']) ? $_SESSION['borrado_areas_edificio'] : false;
                
                error_log("- id_edificio: $id_edificio");
                error_log("- nombre: $nombre");
                error_log("- id_personal: $id_personal");
                error_log("- cuadrantes: $cuadrantes");
                error_log("- no_area: $no_area");
                error_log("- modo_edicion: $modo_edicion");
                
                // Si estamos en modo edición, eliminar todas las áreas existentes del edificio SOLO UNA VEZ
                if ($modo_edicion && !$borrado_realizado) {
                    error_log("- Eliminando áreas existentes del edificio $id_edificio (solo una vez)");
                    // Obtener las imágenes de las áreas existentes para eliminarlas
                    $areas_existentes = $conexion->query("SELECT imagen FROM area WHERE id_edificio = $id_edificio AND imagen != ''");
                    if ($areas_existentes) {
                        while ($row = $areas_existentes->fetch_assoc()) {
                            $ruta_imagen = "uploads/areas/" . $row['imagen'];
                            if (file_exists($ruta_imagen)) {
                                unlink($ruta_imagen);
                                error_log("- Imagen eliminada: $ruta_imagen");
                            }
                        }
                    }
                    // Eliminar todas las áreas del edificio
                    $conexion->query("DELETE FROM area WHERE id_edificio = $id_edificio");
                    error_log("- Áreas existentes eliminadas");
                    $_SESSION['borrado_areas_edificio'] = true;
                }
                
                // Procesar imagen si se subió
                $imagen = '';
                if (isset($_FILES['imagen_area']) && $_FILES['imagen_area']['error'] == 0) {
                    $target_dir = "uploads/areas/";
                    if (!file_exists($target_dir)) {
                        mkdir($target_dir, 0777, true);
                    }
                    
                    $file_extension = strtolower(pathinfo($_FILES["imagen_area"]["name"], PATHINFO_EXTENSION));
                    $new_filename = uniqid() . '.' . $file_extension;
                    $target_file = $target_dir . $new_filename;
                    
                    if (move_uploaded_file($_FILES["imagen_area"]["tmp_name"], $target_file)) {
                        $imagen = $new_filename;
                        error_log("- imagen guardada: $imagen");
                    } else {
                        error_log("- error al guardar imagen");
                    }
                } else {
                    error_log("- sin imagen");
                }
                
                // Insertar área
                $sql = "INSERT INTO area (nombre, id_edificio, id_personal, imagen, cuadrantes, NoArea) 
                        VALUES ('$nombre', $id_edificio, $id_personal, '$imagen', '$cuadrantes', $no_area)";
                
                if ($conexion->query($sql)) {
                    $area_id = $conexion->insert_id;
                    error_log("- área insertada con ID: $area_id");
                    
                    $mensaje = $modo_edicion ? 'Área guardada correctamente (modo edición)' : 'Área guardada correctamente';
                    
                    echo json_encode([
                        'success' => true,
                        'message' => $mensaje,
                        'area_id' => $area_id
                    ]);
                } else {
                    error_log("- error al insertar área: " . $conexion->error);
                    echo json_encode([
                        'success' => false,
                        'message' => 'Error al guardar el área: ' . $conexion->error
                    ]);
                }
                
                error_log("=== FIN guardar_area_individual ===");
                exit;
                break;

            case 'limpiar_areas_edificio':
                $id_edificio = (int)$_POST['id_edificio'];
                
                if ($id_edificio > 0) {
                    error_log("=== INICIO limpiar_areas_edificio ===");
                    error_log("- id_edificio: $id_edificio");
                    
                    // Obtener las imágenes de las áreas existentes para eliminarlas
                    $areas_existentes = $conexion->query("SELECT imagen FROM area WHERE id_edificio = $id_edificio AND imagen != ''");
                    if ($areas_existentes) {
                        while ($row = $areas_existentes->fetch_assoc()) {
                            $ruta_imagen = "uploads/areas/" . $row['imagen'];
                            if (file_exists($ruta_imagen)) {
                                unlink($ruta_imagen);
                                error_log("- Imagen eliminada: $ruta_imagen");
                            }
                        }
                    }
                    
                    // Eliminar todas las áreas del edificio
                    $resultado = $conexion->query("DELETE FROM area WHERE id_edificio = $id_edificio");
                    
                    if ($resultado) {
                        error_log("- Áreas eliminadas correctamente");
                        echo json_encode([
                            'success' => true,
                            'message' => 'Áreas eliminadas correctamente'
                        ]);
                    } else {
                        error_log("- Error al eliminar áreas: " . $conexion->error);
                        echo json_encode([
                            'success' => false,
                            'message' => 'Error al eliminar áreas: ' . $conexion->error
                        ]);
                    }
                    
                    error_log("=== FIN limpiar_areas_edificio ===");
                } else {
                    echo json_encode([
                        'success' => false,
                        'message' => 'ID de edificio inválido'
                    ]);
                }
                exit;
                break;

            case 'guardar_imagen_maqueta':
                error_log("=== INICIO guardar_imagen_maqueta ===");
                
                $id_edificio = (int)$_POST['id_edificio'];
                $imagen_base64 = $_POST['imagen_base64'];
                
                error_log("Datos recibidos:");
                error_log("- id_edificio: $id_edificio");
                error_log("- imagen_base64: " . substr($imagen_base64, 0, 50) . "...");
                error_log("- longitud imagen_base64: " . strlen($imagen_base64));
                
                // Decodificar la imagen base64
                $imagen_data = base64_decode(preg_replace('#^data:image/\w+;base64,#i', '', $imagen_base64));
                
                error_log("- longitud imagen_data decodificada: " . strlen($imagen_data));
                
                // Generar nombre único para la imagen
                $nombre_archivo = 'maqueta_' . $id_edificio . '_' . uniqid() . '.png';
                $ruta_archivo = 'uploads/configuraciones/' . $nombre_archivo;
                
                error_log("- nombre_archivo: $nombre_archivo");
                error_log("- ruta_archivo: $ruta_archivo");
                
                // Crear directorio si no existe
                if (!file_exists('uploads/configuraciones/')) {
                    error_log("Creando directorio uploads/configuraciones/");
                    mkdir('uploads/configuraciones/', 0777, true);
                }
                
                // Verificar permisos del directorio
                error_log("- directorio existe: " . (file_exists('uploads/configuraciones/') ? 'SÍ' : 'NO'));
                error_log("- directorio escribible: " . (is_writable('uploads/configuraciones/') ? 'SÍ' : 'NO'));
                
                // Guardar la imagen
                $resultado_archivo = file_put_contents($ruta_archivo, $imagen_data);
                error_log("- resultado file_put_contents: " . ($resultado_archivo ? $resultado_archivo : 'FALLO'));
                
                if ($resultado_archivo) {
                    // Actualizar la base de datos
                    $sql = "UPDATE edificio SET imgMaqueta = '$nombre_archivo' WHERE id_edificio = $id_edificio";
                    error_log("- SQL a ejecutar: $sql");
                    
                    $resultado = $conexion->query($sql);
                    
                    if ($resultado) {
                        error_log("Imagen de maqueta guardada exitosamente: $nombre_archivo");
                        echo json_encode(['success' => true, 'archivo' => $nombre_archivo]);
                    } else {
                        error_log("Error al actualizar base de datos: " . $conexion->error);
                        echo json_encode(['success' => false, 'error' => 'Error al actualizar base de datos: ' . $conexion->error]);
                    }
                } else {
                    error_log("Error al guardar archivo de imagen");
                    error_log("- error_get_last: " . print_r(error_get_last(), true));
                    echo json_encode(['success' => false, 'error' => 'Error al guardar archivo']);
                }
                
                error_log("=== FIN guardar_imagen_maqueta ===");
                exit;
                break;

            case 'obtener_areas_edificio':
                $id_edificio = (int)$_POST['id_edificio'];
                if ($id_edificio > 0) {
                    $areas_query = $conexion->query("
                        SELECT a.id_area, a.nombre, a.cuadrantes, a.NoArea,
                               CONCAT(p.nombres, ' ', p.apellidos) as encargado
                        FROM area a 
                        LEFT JOIN personal p ON a.id_personal = p.id_personal
                        WHERE a.id_edificio = $id_edificio 
                        ORDER BY a.NoArea ASC
                    ");
                    
                    $areas = [];
                    if ($areas_query && $areas_query->num_rows > 0) {
                        while ($row = $areas_query->fetch_assoc()) {
                            $areas[] = [
                                'id_area' => $row['id_area'],
                                'nombre' => $row['nombre'],
                                'cuadrantes' => $row['cuadrantes'],
                                'no_area' => $row['NoArea'],
                                'encargado' => $row['encargado'] ?: 'No asignado'
                            ];
                        }
                    }
                    
                    echo json_encode(['success' => true, 'areas' => $areas]);
                    exit;
                } else {
                    http_response_code(400);
                    exit;
                }
                break;

            case 'actualizar_configuracion':
                $id_edificio = (int)$_POST['id_edificio'];
                $configuracion = $conexion->real_escape_string($_POST['configuracion']);
                
                if ($id_edificio > 0 && $configuracion) {
                    if (actualizarConfiguracion($conexion, $id_edificio, $configuracion)) {
                        echo json_encode([
                            'success' => true,
                            'message' => 'Configuración actualizada correctamente'
                        ]);
                    } else {
                        echo json_encode([
                            'success' => false,
                            'message' => 'Error al actualizar la configuración: ' . $conexion->error
                        ]);
                    }
                } else {
                    echo json_encode([
                        'success' => false,
                        'message' => 'Datos inválidos para actualizar configuración'
                    ]);
                }
                exit;
                break;

            case 'obtener_configuracion':
                $id_edificio = (int)$_POST['id_edificio'];
                
                if ($id_edificio > 0) {
                    $sql = "SELECT configuracion FROM edificio WHERE id_edificio = $id_edificio";
                    $resultado = $conexion->query($sql);
                    
                    if ($resultado && $resultado->num_rows > 0) {
                        $row = $resultado->fetch_assoc();
                        $configuracion = $row['configuracion'];
                        
                        if ($configuracion) {
                            echo json_encode([
                                'success' => true,
                                'configuracion' => $configuracion
                            ]);
                        } else {
                            echo json_encode([
                                'success' => false,
                                'message' => 'El edificio no tiene configuración guardada'
                            ]);
                        }
                    } else {
                        echo json_encode([
                            'success' => false,
                            'message' => 'Edificio no encontrado'
                        ]);
                    }
                } else {
                    echo json_encode([
                        'success' => false,
                        'message' => 'ID de edificio inválido'
                    ]);
                }
                exit;
                break;
        }
    }
}
?>

<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Gestión de Áreas</title>
    <script src="https://html2canvas.hertzen.com/dist/html2canvas.min.js"></script>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
        }

        body {
            background: #f5f5f5;
            padding: 20px;
        }

        .container {
            max-width: 1200px;
            margin: 0 auto;
            background: white;
            padding: 20px;
            border-radius: 10px;
            box-shadow: 0 0 10px rgba(0,0,0,0.1);
        }

        h1 {
            color: #1a472a;
            margin-bottom: 20px;
        }

        .maqueta-container {
            width: 100%;
            height: 400px;
            background: #f8f9fa;
            border: 2px dashed #dee2e6;
            margin-bottom: 30px;
            display: flex;
            align-items: center;
            justify-content: center;
            color: #6c757d;
        }

        .form-section {
            margin-bottom: 30px;
        }

        .form-group {
            margin-bottom: 15px;
        }

        label {
            display: block;
            margin-bottom: 5px;
            color: #495057;
        }

        input, select {
            width: 100%;
            padding: 8px;
            border: 1px solid #ced4da;
            border-radius: 4px;
            margin-bottom: 10px;
        }

        button {
            background: #1a472a;
            color: white;
            border: none;
            padding: 10px 20px;
            border-radius: 4px;
            cursor: pointer;
        }

        button:hover {
            background: #2d5a27;
        }

        .areas-list {
            margin-top: 30px;
        }

        table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 20px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
            border-radius: 8px;
            overflow: hidden;
        }

        th, td {
            padding: 12px;
            text-align: left;
            border-bottom: 1px solid #dee2e6;
        }

        th {
            background: #1a472a;
            color: white;
            font-weight: bold;
            text-transform: uppercase;
            font-size: 0.9em;
            letter-spacing: 0.5px;
        }

        tr:hover {
            background-color: #f8f9fa;
        }

        .area-image {
            max-width: 80px;
            max-height: 80px;
            object-fit: cover;
            border-radius: 4px;
            border: 2px solid #dee2e6;
            transition: transform 0.2s ease;
        }

        .area-image:hover {
            transform: scale(1.1);
            border-color: #1a472a;
        }

        .horario-info {
            font-size: 0.85em;
            color: #495057;
            line-height: 1.4;
        }

        .cuadrantes-badge {
            background: #1a472a;
            color: white;
            padding: 4px 8px;
            border-radius: 12px;
            font-weight: bold;
            font-size: 0.85em;
            display: inline-block;
        }

        .area-activa {
            background: #00ff00 !important;
            box-shadow: 0 0 16px #00ff00, 0 0 32px #00ff00;
            border: 2px solid #00cc00 !important;
        }

        .modal-edificio {
            display: none;
            position: fixed;
            z-index: 1000;
            left: 0;
            top: 0;
            width: 100%;
            height: 100%;
            overflow: auto;
            background-color: rgba(0,0,0,0.4);
        }
        .modal-content-edificio {
            background-color: #fff;
            margin: 8% auto;
            padding: 30px 20px 20px 20px;
            border: 1px solid #888;
            width: 100%;
            max-width: 400px;
            border-radius: 10px;
            position: relative;
            box-shadow: 0 0 20px rgba(0,0,0,0.2);
        }
        .close-modal-edificio {
            color: #aaa;
            position: absolute;
            right: 20px;
            top: 10px;
            font-size: 28px;
            font-weight: bold;
            cursor: pointer;
        }
        .close-modal-edificio:hover {
            color: #333;
        }
        .area-form-block {
            border:1px solid #e0e0e0;
            border-radius:8px;
            padding:15px 10px 10px 10px;
            margin-bottom:18px;
            background:#f8f9fa;
        }
        .area-form-block label { font-weight:bold; }
        .area-form-block input[type="text"],
        .area-form-block select {
            width:100%;
            margin-bottom:10px;
            padding:6px;
            border-radius:4px;
            border:1px solid #ccc;
        }
        .area-form-block input[type="file"] {
            margin-bottom:10px;
        }
        .cuadrantes-readonly {
            background:#e9ecef;
            border-radius:4px;
            padding:4px 8px;
            font-size:0.95em;
            margin-bottom:10px;
            display:inline-block;
        }

        .areas-info {
            font-family: 'Courier New', monospace;
            font-size: 0.85em;
        }

        .areas-info div {
            border-left: 3px solid #1a472a;
            padding-left: 8px;
        }

        .areas-info div:first-child {
            font-weight: bold;
            color: #1a472a;
        }
    </style>
</head>
<body>
    <div class="container">
        <a href="inicio.html" style="display:inline-block; margin-bottom:20px; background:#1a472a; color:white; border:none; padding:10px 20px; border-radius:4px; text-decoration:none; font-size:1rem;">&larr; Volver al Inicio</a>
        <h1>Gestión de Áreas</h1>
        
        <!-- Gestión de edificios -->
        <div class="form-section">
            <h2 style="color: #1a472a; margin-bottom: 20px;">Crear Nuevo Edificio</h2>
            
            <!-- Formulario para dar de alta un nuevo edificio -->
            <div class="form-group" style="margin-bottom:30px; padding:20px; background:#f8f9fa; border-radius:8px; border:1px solid #dee2e6;">
                <div style="display:flex; gap:15px; align-items:end;">
                    <div style="flex:1;">
                    <label for="nuevo-edificio-nombre"><strong>Nombre del edificio</strong></label>
                        <input type="text" id="nuevo-edificio-nombre" placeholder="Ej: Edificio A, Almacen, etc.">
                </div>
                    <div style="flex:1;">
                    <label for="nuevo-edificio-piso"><strong>Piso</strong></label>
                    <select id="nuevo-edificio-piso">
                        <option value="">Seleccione el piso</option>
                        <option value="piso1">Piso 1</option>
                        <option value="piso2">Piso 2</option>
                    </select>
                </div>
                    <div>
                        <button type="button" id="guardar-nuevo-edificio" style="background:#28a745; color:white; border:none; padding:10px 20px; border-radius:4px; cursor:pointer;">Crear Edificio</button>
                    </div>
                </div>
            </div>
        </div>

        <!-- Espacio para la maqueta virtual -->
        <div class="maqueta-container" id="maqueta-container" style="display:none;">
            <?php include 'maqueta_interface.php'; ?>
        </div>
        <!-- Botón para identificar áreas debajo de la maqueta -->
        <div style="text-align:center; margin-top:30px; display:none;" id="identificar-areas-container">
            <button id="identificar-areas-btn" style="background:#1a472a; color:white; border:none; padding:10px 20px; border-radius:4px; font-size:1rem; cursor:pointer;">Identificar Áreas</button>
            <span id="num-areas" style="margin-left:20px; font-weight:bold; color:#1a472a; font-size:1.2rem;"></span>
            <button id="cancelar-identificacion-btn" style="background:#dc3545; color:white; border:none; padding:10px 20px; border-radius:4px; font-size:1rem; cursor:pointer; margin-left:20px; display:none;">Cancelar</button>
            <button id="abrir-modal-areas-btn" style="background:#007bff; color:white; border:none; padding:10px 20px; border-radius:4px; font-size:1rem; cursor:pointer; margin-left:20px; display:none;">Registrar áreas detectadas</button>
        </div>

        <!-- Modal para registrar áreas detectadas -->
        <div id="modal-areas" class="modal-edificio" style="display:none;">
            <div class="modal-content-edificio" style="max-width:600px;">
                <span class="close-modal-edificio" id="cerrar-modal-areas">&times;</span>
                <h2>Registrar Áreas Detectadas</h2>
                
                <!-- Selector de área -->
                <div class="form-group" style="margin-bottom:20px;">
                    <label for="selector-area"><strong>Seleccione el área a registrar:</strong></label>
                    <select id="selector-area" style="width:100%; padding:8px; border:1px solid #ced4da; border-radius:4px;">
                        <option value="">Seleccione un área...</option>
                    </select>
                    <div id="areas-restantes" style="margin-top:10px; font-size:0.9em; color:#6c757d; display:none;">
                        <strong>Áreas restantes por registrar: <span id="contador-areas">0</span></strong>
                    </div>
                </div>

                <!-- Formulario para el área seleccionada -->
                <form id="form-area-individual" enctype="multipart/form-data" style="display:none;">
                    <div class="area-form-block">
                        <label>Nombre del área:</label>
                        <input type="text" id="nombre-area" name="nombre_area" required placeholder="Ej: Oficina, Laboratorio, etc.">
                        
                        <label>Encargado del área:</label>
                        <select id="encargado-area" name="encargado_area" required>
                            <option value="">Seleccione encargado</option>
                            <?php if ($personal && $personal->num_rows > 0): ?>
                                <?php while($p = $personal->fetch_assoc()): ?>
                                    <option value="<?php echo $p['id_personal']; ?>"><?php echo htmlspecialchars($p['nombre_completo']); ?></option>
                                <?php endwhile; ?>
                            <?php endif; ?>
                        </select>
                        
                        <label>Imagen del área:</label>
                        <input type="file" id="imagen-area" name="imagen_area" accept="image/*">
                        
                        <label>Secciones:</label>
                        <input type="text" id="cuadrantes-area" name="cuadrantes_area" class="cuadrantes-readonly" readonly>
                        
                        <input type="hidden" id="id-edificio-area" name="id_edificio">
                        <input type="hidden" id="no-area" name="no_area">
                        
                        <div style="text-align:right; margin-top:15px;">
                            <button type="button" id="guardar-area-individual" style="background:#28a745; color:white; border:none; padding:8px 16px; border-radius:4px; cursor:pointer; margin-right:10px;">Guardar Área</button>
                            <button type="button" id="limpiar-formulario" style="background:#6c757d; color:white; border:none; padding:8px 16px; border-radius:4px; cursor:pointer;">Limpiar</button>
                        </div>
                    </div>
                </form>

                <!-- Lista de áreas guardadas -->
                <div id="areas-guardadas" style="margin-top:20px; display:none;">
                    <h3 style="color:#1a472a; margin-bottom:15px;">Áreas Registradas:</h3>
                    <div id="lista-areas-guardadas"></div>
                </div>

                    <div style="text-align:right; margin-top:20px;">
                    <button type="button" id="finalizar-registro" style="background:#1a472a; color:white; border:none; padding:10px 20px; border-radius:4px; cursor:pointer; display:none;">Finalizar Registro</button>
                        <button type="button" id="cancelar-areas">Cancelar</button>
                    </div>
            </div>
        </div>

        <!-- Tabla de edificios registrados -->
        <div class="areas-list">
            <h2 style="color: #1a472a; margin-bottom: 20px;">Edificios Registrados</h2>
            <?php if ($edificios_con_areas && $edificios_con_areas->num_rows > 0): ?>
                <table>
                    <thead>
                        <tr>
                            <th style="width: 150px;">Nombre del Edificio</th>
                            <th style="width: 80px;">Piso</th>
                            <th style="width: 120px;">Imagen de Maqueta</th>
                            <th style="width: 200px;">Imágenes</th>
                            <th>Áreas</th>
                            <th style="width: 120px;">Acciones</th>
                        </tr>
                    </thead>
                    <tbody>
                        <?php while($edificio = $edificios_con_areas->fetch_assoc()): ?>
                            <tr>
                                <td><strong><?php echo htmlspecialchars($edificio['edificio_nombre']); ?></strong></td>
                                <td><?php echo htmlspecialchars($edificio['edificio_piso']); ?></td>
                                <td>
                                    <?php if ($edificio['imgMaqueta']): ?>
                                        <img src="uploads/configuraciones/<?php echo htmlspecialchars($edificio['imgMaqueta']); ?>" 
                                             alt="Imagen de maqueta" 
                                             style="width: 100px; height: 100px; object-fit: cover; border-radius: 6px; border: 2px solid #dee2e6; cursor: pointer; box-shadow: 0 2px 4px rgba(0,0,0,0.1);" 
                                             onclick="window.open('uploads/configuraciones/<?php echo htmlspecialchars($edificio['imgMaqueta']); ?>', '_blank')"
                                             title="Hacer clic para ver imagen completa">
                                    <?php else: ?>
                                        <div style="width: 100px; height: 100px; background: #e9ecef; border: 2px solid #dee2e6; border-radius: 6px; display: flex; align-items: center; justify-content: center; color: #6c757d; font-size: 0.8em; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                                            Sin imagen
                                        </div>
                                    <?php endif; ?>
                                </td>
                                <td>
                                    <?php if ($edificio['areas_info']): ?>
                                        <div style="display: flex; flex-direction: column; gap: 10px;">
                                            <?php 
                                            $areas_array = explode('||', $edificio['areas_info']);
                                            foreach($areas_array as $index => $area) {
                                                $area_parts = explode(':', $area);
                                                if (count($area_parts) >= 7) {
                                                    $imagen = $area_parts[4];
                                                    $nombre_area = $area_parts[1];
                                                    
                                                    if ($imagen && $imagen !== 'Sin imagen') {
                                                        echo '<div style="text-align: center;">';
                                                        echo '<img src="uploads/areas/' . htmlspecialchars($imagen) . '" alt="Imagen del área ' . htmlspecialchars($nombre_area) . '" style="width: 100px; height: 100px; object-fit: cover; border-radius: 6px; border: 2px solid #dee2e6; cursor: pointer; box-shadow: 0 2px 4px rgba(0,0,0,0.1);" onclick="window.open(\'uploads/areas/' . htmlspecialchars($imagen) . '\', \'_blank\')">';
                                                        echo '<div style="font-size: 0.8em; color: #6c757d; margin-top: 4px;">' . htmlspecialchars($nombre_area) . '</div>';
                                                        echo '</div>';
                                                    } else {
                                                        echo '<div style="text-align: center;">';
                                                        echo '<div style="width: 100px; height: 100px; background: #e9ecef; border: 2px solid #dee2e6; border-radius: 6px; display: flex; align-items: center; justify-content: center; color: #6c757d; font-size: 0.8em; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">Sin imagen</div>';
                                                        echo '<div style="font-size: 0.8em; color: #6c757d; margin-top: 4px;">' . htmlspecialchars($nombre_area) . '</div>';
                                                        echo '</div>';
                                                    }
                                                }
                                            }
                                            ?>
                                        </div>
                                    <?php else: ?>
                                        <span style="color: #6c757d;">Sin áreas</span>
                                    <?php endif; ?>
                                </td>
                                <td>
                                    <?php if ($edificio['areas_info']): ?>
                                        <div class="areas-info" style="max-height: 300px; overflow-y: auto;">
                                            <?php 
                                            $areas_array = explode('||', $edificio['areas_info']);
                                            foreach($areas_array as $index => $area) {
                                                $area_parts = explode(':', $area);
                                                if (count($area_parts) >= 7) {
                                                    $id_area = $area_parts[0];
                                                    $nombre_area = $area_parts[1];
                                                    $id_personal = $area_parts[2];
                                                    $nombre_personal = $area_parts[3];
                                                    $cuadrantes = $area_parts[5];
                                                    $no_area = $area_parts[6];
                                                    
                                                    // Obtener horarios
                                                    $horarios = obtenerHorarios($conexion, $id_personal);
                                                    
                                                    echo '<div style="background: #f8f9fa; border: 1px solid #dee2e6; border-radius: 4px; padding: 10px; margin-bottom: 8px;">';
                                                    echo '<div style="margin-bottom: 4px; font-size: 0.9em;"><strong>' . htmlspecialchars($nombre_area) . '</strong></div>';
                                                    echo '<div style="margin-bottom: 4px; font-size: 0.9em;"><strong>Encargado:</strong> ' . htmlspecialchars($nombre_personal) . '</div>';
                                                    echo '<div style="margin-bottom: 4px; font-size: 0.9em;"><strong>Horario:</strong></div>';
                                                    if ($horarios && $horarios !== 'Sin horario') {
                                                        echo '<div style="margin-left: 15px; margin-bottom: 4px; font-size: 0.85em;">';
                                                        $horarios_array = explode('; ', $horarios);
                                                        echo '<ul style="margin: 0; padding-left: 15px;">';
                                                        foreach($horarios_array as $horario) {
                                                            echo '<li>' . htmlspecialchars($horario) . '</li>';
                                                        }
                                                        echo '</ul>';
                                                        echo '</div>';
                                                    } else {
                                                        echo '<div style="margin-left: 15px; margin-bottom: 4px; font-size: 0.85em; color: #6c757d;">Sin horario</div>';
                                                    }
                                                    echo '<div style="margin-bottom: 4px; font-size: 0.9em;"><strong>Secciones:</strong> ' . htmlspecialchars($cuadrantes) . '</div>';
                                                    echo '<div style="margin-bottom: 4px; font-size: 0.9em;"><strong>Número de Área:</strong> ' . htmlspecialchars($no_area) . '</div>';
                                                    echo '</div>';
                                                }
                                            }
                                            ?>
                                        </div>
                                    <?php else: ?>
                                        <span style="color: #6c757d;">Sin áreas registradas</span>
                                    <?php endif; ?>
                                </td>
                                <td>
                                    <div style="display: flex; gap: 8px; flex-direction: column;">
                                        <button type="button" 
                                                onclick="editarEdificio(<?php echo $edificio['id_edificio']; ?>, '<?php echo htmlspecialchars($edificio['edificio_nombre']); ?>', '<?php echo htmlspecialchars($edificio['edificio_piso']); ?>')"
                                                style="background: #007bff; color: white; border: none; padding: 6px 12px; border-radius: 4px; cursor: pointer; font-size: 0.85em;">
                                            Editar
                                        </button>
                                        <button type="button" 
                                                onclick="cargarConfiguracionAlESP32(<?php echo $edificio['id_edificio']; ?>)"
                                                style="background: #28a745; color: white; border: none; padding: 6px 12px; border-radius: 4px; cursor: pointer; font-size: 0.85em;"
                                                <?php echo empty($edificio['configuracion']) ? 'disabled' : ''; ?>
                                                title="<?php echo empty($edificio['configuracion']) ? 'No hay configuración para cargar' : 'Enviar configuración al ESP32'; ?>">
                                            Cargar
                                        </button>
                                        <button type="button" 
                                                onclick="borrarEdificio(<?php echo $edificio['id_edificio']; ?>, '<?php echo htmlspecialchars($edificio['edificio_nombre']); ?>')"
                                                style="background: #dc3545; color: white; border: none; padding: 6px 12px; border-radius: 4px; cursor: pointer; font-size: 0.85em;">
                                            Borrar
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        <?php endwhile; ?>
                    </tbody>
                </table>
            <?php else: ?>
                <div style="text-align: center; padding: 40px; color: #6c757d; background: #f8f9fa; border-radius: 8px;">
                    <h3>No hay edificios registrados</h3>
                    <p>Crea un nuevo edificio en la parte de arriba</p>
                </div>
            <?php endif; ?>
        </div>

        <!-- Modal para editar edificio -->
        <div id="modal-editar-edificio" class="modal-edificio" style="display:none;">
            <div class="modal-content-edificio" style="max-width:500px;">
                <span class="close-modal-edificio" id="cerrar-modal-editar">&times;</span>
                <h2>Editar Edificio</h2>
                
                <form id="form-editar-edificio">
                    <div class="form-group" style="margin-bottom:20px;">
                        <label for="editar-nombre"><strong>Nombre del edificio:</strong></label>
                        <input type="text" id="editar-nombre" name="editar_nombre" required>
                    </div>
                    
                    <div class="form-group" style="margin-bottom:20px;">
                        <label for="editar-piso"><strong>Piso:</strong></label>
                        <select id="editar-piso" name="editar_piso" required>
                            <option value="piso1">Piso 1</option>
                            <option value="piso2">Piso 2</option>
                        </select>
                    </div>
                    
                    <input type="hidden" id="editar-id-edificio" name="editar_id_edificio">
                    
                    <div style="text-align:right; margin-top:20px;">
                        <button type="button" id="guardar-edicion" style="background:#28a745; color:white; border:none; padding:10px 20px; border-radius:4px; cursor:pointer; margin-right:10px;">Guardar Cambios</button>
                        <button type="button" id="cancelar-edicion">Cancelar</button>
                    </div>
                </form>
            </div>
        </div>
    </div>
    <script>
        // Gestión de edificios
        document.addEventListener('DOMContentLoaded', function() {
            const nuevoEdificioNombre = document.getElementById('nuevo-edificio-nombre');
            const nuevoEdificioPiso = document.getElementById('nuevo-edificio-piso');
            const guardarNuevoEdificio = document.getElementById('guardar-nuevo-edificio');
            const maquetaContainer = document.getElementById('maqueta-container');
            const identificarAreasContainer = document.getElementById('identificar-areas-container');

            // Evento para crear nuevo edificio
            guardarNuevoEdificio.addEventListener('click', function() {
                const nombre = nuevoEdificioNombre.value.trim();
                const piso = nuevoEdificioPiso.value;
                
                if (!nombre || !piso) {
                    alert('Por favor, ingrese el nombre y seleccione el piso.');
                    return;
                }
                
                // Enviar alta de edificio por AJAX
                const xhr = new XMLHttpRequest();
                xhr.open('POST', '', true);
                xhr.setRequestHeader('Content-Type', 'application/x-www-form-urlencoded');
                xhr.onload = function() {
                    if (xhr.status === 200) {
                        // Capturar el ID del edificio creado
                        const edificioId = xhr.responseText;
                        window.edificioActualId = parseInt(edificioId);
                        window.edificioActualNombre = nombre;
                        window.edificioActualPiso = piso;
                        
                        // Limpiar formulario
                        nuevoEdificioNombre.value = '';
                        nuevoEdificioPiso.value = '';
                        
                        // Ocultar el formulario de creación de edificio
                        document.querySelector('.form-section').style.display = 'none';
                        
                        // Mostrar maqueta
                        maquetaContainer.style.display = 'block';
                        identificarAreasContainer.style.display = 'block';
                        
                    } else if (xhr.status === 409) {
                        alert('Ya existe un edificio con ese nombre y piso.');
                    } else {
                        alert('Error al crear el edificio.');
                    }
                };
                xhr.send('accion=alta_edificio&nombre=' + encodeURIComponent(nombre) + '&piso=' + encodeURIComponent(piso));
            });

            // Event listener para el botón de identificar áreas
            document.getElementById('identificar-areas-btn').addEventListener('click', identificarAreas);

            // Event listener para el botón de cancelar identificación
            document.getElementById('cancelar-identificacion-btn').addEventListener('click', cancelarIdentificacion);

            // Botón para abrir el modal de registro de áreas detectadas
            const abrirModalBtn = document.getElementById('abrir-modal-areas-btn');
            abrirModalBtn.addEventListener('click', function() {
                if (abrirModalBtn.areasDetectadas && abrirModalBtn.areasDetectadas.length > 0) {
                    mostrarModalAreas(abrirModalBtn.areasDetectadas);
                }
            });
        });
        // Lógica para identificar áreas
        function identificarAreas() {
            // Obtener el estado real de las puertas desde la maqueta
            const puertas = window.puertas || {
                puerta1: 0, puerta2: 0, puerta3: 0, puerta4: 0, puerta5: 0,
                puerta6: 0, puerta7: 0, puerta8: 0, puerta9: 0, puerta10: 0
            };
            
            console.log('Estado actual de las puertas:', puertas);
            console.log('Detalle de puertas:');
            console.log('  Puerta 1 (horizontal superior):', puertas.puerta1);
            console.log('  Puerta 2 (horizontal superior):', puertas.puerta2);
            console.log('  Puerta 3 (vertical izquierda):', puertas.puerta3);
            console.log('  Puerta 4 (L-shaped):', puertas.puerta4);
            console.log('  Puerta 5 (vertical derecha):', puertas.puerta5);
            console.log('  Puerta 6 (vertical izquierda):', puertas.puerta6);
            console.log('  Puerta 7 (L-shaped):', puertas.puerta7);
            console.log('  Puerta 8 (vertical derecha):', puertas.puerta8);
            console.log('  Puerta 9 (horizontal inferior):', puertas.puerta9);
            console.log('  Puerta 10 (horizontal inferior):', puertas.puerta10);
            
            let areas = [];

            // ÁREA 1 (Cuadrante superior izquierdo)
            if ((puertas.puerta3 === -90 && puertas.puerta1 === 90) ||
                (puertas.puerta3 === -90 && puertas.puerta4 === -90) ||
                (puertas.puerta4 === -180)) {
                console.log('Área 1 detectada');
                areas.push([1]);
            }

            // ÁREA 2 (Cuadrante superior central)
            if ((puertas.puerta1 === 90 && puertas.puerta2 === 90) ||
                (puertas.puerta4 === 90 && puertas.puerta2 === 90)) {
                console.log('Área 2 detectada');
                areas.push([2]);
            }

            // ÁREA 3 (Cuadrante superior derecho)
            if ((puertas.puerta2 === 90 && puertas.puerta5 === 90)) {
                console.log('Área 3 detectada');
                areas.push([3]);
            }

            // ÁREA 4 (Cuadrante central izquierdo)
            if ((puertas.puerta3 === -90 && puertas.puerta4 === 0 && puertas.puerta6 === -90)) {
                console.log('Área 4 detectada');
                areas.push([4]);
            }

            // ÁREA 5 Y 8 COMBINADAS (área única que abarca ambos cuadrantes)
            // Regla: puerta 4 en posición inicial (0), puerta 7 en 90, puertas 9 y 10 activadas (-90)
            if (puertas.puerta4 === 0 && puertas.puerta7 === 90 && puertas.puerta9 === -90 && puertas.puerta10 === -90) {
                console.log('Área 5,8 detectada');
                areas.push([5,8]);
            }

            // ÁREA 5 (Cuadrante central) - solo cuando puerta4 y puerta7 están en posición inicial (0)
            if (puertas.puerta4 === 0 && puertas.puerta7 === 0) {
                console.log('Área 5 detectada');
                areas.push([5]);
            }

            // ÁREA 8 (Cuadrante inferior central)
            if (puertas.puerta9 === -90 && puertas.puerta7 === 0 && puertas.puerta10 === -90) {
                console.log('Área 8 detectada');
                areas.push([8]);
            }

            // ÁREA 6 (Cuadrante central derecho)
            if ((puertas.puerta5 === 90 && puertas.puerta7 === 0 && puertas.puerta8 === 90) ||
                (puertas.puerta5 === 90 && puertas.puerta7 === 90)) {
                console.log('Área 6 detectada');
                areas.push([6]);
            }

            // ÁREA 7 (Cuadrante inferior izquierdo)
            // Ahora: solo es área si puerta6 y puerta9 están activadas
            // Considero "activadas" como -90 o 90 (ajusta si tu estándar es otro)
            if ((puertas.puerta6 === -90 || puertas.puerta6 === 90) && (puertas.puerta9 === -90 || puertas.puerta9 === 90)) {
                console.log('Área 7 detectada');
                areas.push([7]);
            }

            // ÁREA 9 (Cuadrante inferior derecho)
            if ((puertas.puerta8 === 90 && puertas.puerta10 === -90) ||
                (puertas.puerta7 === 90 && puertas.puerta10 === -90) ||
                (puertas.puerta7 === 180)) {
                console.log('Área 9 detectada');
                areas.push([9]);
            }

            // ÁREAS DE MÚLTIPLES CUADRANTES

            // Área que abarca cuadrantes 1, 2, 3 (fila superior completa)
            if ((puertas.puerta1 === 0 && puertas.puerta2 === 0 && puertas.puerta3 === -90 && puertas.puerta4 === 0 && puertas.puerta5 === 90)) {
                console.log('Área 1,2,3 detectada');
                areas.push([1,2,3]);
            }

            // Área que abarca cuadrantes 1, 2
            if ((puertas.puerta1 === 0 && puertas.puerta2 === 90 && puertas.puerta3 === -90 && puertas.puerta4 === 0)) {
                console.log('Área 1,2 detectada');
                areas.push([1,2]);
            }

            // Área que abarca cuadrantes 2, 3
            if ((puertas.puerta1 === 90 && puertas.puerta2 === 0 && puertas.puerta4 === 0 && puertas.puerta5 === 90) ||
                (puertas.puerta1 === 0 && puertas.puerta2 === 0 && puertas.puerta4 === 90 && puertas.puerta5 === 90) ||
                (puertas.puerta1 === 0 && puertas.puerta2 === 0 && puertas.puerta4 === -90 && puertas.puerta5 === 90)) {
                console.log('Área 2,3 detectada');
                areas.push([2,3]);
            }

            // Área que abarca cuadrantes 4, 5
            if ((puertas.puerta3 === -90 && puertas.puerta4 === 90 && puertas.puerta6 === -90 && puertas.puerta7 === 0)) {
                console.log('Área 4,5 detectada');
                areas.push([4,5]);
            }

            // Área que abarca cuadrantes 7, 8, 9 (fila inferior completa)
            if ((puertas.puerta6 === -90 && puertas.puerta7 === 0 && puertas.puerta8 === 90 && puertas.puerta9 === 0 && puertas.puerta10 === 0)) {
                console.log('Área 7,8,9 detectada');
                areas.push([7,8,9]);
            }

            // Área que abarca cuadrantes 7, 8
            if ((puertas.puerta6 === -90 && puertas.puerta7 === 0 && puertas.puerta9 === 0 && puertas.puerta10 === -90)) {
                console.log('Área 7,8 detectada');
                areas.push([7,8]);
            }

            // Área que abarca cuadrantes 8, 9
            if ((puertas.puerta7 === 0 && puertas.puerta8 === 90 && puertas.puerta9 === -90 && puertas.puerta10 === 0)) {
                console.log('Área 8,9 detectada');
                areas.push([8,9]);
            }

            // Área que abarca cuadrantes 1, 4, 7 (columna izquierda completa)
            if ((puertas.puerta1 === 90 && puertas.puerta3 === 0 && puertas.puerta4 === 0 && puertas.puerta6 === 0 && puertas.puerta9 === -90)) {
                console.log('Área 1,4,7 detectada');
                areas.push([1,4,7]);
            }

            // Área que abarca cuadrantes 1, 4
            if ((puertas.puerta1 === 90 && puertas.puerta3 === 0 && puertas.puerta4 === 0 && puertas.puerta9 === -90)) {
                console.log('Área 1,4 detectada');
                areas.push([1,4]);
            }

            // Área que abarca cuadrantes 4, 7
            if ((puertas.puerta3 === -90 && puertas.puerta4 === 0 && puertas.puerta6 === 0 && puertas.puerta9 === -90)) {
                console.log('Área 4,7 detectada');
                areas.push([4,7]);
            }

            // Área que abarca cuadrantes 3, 6, 9 (columna derecha completa)
            if ((puertas.puerta2 === 90 && puertas.puerta5 === 0 && puertas.puerta7 === 0 && puertas.puerta8 === 0 && puertas.puerta10 === -90)) {
                console.log('Área 3,6,9 detectada');
                areas.push([3,6,9]);
            }

            // Área que abarca cuadrantes 3, 6
            if ((puertas.puerta2 === 90 && puertas.puerta5 === 0 && puertas.puerta7 === 0 && puertas.puerta8 === 90) ||
                (puertas.puerta2 === 90 && puertas.puerta5 === 0 && puertas.puerta7 === 90)) {
                console.log('Área 3,6 detectada');
                areas.push([3,6]);
            }

            // Área que abarca cuadrantes 6, 9
            if ((puertas.puerta5 === 90 && puertas.puerta7 === 0 && puertas.puerta8 === 0 && puertas.puerta10 === -90)) {
                console.log('Área 6,9 detectada');
                areas.push([6,9]);
            }

            // Priorizar áreas más grandes sobre áreas más pequeñas
            console.log('=== PRIORIZACIÓN DE ÁREAS ===');
            console.log('Áreas antes de priorización:', areas);
            
            // Crear un mapa de cuadrantes para verificar superposiciones
            let cuadrantesOcupados = new Set();
            let areasPriorizadas = [];
            
            // Ordenar áreas por tamaño (más grandes primero)
            areas.sort((a, b) => b.length - a.length);
            
            for (let area of areas) {
                let cuadrantesArea = new Set(area);
                let haySuperposicion = false;
                
                // Verificar si hay superposición con áreas ya procesadas
                for (let cuadrante of cuadrantesArea) {
                    if (cuadrantesOcupados.has(cuadrante)) {
                        haySuperposicion = true;
                        break;
                    }
                }
                
                // Si no hay superposición, agregar el área
                if (!haySuperposicion) {
                    areasPriorizadas.push(area);
                    // Marcar cuadrantes como ocupados
                    for (let cuadrante of cuadrantesArea) {
                        cuadrantesOcupados.add(cuadrante);
                    }
                } else {
                    console.log(`Área [${area.join(', ')}] descartada por superposición`);
                }
            }
            
            areas = areasPriorizadas;
            console.log('Áreas después de priorización:', areas);

            // Eliminar áreas duplicadas y ordenar
            areas = areas.filter((area, index, self) => 
                index === self.findIndex(a => JSON.stringify(a) === JSON.stringify(area))
            );

            console.log('Áreas detectadas:', areas);
            document.getElementById('num-areas').textContent = 'Áreas detectadas: ' + areas.length;

            // Debug: Mostrar detalle de cada área detectada
            areas.forEach((areaCuadrantes, index) => {
                console.log(`Área ${index + 1}: Cuadrantes [${areaCuadrantes.join(', ')}]`);
            });

            // Resaltar cuadrantes detectados con números de área y colores diferentes
            const coloresAreas = [
                '#28a745', // Verde
                '#007bff', // Azul
                '#ffc107', // Amarillo
                '#dc3545', // Rojo
                '#17a2b8', // Turquesa
                '#6f42c1', // Morado
                '#fd7e14', // Naranja
                '#20c997', // Verde claro
                '#e83e8c'  // Rosa
            ];
            const maqueta = document.getElementById('maqueta-container').querySelector('.grid-container');
            if (maqueta) {
                // Limpiar resaltado previo
                maqueta.querySelectorAll('.green-button').forEach(btn => {
                    btn.classList.remove('area-activa');
                    btn.textContent = '';
                    btn.style.removeProperty('background-color');
                    btn.style.removeProperty('border-color');
                });
                // Crear un mapa de cuadrantes a número de área y color
                let cuadranteToArea = {};
                let cuadranteToColor = {};
                areas.forEach((areaCuadrantes, areaIndex) => {
                    const numeroArea = areaIndex + 1;
                    const color = coloresAreas[areaIndex % coloresAreas.length];
                    areaCuadrantes.forEach(cuadrante => {
                        cuadranteToArea[cuadrante] = numeroArea;
                        cuadranteToColor[cuadrante] = color;
                    });
                });
                // Resaltar los cuadrantes detectados con su número de área y color
                maqueta.querySelectorAll('.green-button').forEach((btn, idx) => {
                    const cuadrante = idx + 1;
                    if (cuadranteToArea[cuadrante]) {
                        btn.classList.add('area-activa');
                        btn.textContent = cuadranteToArea[cuadrante];
                        btn.style.fontSize = '16px';
                        btn.style.fontWeight = 'bold';
                        btn.style.color = 'white';
                        btn.style.setProperty('background-color', cuadranteToColor[cuadrante], 'important');
                        btn.style.setProperty('border-color', cuadranteToColor[cuadrante], 'important');
                    }
                });
            }

            // Bloquear la maqueta: deshabilitar todos los botones y quitar listeners
            if (maqueta) {
                maqueta.classList.add('bloqueada');
                maqueta.querySelectorAll('.wall').forEach(wall => {
                    wall.style.pointerEvents = 'none';
                    wall.style.opacity = '0.5';
                });
                maqueta.querySelectorAll('button').forEach(btn => {
                    btn.disabled = true;
                });
            }

            // Mostrar el botón cancelar y ocultar el de identificar áreas
            document.getElementById('cancelar-identificacion-btn').style.display = '';
            document.getElementById('identificar-areas-btn').style.display = 'none';

            // Al final de la función, mostrar el botón para registrar áreas detectadas
            const abrirModalBtn = document.getElementById('abrir-modal-areas-btn');
            if (areas.length > 0) {
                abrirModalBtn.style.display = '';
                abrirModalBtn.areasDetectadas = areas;
            } else {
                abrirModalBtn.style.display = 'none';
                abrirModalBtn.areasDetectadas = null;
            }

            // Actualizar configuración en la base de datos con los LEDs encendidos
            actualizarConfiguracionEnBD(areas);
        }

        // Función para actualizar configuración en la base de datos
        function actualizarConfiguracionEnBD(areasDetectadas) {
            if (!window.edificioActualId) {
                console.log('No hay edificio seleccionado para actualizar configuración');
                return;
            }

            console.log('=== INICIO actualizarConfiguracionEnBD ===');
            console.log('Áreas detectadas:', areasDetectadas);

            // Determinar número de piso correctamente
            const numeroPiso = (window.edificioActualPiso === 'piso1') ? '1' : '2';
            console.log('Número de piso determinado:', numeroPiso);

            // Obtener el estado actual de las puertas desde la maqueta
            const puertas = window.puertas || {
                puerta1: 0, puerta2: 0, puerta3: 0, puerta4: 0, puerta5: 0,
                puerta6: 0, puerta7: 0, puerta8: 0, puerta9: 0, puerta10: 0
            };

            console.log('Estado de puertas:', puertas);

            // Convertir estados de puertas a comandos de servo
            const comandosServos = new Array(10).fill(0);
            
            // Mapeo directo de puertas a servos
            const mapeoPuertasAServos = {
                'puerta1': 0,  // Servo 0
                'puerta2': 1,  // Servo 1
                'puerta3': 2,  // Servo 2
                'puerta4': 3,  // Servo 3 (L)
                'puerta5': 4,  // Servo 4
                'puerta6': 5,  // Servo 5
                'puerta7': 6,  // Servo 6 (L)
                'puerta8': 7,  // Servo 7
                'puerta9': 8,  // Servo 8
                'puerta10': 9  // Servo 9
            };

            // Convertir ángulos de puertas a comandos de servo
            for (const [puerta, angulo] of Object.entries(puertas)) {
                const indiceServo = mapeoPuertasAServos[puerta];
                if (indiceServo !== undefined) {
                    const numeroPuerta = parseInt(puerta.replace('puerta', ''));
                    comandosServos[indiceServo] = convertirAnguloAServo(angulo, numeroPuerta);
                    console.log(`${puerta} (Servo ${indiceServo}) = ${angulo}° → comando ${comandosServos[indiceServo]}`);
                }
            }

            // Crear estado de LEDs basado en áreas detectadas
            const estadoLeds = new Array(9).fill('0');
            areasDetectadas.forEach(areaCuadrantes => {
                areaCuadrantes.forEach(cuadrante => {
                    if (cuadrante >= 1 && cuadrante <= 9) {
                        estadoLeds[cuadrante - 1] = '1'; // Encender LED del cuadrante
                        console.log(`Encendiendo LED ${cuadrante} para área`);
                    }
                });
            });

            console.log('Comandos de servos finales:', comandosServos);
            console.log('Estado de LEDs final:', estadoLeds.join(''));

            // Crear configuración final
            const configuracion = numeroPiso + '%' + comandosServos.join(',') + '%' + estadoLeds.join('');

            console.log('Configuración final a guardar:', configuracion);

            // Enviar configuración al servidor
            const formData = new FormData();
            formData.append('accion', 'actualizar_configuracion');
            formData.append('id_edificio', window.edificioActualId);
            formData.append('configuracion', configuracion);

            fetch(window.location.href, {
                method: 'POST',
                body: formData
            })
            .then(response => response.json())
            .then(data => {
                if (data.success) {
                    console.log('Configuración actualizada exitosamente:', data.message);
                } else {
                    console.error('Error al actualizar configuración:', data.message);
                }
            })
            .catch(error => {
                console.error('Error en la petición:', error);
            });
            
            console.log('=== FIN actualizarConfiguracionEnBD ===');
        }

        // Mostrar el modal con el formulario dinámico para las áreas detectadas
        function mostrarModalAreas(areasDetectadas) {
            // Verificar que hay un edificio seleccionado
            if (!window.edificioActualId) {
                alert('Error: No se ha seleccionado un edificio. Por favor, cree un edificio primero.');
                return;
            }
            
            // Si estamos en modo edición, limpiar las áreas existentes antes de mostrar el modal
            if (window.modoEdicion) {
                console.log('Modo edición detectado, limpiando áreas existentes...');
                
                const formData = new FormData();
                formData.append('accion', 'limpiar_areas_edificio');
                formData.append('id_edificio', window.edificioActualId);
                
                fetch('', {
                    method: 'POST',
                    body: formData
                })
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        console.log('Áreas existentes eliminadas correctamente');
                        // Continuar con la muestra del modal
                        mostrarModalAreasContinuacion(areasDetectadas);
                    } else {
                        console.error('Error al limpiar áreas existentes:', data.message);
                        alert('Error al limpiar áreas existentes: ' + data.message);
                    }
                })
                .catch(error => {
                    console.error('Error al limpiar áreas existentes:', error);
                    alert('Error al limpiar áreas existentes');
                });
            } else {
                // Si no estamos en modo edición, mostrar el modal directamente
                mostrarModalAreasContinuacion(areasDetectadas);
            }
        }
        
        // Continuación de la función mostrarModalAreas
        function mostrarModalAreasContinuacion(areasDetectadas) {
            
            areasDetectadas.forEach((areaCuadrantes, index) => {
                console.log(`Modal - Área ${index + 1}: Cuadrantes [${areaCuadrantes.join(', ')}]`);
            });
            
            const modal = document.getElementById('modal-areas');
            const cerrarBtn = document.getElementById('cerrar-modal-areas');
            const cancelarBtn = document.getElementById('cancelar-areas');
            const selectorArea = document.getElementById('selector-area');
            const formIndividual = document.getElementById('form-area-individual');
            const areasGuardadas = document.getElementById('areas-guardadas');
            const finalizarBtn = document.getElementById('finalizar-registro');
            
            // Obtener el ID del edificio más reciente (el que se acaba de crear)
            // Esto se puede hacer mediante una variable global o pasando el ID como parámetro
            // Por ahora, usaremos el edificio más reciente de la base de datos
            const edificioId = obtenerEdificioActual();
            
            // Limpiar event listeners anteriores para evitar duplicados
            if (window.modalEventListeners) {
                window.modalEventListeners.forEach(listener => {
                    if (listener.element && listener.event && listener.handler) {
                        listener.element.removeEventListener(listener.event, listener.handler);
                    }
                });
            }
            window.modalEventListeners = [];
            
            // Limpiar selector
            selectorArea.innerHTML = '<option value="">Seleccione un área...</option>';
            
            // Llenar selector con áreas detectadas
            areasDetectadas.forEach((areaCuadrantes, index) => {
                const option = document.createElement('option');
                option.value = index;
                option.textContent = `Área ${index + 1} (Secciones: ${areaCuadrantes.join(', ')})`;
                option.dataset.cuadrantes = areaCuadrantes.join(',');
                selectorArea.appendChild(option);
                console.log(`Selector - Opción ${index + 1} creada: Área ${index + 1} (Secciones: ${areaCuadrantes.join(', ')})`);
            });
            
            // Variables globales para el modal
            window.areasDetectadas = areasDetectadas;
            window.areasGuardadasList = [];
            
            // Inicializar contador de áreas restantes
            actualizarContadorAreasRestantes();
            
            // Función para obtener el edificio actual (el más reciente)
            function obtenerEdificioActual() {
                return window.edificioActualId;
            }
            
            // Función para actualizar lista visual
            function actualizarListaAreasGuardadas() {
                const listaContainer = document.getElementById('lista-areas-guardadas');
                listaContainer.innerHTML = '';
                
                window.areasGuardadasList.forEach((area, index) => {
                    const areaDiv = document.createElement('div');
                    areaDiv.style.cssText = 'background:#f8f9fa; border:1px solid #dee2e6; border-radius:4px; padding:10px; margin-bottom:10px;';
                    areaDiv.innerHTML = `
                        <strong>${area.nombre}</strong><br>
                        <small>Encargado: ${area.encargado}</small><br>
                        <small>Secciones: ${area.cuadrantes.join(', ')}</small><br>
                        <small>Imagen: ${area.imagen}</small>
                    `;
                    listaContainer.appendChild(areaDiv);
                });
                
                areasGuardadas.style.display = window.areasGuardadasList.length > 0 ? 'block' : 'none';
                
                // Actualizar contador de áreas restantes
                actualizarContadorAreasRestantes();
            }
            
            // Función para actualizar contador de áreas restantes
            function actualizarContadorAreasRestantes() {
                console.log('=== actualizarContadorAreasRestantes ===');
                console.log('window.areasDetectadas:', window.areasDetectadas);
                console.log('window.areasGuardadasList:', window.areasGuardadasList);
                
                const areasRestantes = window.areasDetectadas.filter((areaCuadrantes, index) => {
                    const yaGuardada = window.areasGuardadasList.find(area => {
                        // Convertir ambos arrays a strings para comparación
                        const detectadaStr = areaCuadrantes.join(',');
                        const guardadaStr = area.cuadrantes.join(',');
                        console.log(`Comparando: "${detectadaStr}" con "${guardadaStr}"`);
                        return detectadaStr === guardadaStr;
                    });
                    console.log(`Verificando área ${index + 1} [${areaCuadrantes.join(', ')}]: ¿Ya guardada? ${!!yaGuardada}`);
                    return !yaGuardada;
                });
                
                console.log('Áreas restantes:', areasRestantes);
                console.log('Número de áreas restantes:', areasRestantes.length);
                
                const contadorElement = document.getElementById('contador-areas');
                const areasRestantesDiv = document.getElementById('areas-restantes');
                
                contadorElement.textContent = areasRestantes.length;
                areasRestantesDiv.style.display = areasRestantes.length > 0 ? 'block' : 'none';
                
                return areasRestantes;
            }
            
            // Evento para seleccionar área
            const selectorChangeHandler = function() {
                console.log('Selector cambiado, valor:', this.value);
                if (this.value !== '') {
                    const areaIndex = parseInt(this.value);
                    const areaCuadrantes = window.areasDetectadas[areaIndex];
                    
                    console.log('Área seleccionada:', areaIndex, 'Cuadrantes:', areaCuadrantes);
                    
                    // Verificar si ya fue guardada
                    const yaGuardada = window.areasGuardadasList.find(area => {
                        // Convertir ambos arrays a strings para comparación
                        const detectadaStr = areaCuadrantes.join(',');
                        const guardadaStr = area.cuadrantes.join(',');
                        console.log(`Selector - Comparando: "${detectadaStr}" con "${guardadaStr}"`);
                        return detectadaStr === guardadaStr;
                    });
                    
                    console.log('¿Ya guardada?', yaGuardada);
                    
                    if (yaGuardada) {
                        // Mostrar mensaje visual en lugar de alert
                        selectorArea.style.border = '2px solid #dc3545';
                        selectorArea.style.backgroundColor = '#fff5f5';
                        setTimeout(() => {
                            selectorArea.style.border = '';
                            selectorArea.style.backgroundColor = '';
                        }, 2000);
                        return;
                    }
                    
                    // Mostrar formulario y llenar datos
                    formIndividual.style.display = 'block';
                    document.getElementById('cuadrantes-area').value = areaCuadrantes.join(',');
                    document.getElementById('id-edificio-area').value = edificioId;
                    document.getElementById('no-area').value = areaIndex + 1;
                    
                    // Limpiar otros campos
                    document.getElementById('nombre-area').value = '';
                    document.getElementById('encargado-area').value = '';
                    document.getElementById('imagen-area').value = '';
                } else {
                    formIndividual.style.display = 'none';
                }
            };
            selectorArea.addEventListener('change', selectorChangeHandler);
            window.modalEventListeners.push({element: selectorArea, event: 'change', handler: selectorChangeHandler});
            
            // Evento para guardar área individual
            const guardarAreaHandler = function() {
                const formData = new FormData();
                formData.append('accion', 'guardar_area_individual');
                formData.append('id_edificio', document.getElementById('id-edificio-area').value);
                formData.append('nombre_area', document.getElementById('nombre-area').value);
                formData.append('encargado_area', document.getElementById('encargado-area').value);
                formData.append('cuadrantes_area', document.getElementById('cuadrantes-area').value);
                formData.append('no_area', document.getElementById('no-area').value);
                
                // Agregar parámetro de modo edición si estamos editando
                if (window.modoEdicion) {
                    formData.append('modo_edicion', '1');
                }
                
                const imagenFile = document.getElementById('imagen-area').files[0];
                if (imagenFile) {
                    formData.append('imagen_area', imagenFile);
                }
                
                // Validar campos requeridos
                if (!formData.get('nombre_area') || !formData.get('encargado_area')) {
                    // Mostrar mensaje visual en lugar de alert
                    const nombreField = document.getElementById('nombre-area');
                    const encargadoField = document.getElementById('encargado-area');
                    
                    if (!formData.get('nombre_area')) {
                        nombreField.style.border = '2px solid #dc3545';
                        nombreField.style.backgroundColor = '#fff5f5';
                        setTimeout(() => {
                            nombreField.style.border = '';
                            nombreField.style.backgroundColor = '';
                        }, 2000);
                    }
                    
                    if (!formData.get('encargado_area')) {
                        encargadoField.style.border = '2px solid #dc3545';
                        encargadoField.style.backgroundColor = '#fff5f5';
                        setTimeout(() => {
                            encargadoField.style.border = '';
                            encargadoField.style.backgroundColor = '';
                        }, 2000);
                    }
                    return;
                }
                
                // Verificar que no se esté guardando la misma área dos veces
                const cuadrantesActuales = formData.get('cuadrantes_area').split(',');
                const yaGuardada = window.areasGuardadasList.find(area => {
                    // Convertir ambos arrays a strings para comparación
                    const actualesStr = cuadrantesActuales.join(',');
                    const guardadaStr = area.cuadrantes.join(',');
                    console.log(`Verificación duplicado - Comparando: "${actualesStr}" con "${guardadaStr}"`);
                    return actualesStr === guardadaStr;
                });
                
                console.log('Intentando guardar área con cuadrantes:', cuadrantesActuales);
                console.log('Áreas ya guardadas:', window.areasGuardadasList);
                console.log('¿Ya guardada?', yaGuardada);
                
                if (yaGuardada) {
                    alert('Esta área ya ha sido registrada. Seleccione otra área del dropdown.');
                    return;
                }
                
                // Enviar petición AJAX
                console.log('=== ENVIANDO PETICIÓN AJAX ===');
                console.log('FormData contenido:');
                for (let pair of formData.entries()) {
                    console.log(pair[0] + ': ' + pair[1]);
                }
                
                fetch('', {
                    method: 'POST',
                    body: formData
                })
                .then(resp => {
                    console.log('Respuesta recibida, status:', resp.status);
                    if (resp.ok) {
                        return resp.text();
                    } else {
                        throw new Error('Error HTTP: ' + resp.status);
                    }
                })
                .then(msg => {
                    console.log('Respuesta del servidor:', msg);
                    
                    // Agregar a la lista de áreas guardadas
                    const areaGuardada = {
                        nombre: formData.get('nombre_area'),
                        encargado: document.getElementById('encargado-area').options[document.getElementById('encargado-area').selectedIndex].text,
                        cuadrantes: formData.get('cuadrantes_area').split(','),
                        imagen: imagenFile ? imagenFile.name : 'Sin imagen'
                    };
                    window.areasGuardadasList.push(areaGuardada);
                    
                    console.log('Área agregada a la lista local:', areaGuardada);
                    console.log('Lista completa de áreas guardadas:', window.areasGuardadasList);
                    
                    // Actualizar lista visual
                    actualizarListaAreasGuardadas();
                    
                    // Limpiar formulario pero mantener el selector visible
                    document.getElementById('nombre-area').value = '';
                    document.getElementById('encargado-area').value = '';
                    document.getElementById('imagen-area').value = '';
                    
                    // Limpiar selector para permitir seleccionar otra área
                    selectorArea.value = '';
                    formIndividual.style.display = 'none';
                    
                    // Actualizar el texto del primer option para ser más claro
                    const firstOption = selectorArea.querySelector('option[value=""]');
                    if (firstOption) {
                        firstOption.textContent = 'Seleccione otra área para continuar...';
                    }
                    
                    // Mostrar mensaje de éxito con instrucciones
                    // Resaltar el selector para indicar éxito
                    selectorArea.style.border = '2px solid #28a745';
                    selectorArea.style.backgroundColor = '#f8fff9';
                    setTimeout(() => {
                        selectorArea.style.border = '';
                        selectorArea.style.backgroundColor = '';
                    }, 3000);
                    
                    // Mostrar botón finalizar si hay áreas guardadas
                    if (window.areasGuardadasList.length > 0) {
                        finalizarBtn.style.display = 'inline-block';
                    }
                    
                    // Verificar si quedan áreas por registrar
                    const areasRestantes = actualizarContadorAreasRestantes();
                    
                    console.log('=== VERIFICACIÓN DE ÁREAS RESTANTES ===');
                    console.log('areasRestantes.length:', areasRestantes.length);
                    console.log('areasRestantes:', areasRestantes);
                    
                    if (areasRestantes.length === 0) {
                        console.log('¡CONDICIÓN CUMPLIDA! No quedan áreas por registrar');
                        // Mostrar mensaje sutil en lugar de alert
                        const finalizarBtn = document.getElementById('finalizar-registro');
                        finalizarBtn.style.backgroundColor = '#28a745';
                        finalizarBtn.textContent = 'Guardando imagen...';
                        
                        console.log('Todas las áreas registradas, llamando a guardarImagenMaquetaAutomaticamente...');
                        console.log('¿Función definida?', typeof guardarImagenMaquetaAutomaticamente);
                        // Guardar imagen de la maqueta automáticamente
                        guardarImagenMaquetaAutomaticamente();
                        
                        // Restaurar el botón después de un momento
                        setTimeout(() => {
                            finalizarBtn.style.backgroundColor = '#1a472a';
                            finalizarBtn.textContent = 'Finalizar Registro';
                        }, 3000);
                    } else {
                        console.log('Aún quedan áreas por registrar:', areasRestantes.length);
                        // Resaltar el selector para que el usuario sepa que debe seleccionar otra área
                        selectorArea.style.border = '2px solid #28a745';
                        selectorArea.style.backgroundColor = '#f8fff9';
                        setTimeout(() => {
                            selectorArea.style.border = '';
                            selectorArea.style.backgroundColor = '';
                        }, 3000);
                    }
                })
                .catch(err => alert(err));
            };
            document.getElementById('guardar-area-individual').addEventListener('click', guardarAreaHandler);
            window.modalEventListeners.push({element: document.getElementById('guardar-area-individual'), event: 'click', handler: guardarAreaHandler});
            
            // Evento para limpiar formulario
            const limpiarFormularioHandler = function() {
                document.getElementById('nombre-area').value = '';
                document.getElementById('encargado-area').value = '';
                document.getElementById('imagen-area').value = '';
                selectorArea.value = '';
                formIndividual.style.display = 'none';
            };
            document.getElementById('limpiar-formulario').addEventListener('click', limpiarFormularioHandler);
            window.modalEventListeners.push({element: document.getElementById('limpiar-formulario'), event: 'click', handler: limpiarFormularioHandler});
            
            // Evento para finalizar registro
            const finalizarRegistroHandler = function() {
                if (confirm('¿Desea finalizar el registro de áreas?')) {
                    // Guardar imagen de la maqueta si no se ha guardado automáticamente
                    guardarImagenMaquetaAutomaticamente();
                    
                    modal.style.display = 'none';
                    location.reload();
                }
            };
            finalizarBtn.addEventListener('click', finalizarRegistroHandler);
            window.modalEventListeners.push({element: finalizarBtn, event: 'click', handler: finalizarRegistroHandler});
            
            modal.style.display = 'block';
            
            const cerrarModalHandler = function() {
                modal.style.display = 'none';
                // Limpiar variables globales
                window.areasDetectadas = null;
                window.areasGuardadasList = null;
            };
            
            cerrarBtn.onclick = cerrarModalHandler;
            cancelarBtn.onclick = cerrarModalHandler;
            
            window.onclick = function(event) {
                if (event.target === modal) {
                    cerrarModalHandler();
                }
            };
        }

        // Función para cancelar la identificación y restaurar la maqueta
        function cancelarIdentificacion() {
            // Quitar resaltado de cuadrantes
            const maqueta = document.getElementById('maqueta-container').querySelector('.grid-container');
            if (maqueta) {
                maqueta.querySelectorAll('.green-button').forEach(btn => {
                    btn.classList.remove('area-activa');
                    btn.textContent = '';
                    btn.style.fontSize = '';
                    btn.style.fontWeight = '';
                    btn.style.color = '';
                    btn.style.removeProperty('background-color');
                    btn.style.removeProperty('border-color');
                });
                // Quitar bloqueo
                maqueta.classList.remove('bloqueada');
                maqueta.querySelectorAll('.wall').forEach(wall => {
                    wall.style.pointerEvents = '';
                    wall.style.opacity = '';
                });
                maqueta.querySelectorAll('button').forEach(btn => {
                    btn.disabled = false;
                });
            }
            // Ocultar número de áreas detectadas
            document.getElementById('num-areas').textContent = '';
            // Ocultar el botón cancelar y mostrar el de identificar áreas
            document.getElementById('cancelar-identificacion-btn').style.display = 'none';
            document.getElementById('identificar-areas-btn').style.display = '';
            // Ocultar el botón de registrar áreas detectadas
            document.getElementById('abrir-modal-areas-btn').style.display = 'none';
        }

        // Función para guardar automáticamente la imagen de la maqueta
        function guardarImagenMaquetaAutomaticamente() {
            console.log('=== INICIO guardarImagenMaquetaAutomaticamente ===');
            
            const maquetaContainer = document.getElementById('maqueta-container');
            if (!maquetaContainer) {
                console.error('No se encontró la maqueta para capturar.');
                    return;
                }

            console.log('Maqueta encontrada, dimensiones:', maquetaContainer.offsetWidth, 'x', maquetaContainer.offsetHeight);
            console.log('Edificio actual ID:', window.edificioActualId);

            // Configurar opciones para html2canvas
            const options = {
                backgroundColor: '#f8f9fa',
                scale: 2, // Mayor resolución
                useCORS: true,
                allowTaint: true,
                width: maquetaContainer.offsetWidth,
                height: maquetaContainer.offsetHeight
            };

            console.log('Opciones html2canvas:', options);

            html2canvas(maquetaContainer, options).then(function(canvas) {
                console.log('Canvas creado, dimensiones:', canvas.width, 'x', canvas.height);
                
                // Convertir canvas a base64
                const imagenBase64 = canvas.toDataURL('image/png');
                console.log('Imagen base64 generada, longitud:', imagenBase64.length);
                
                // Enviar al servidor
                const formData = new FormData();
                formData.append('accion', 'guardar_imagen_maqueta');
                formData.append('id_edificio', window.edificioActualId);
                formData.append('imagen_base64', imagenBase64);

                console.log('Enviando petición al servidor...');

                fetch('', {
                    method: 'POST',
                    body: formData
                })
                .then(response => {
                    console.log('Respuesta recibida, status:', response.status);
                    return response.json();
                })
                .then(data => {
                    console.log('Datos recibidos del servidor:', data);
                    
                    if (data.success) {
                        console.log('Imagen de la maqueta guardada automáticamente:', data.archivo);
                        // Ya no se descarga la imagen automáticamente
                    } else {
                        console.error('Error al guardar la imagen automáticamente:', data.error);
                    }
                })
                .catch(error => {
                    console.error('Error al guardar la imagen automáticamente:', error);
                });
            }).catch(function(error) {
                console.error('Error al capturar la imagen automáticamente:', error);
            });
            
            console.log('=== FIN guardarImagenMaquetaAutomaticamente ===');
        }

        // Función para editar edificio (reconfigurar maqueta y áreas)
        function editarEdificio(idEdificio, nombre, piso) {
            console.log('Editando edificio:', idEdificio, nombre, piso);
            
            // Guardar información del edificio a editar
            window.edificioActualId = idEdificio;
            window.edificioActualNombre = nombre;
            window.edificioActualPiso = piso;
            window.modoEdicion = true; // Indicar que estamos en modo edición
            
            // Ocultar el formulario de creación de edificio
            document.querySelector('.form-section').style.display = 'none';
            
            // Mostrar maqueta
            document.getElementById('maqueta-container').style.display = 'block';
            document.getElementById('identificar-areas-container').style.display = 'block';
            
            // Cambiar el texto del botón para indicar que estamos editando
            document.getElementById('identificar-areas-btn').textContent = 'Reconfigurar Áreas';
            
            // Mostrar información del edificio que se está editando
            const infoEdicion = document.createElement('div');
            infoEdicion.id = 'info-edicion';
            infoEdicion.style.cssText = 'background: #e3f2fd; border: 1px solid #2196f3; border-radius: 8px; padding: 15px; margin-bottom: 20px; color: #1976d2;';
            infoEdicion.innerHTML = `
                <strong>Editando edificio:</strong> ${nombre} (${piso})<br>
                <small>Configure las puertas y haga clic en "Reconfigurar Áreas" para detectar nuevas áreas</small>
            `;
            
            // Insertar antes de la maqueta
            const maquetaContainer = document.getElementById('maqueta-container');
            maquetaContainer.parentNode.insertBefore(infoEdicion, maquetaContainer);
            
            // Cargar áreas existentes del edificio para mostrarlas antes de limpiarlas
            cargarAreasExistentes(idEdificio);
        }

        // Función para cancelar la edición
        function cancelarEdicion() {
            console.log('=== INICIO cancelarEdicion ===');
            
            try {
                // Limpiar variables globales
                window.edificioActualId = null;
                window.edificioActualNombre = null;
                window.edificioActualPiso = null;
                window.modoEdicion = false;
                window.areasExistentes = null;
            
            // Ocultar maqueta y botones de manera segura
            const maquetaContainer = document.getElementById('maqueta-container');
            const identificarAreasContainer = document.getElementById('identificar-areas-container');
            const formSection = document.querySelector('.form-section');
            const identificarAreasBtn = document.getElementById('identificar-areas-btn');
            
            if (maquetaContainer) {
                maquetaContainer.style.display = 'none';
            }
            
            if (identificarAreasContainer) {
                identificarAreasContainer.style.display = 'none';
            }
            
            if (formSection) {
                formSection.style.display = 'block';
            }
            
            if (identificarAreasBtn) {
                identificarAreasBtn.textContent = 'Identificar Áreas';
            }
            
            // Eliminar información de edición
            const infoEdicion = document.getElementById('info-edicion');
            if (infoEdicion) {
                infoEdicion.remove();
            }
            
                // Limpiar estado de la maqueta si es necesario
                try {
                    cancelarIdentificacion();
                } catch (error) {
                    console.log('Error al cancelar identificación:', error);
                }
                
                console.log('Edición cancelada exitosamente');
            } catch (error) {
                console.error('Error en cancelarEdicion:', error);
                alert('Error al cancelar la edición. Por favor, recarga la página.');
            }
            
            console.log('=== FIN cancelarEdicion ===');
        }

        // Función para borrar edificio
        function borrarEdificio(idEdificio, nombre) {
            if (confirm(`¿Está seguro de que desea borrar el edificio "${nombre}"?\n\nEsta acción eliminará el edificio y todas sus áreas asociadas. Esta acción no se puede deshacer.`)) {
                // Enviar petición AJAX
                const formData = new FormData();
                formData.append('accion', 'eliminar_edificio');
                formData.append('id_edificio', idEdificio);
                
                fetch('', {
                    method: 'POST',
                    body: formData
                })
                .then(response => {
                    if (response.ok) {
                        location.reload();
                    } else {
                        throw new Error('Error al eliminar el edificio.');
                    }
                })
                .catch(error => {
                    alert(error.message);
                });
            }
        }

        // Función para cargar áreas existentes del edificio
        function cargarAreasExistentes(idEdificio) {
            // Hacer petición AJAX para obtener las áreas existentes
            const formData = new FormData();
            formData.append('accion', 'obtener_areas_edificio');
            formData.append('id_edificio', idEdificio);
            
            fetch('', {
                method: 'POST',
                body: formData
            })
            .then(response => response.json())
            .then(data => {
                if (data.success && data.areas) {
                    console.log('Áreas existentes cargadas:', data.areas);
                    window.areasExistentes = data.areas;
                    
                    // Mostrar información de áreas existentes
                    mostrarAreasExistentes(data.areas);
                }
            })
            .catch(error => {
                console.error('Error al cargar áreas existentes:', error);
            });
        }

        // Función para mostrar áreas existentes
        function mostrarAreasExistentes(areas) {
            const infoEdicion = document.getElementById('info-edicion');
            if (infoEdicion && areas.length > 0) {
                const areasInfo = areas.map(area => 
                    `• ${area.nombre} (Secciones: ${area.cuadrantes}, Encargado: ${area.encargado})`
                ).join('<br>');
                
                infoEdicion.innerHTML += `
                    <br><br><strong>Áreas actuales:</strong><br>
                    <div style="font-size: 0.9em; margin-top: 8px;">
                        ${areasInfo}
                    </div>
                    <br><small style="color: #f57c00;"><strong>Nota:</strong> Al reconfigurar, las nuevas áreas reemplazarán las existentes.</small>
                `;
            }
        }

        // ===== FUNCIONALIDAD PARA ACTUALIZAR CONFIGURACIÓN =====
        
        // Función para convertir ángulos virtuales a comandos de servo
        function convertirAnguloAServo(angulo, numeroPuerta) {
            // Puertas en L (4 y 7)
            if (numeroPuerta === 4 || numeroPuerta === 7) {
                if (angulo === 0) return 0;      // Cerrada
                if (angulo === -90 || angulo === 90) return 1;  // Abierta 90°
                if (angulo === -180 || angulo === 180) return 2; // Abierta 180°
                return 0; // Por defecto cerrada
            } else {
                // Puertas normales
                return (angulo !== 0) ? 1 : 0;  // 0=cerrada, 1=abierta
            }
        }

        // Función para enviar configuración al ESP32
        function enviarConfiguracionAlESP32(idEdificio, configuracion) {
            console.log('Enviando configuración al ESP32:', configuracion);
            
            // IP del ESP32
            const esp32IP = '192.168.0.100';
            
            // Crear URL para enviar configuración al ESP32
            const url = `http://${esp32IP}/?config=${encodeURIComponent(configuracion)}`;
            
            fetch(url, {
                method: 'GET',
                mode: 'no-cors' // Para evitar problemas de CORS
            })
            .then(() => {
                console.log('Configuración enviada al ESP32 exitosamente');
                // alert('Configuración enviada al ESP32 exitosamente'); // Eliminado según solicitud
            })
            .catch(error => {
                console.error('Error al enviar configuración al ESP32:', error);
                alert('Error al enviar configuración al ESP32. Verifica que el ESP32 esté conectado.');
            });
        }

        // Función para cargar configuración al ESP32
        function cargarConfiguracionAlESP32(idEdificio) {
            console.log('Cargando configuración del edificio:', idEdificio);
            
            // Obtener la configuración de la base de datos
            const formData = new FormData();
            formData.append('accion', 'obtener_configuracion');
            formData.append('id_edificio', idEdificio);
            
            fetch(window.location.href, {
                method: 'POST',
                body: formData
            })
            .then(response => response.json())
            .then(data => {
                if (data.success && data.configuracion) {
                    console.log('Configuración obtenida:', data.configuracion);
                    enviarConfiguracionAlESP32(idEdificio, data.configuracion);
                } else {
                    console.error('Error al obtener configuración:', data.message);
                    alert('Error al obtener la configuración: ' + data.message);
                }
            })
            .catch(error => {
                console.error('Error en la petición:', error);
                alert('Error al obtener la configuración del edificio.');
            });
        }

        // Función para depurar el estado de las puertas
        function depurarEstadoPuertas() {
            console.log('=== DEPURACIÓN ESTADO PUERTAS ===');
            
            // Verificar variables globales
            console.log('window.edificioActualId:', window.edificioActualId);
            console.log('window.edificioActualNombre:', window.edificioActualNombre);
            console.log('window.edificioActualPiso:', window.edificioActualPiso);
            console.log('window.puertas:', window.puertas);
            console.log('window.states:', window.states);
            
            // Verificar estado de la maqueta
            const maqueta = document.getElementById('maqueta-container');
            if (maqueta) {
                const muros = maqueta.querySelectorAll('.wall');
                console.log('Muros encontrados:', muros.length);
                
                muros.forEach((muro, index) => {
                    const style = window.getComputedStyle(muro);
                    const left = style.left;
                    const top = style.top;
                    const transform = style.transform;
                    console.log(`Muro ${index}: left=${left}, top=${top}, transform=${transform}`);
                });
                
                const leds = maqueta.querySelectorAll('.green-button');
                console.log('LEDs encontrados:', leds.length);
                
                leds.forEach((led, index) => {
                    const style = window.getComputedStyle(led);
                    const backgroundColor = style.backgroundColor;
                    console.log(`LED ${index + 1}: backgroundColor=${backgroundColor}`);
                });
            }
            
            console.log('=== FIN DEPURACIÓN ===');
        }

        // Agregar función de depuración al objeto window para acceso desde consola
        window.depurarEstadoPuertas = depurarEstadoPuertas;
        window.cargarConfiguracionAlESP32 = cargarConfiguracionAlESP32;
    </script>
</body>
</html> 