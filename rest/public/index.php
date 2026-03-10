<?php
header('Access-Control-Allow-Origin: *');
if (session_status() == PHP_SESSION_NONE) {
    session_start();
}

use \Psr\Http\Message\ServerRequestInterface as Request;
use \Psr\Http\Message\ResponseInterface as Response;

require '../vendor/autoload.php';
require '../src/config/db_conexion.php';

$config = [
    'settings' => [
        'displayErrorDetails' => true, // <--- ESTO ES LO CLAVE
    ],
];

$app = new \Slim\App($config);

$container = $app->getContainer();

require "../src/rutas/prueba.php";

$app->run();
?>