<?php
	class ClaseConexion{
		private static $instancia;
		public $dbh;
 
		private function __construct()
		{
			try {
			$servidor="localhost";
			$base="gestion_edificio";
			$usuario="root";
			$contrasenia="";
			$this->dbh = new PDO('mysql:host='.$servidor.';dbname='.$base, $usuario, $contrasenia);
				$this->dbh->exec("SET CHARACTER SET utf8");
				$this->dbh->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
				$this->dbh->setAttribute(PDO::ATTR_EMULATE_PREPARES, false);
			} catch (PDOException $e) {
				print "Error!: " . $e->getMessage();
				die();
			}
		}

		public static function singleton(){
			if (!isset(self::$instancia)){
				$miclase = __CLASS__;
				self::$instancia = new $miclase;
			}
			return self::$instancia;
		}
	}

