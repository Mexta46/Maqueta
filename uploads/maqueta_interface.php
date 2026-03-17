<?php
// Este archivo contiene la interfaz de la maqueta
?>
<style>
    .grid-container {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        grid-template-rows: repeat(3, 1fr);
        gap: 10px;
        width: 375px;
        height: 375px;
        border: 2px solid black;
        position: relative;
        margin: 0 auto;
        background-color: #eed09d;
    }

    .wall {
        position: absolute;
        background-color: #8B4513;
        z-index: 1;
        transition: transform 0.3s ease;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .wall-number {
        color: white;
        font-size: 12px;
        font-weight: bold;
        text-shadow: 1px 1px 1px rgba(0,0,0,0.5);
    }

    .wall-horizontal {
        width: 75px;
        height: 10px;
        transform-origin: left center;
    }

    .wall-vertical {
        width: 10px;
        height: 75px;
        transform-origin: center top;
    }

    .wall-L {
        position: absolute;
        width: 75px;
        height: 75px;
        transform-origin: left top;
        background: none;
    }

    .wall-L-horizontal {
        position: absolute;
        width: 75px;
        height: 10px;
        background-color: #8B4513;
        top: 0;
        left: 0;
    }

    .wall-L-vertical {
        position: absolute;
        width: 10px;
        height: 65px;
        background-color: #8B4513;
        top: 10px;
        left: 0;
    }

    .wall-L .wall-number {
        position: absolute;
        top: 4px;
        left: 4px;
        z-index: 2;
    }

    .button {
        width: 20px;
        height: 20px;
        border-radius: 50%;
        border: none;
        cursor: pointer;
        position: absolute;
        transform: translate(-50%, -50%);
        padding: 0;
        margin: 0;
    }

    .green-button {
        /* background-color: #39ff14;  Eliminado para permitir color dinámico */
        position: relative;
        justify-self: center;
        align-self: center;
        transform: none;
        width: 25px;
        height: 25px;
        border-radius: 50%;
        display: inline-block;
        /* box-shadow: 0 0 8px #39ff14, 0 0 16px #39ff14;  Eliminado para permitir color dinámico */
        border: 2px solid #1a472a;
        font-size: 12px;
        font-weight: bold;
        color: #1a472a;
        text-shadow: 0 0 2px white;
        line-height: 21px;
    }

    .green-button.off {
        background-color: #0a7d2c;
        box-shadow: none;
    }

    .green-button[disabled] {
        opacity: 1;
        cursor: default;
    }

    .grid-line {
        position: absolute;
        background-color: black;
        z-index: 0;
    }

    .horizontal-line {
        height: 2px;
        width: 100%;
        left: 0;
    }

    .vertical-line {
        width: 2px;
        height: 100%;
        top: 0;
    }

    .line-top-0 { top: 0; }
    .line-top-1 { top: 33.3%; }
    .line-top-2 { top: 66.6%; }
    .line-top-3 { top: 100%; }

    .line-left-0 { left: 0; }
    .line-left-1 { left: 33.3%; }
    .line-left-2 { left: 66.6%; }
    .line-left-3 { left: 100%; }

    /* Estilos para las flechas circulares */
    .arrow-indicator {
        position: absolute;
        width: 20px;
        height: 20px;
        border-radius: 50%;
        background-color: rgba(255, 255, 255, 0.9);
        border: 1px solid #333;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 12px;
        font-weight: bold;
        color: #333;
        z-index: 3;
        transition: all 0.3s ease;
        cursor: help;
    }

    .arrow-indicator:hover {
        background-color: rgba(255, 255, 255, 1);
        transform: scale(1.1);
    }

    .arrow-indicator.clockwise::before {
        content: "↻";
        font-size: 15px;
    }

    .arrow-indicator.counterclockwise::before {
        content: "↺";
        font-size: 15px;
    }

    .arrow-indicator.inactive::before {
        content: "↻";
        font-size: 15px;
        opacity: 0.7;
    }


</style>

<div class="grid-container" id="maqueta-grid">
    <!-- Botones verdes en el centro de cada celda -->
    <button class="button green-button" disabled>1</button>
    <button class="button green-button" disabled>2</button>
    <button class="button green-button" disabled>3</button>
    <button class="button green-button" disabled>4</button>
    <button class="button green-button" disabled>5</button>
    <button class="button green-button" disabled>6</button>
    <button class="button green-button" disabled>7</button>
    <button class="button green-button" disabled>8</button>
    <button class="button green-button" disabled>9</button>

    <!-- Muros numerados con flechas indicadoras -->
    <div class="wall wall-horizontal" style="top: 0; left: 33.3%;">
        <span class="wall-number">1</span>
        <div class="arrow-indicator" style="top: -8px; left: -8px; display: none;" title="Puerta 1 - Horizontal Superior"></div>
    </div>
    <div class="wall wall-horizontal" style="top: 0; left: 66.6%;">
        <span class="wall-number">2</span>
        <div class="arrow-indicator" style="top: -8px; left: -8px; display: none;" title="Puerta 2 - Horizontal Superior"></div>
    </div>
    <div class="wall wall-vertical" style="top: 33.3%; left: 0;">
        <span class="wall-number">3</span>
        <div class="arrow-indicator" style="top: -8px; left: -8px; display: none;" title="Puerta 3 - Vertical Izquierda"></div>
    </div>
    <div class="wall wall-L" style="top: 33.3%; left: 33.3%;">
        <div class="wall-L-horizontal"></div>
        <div class="wall-L-vertical"></div>
        <span class="wall-number" style="top: 8px;">4</span>
        <div class="arrow-indicator" style="top: -8px; left: -8px; display: none;" title="Puerta 4 - L-shaped"></div>
    </div>
    <div class="wall wall-vertical" style="top: 33.3%; left: 100%;">
        <span class="wall-number">5</span>
        <div class="arrow-indicator" style="top: -8px; right: -8px; display: none;" title="Puerta 5 - Vertical Derecha"></div>
    </div>
    <div class="wall wall-vertical" style="top: 66.6%; left: 0;">
        <span class="wall-number">6</span>
        <div class="arrow-indicator" style="top: -8px; left: -8px; display: none;" title="Puerta 6 - Vertical Izquierda"></div>
    </div>
    <div class="wall wall-L" style="top: 66.6%; left: 66.6%;">
        <div class="wall-L-horizontal"></div>
        <div class="wall-L-vertical"></div>
        <span class="wall-number" style="top: 8px; transform: rotate(180deg);">7</span>
        <div class="arrow-indicator" style="top: -8px; left: -8px; display: none;" title="Puerta 7 - L-shaped"></div>
    </div>
    <div class="wall wall-vertical" style="top: 66.6%; left: 100%;">
        <span class="wall-number">8</span>
        <div class="arrow-indicator" style="top: -8px; right: -8px; display: none;" title="Puerta 8 - Vertical Derecha"></div>
    </div>
    <div class="wall wall-horizontal" style="top: 100%; left: 33.3%;">
        <span class="wall-number">9</span>
        <div class="arrow-indicator" style="bottom: -8px; left: -8px; display: none;" title="Puerta 9 - Horizontal Inferior"></div>
    </div>
    <div class="wall wall-horizontal" style="top: 100%; left: 66.6%;">
        <span class="wall-number">10</span>
        <div class="arrow-indicator" style="bottom: -8px; left: -8px; display: none;" title="Puerta 10 - Horizontal Inferior"></div>
    </div>

    <!-- Líneas de la cuadrícula -->
    <div class="grid-line horizontal-line line-top-0"></div>
    <div class="grid-line horizontal-line line-top-1"></div>
    <div class="grid-line horizontal-line line-top-2"></div>
    <div class="grid-line horizontal-line line-top-3"></div>

    <div class="grid-line vertical-line line-left-0"></div>
    <div class="grid-line vertical-line line-left-1"></div>
    <div class="grid-line vertical-line line-left-2"></div>
    <div class="grid-line vertical-line line-left-3"></div>

    <!-- Información de simbología dentro de la maqueta -->
    <div style="position: absolute; top: 10px; right: -220px; background-color: rgba(255, 255, 255, 0.95); border-radius: 8px; border: 1px solid #ddd; padding: 10px; font-size: 11px; max-width: 200px; z-index: 10;">
        <h4 style="margin: 0 0 8px 0; color: #333; font-size: 12px;">🔄 Dirección de Giros</h4>
        <div style="margin-bottom: 8px;">
            <span style="display: inline-block; width: 16px; height: 16px; background: white; border: 1px solid #333; border-radius: 50%; text-align: center; line-height: 14px; margin-right: 6px; font-size: 10px;">↻</span>
            <strong>Horario:</strong> Sentido reloj
        </div>
        <div style="margin-bottom: 8px;">
            <span style="display: inline-block; width: 16px; height: 16px; background: white; border: 1px solid #333; border-radius: 50%; text-align: center; line-height: 14px; margin-right: 6px; font-size: 10px;">↺</span>
            <strong>Antihorario:</strong> Contra reloj
        </div>
        
        <h4 style="margin: 8px 0 8px 0; color: #333; font-size: 12px;">🚪 Tipos de Puertas</h4>
        <div style="font-size: 10px;">
            <strong>Normales (1,2,3,5,6,8,9,10):</strong> Un eje<br>
            <strong>En L (4,7):</strong> Múltiples posiciones
        </div>
    </div>
</div>
<!-- Aquí termina la maqueta -->

<script>
document.addEventListener("DOMContentLoaded", () => {
    // Inicializar el estado de los LEDs (todos apagados)
    const leds = document.querySelectorAll('.green-button');
    leds.forEach(button => {
        button.classList.add('off');
        // Remover cualquier listener de click
        button.replaceWith(button.cloneNode(true));
    });

    // Inicializar el estado de los muros
    const states = {
        servos: {},
        leds: new Array(9).fill(0)
    };

    // Función para verificar restricciones de movimiento
    function verificarRestricciones(wallNumber, newAngle) {
        // Obtener el estado actual de las puertas relevantes
        const puerta1 = Object.entries(states.servos).find(([pos, angle]) => 
            pos === '0px33.3%' && Math.abs(angle) > 0);
        const puerta3 = Object.entries(states.servos).find(([pos, angle]) => 
            pos === '33.3%0px' && Math.abs(angle) > 0);
        const puerta4 = Object.entries(states.servos).find(([pos, angle]) => 
            pos === '33.3%33.3%');
        const puerta7 = Object.entries(states.servos).find(([pos, angle]) => 
            pos === '66.6%66.6%');
        const puerta8 = Object.entries(states.servos).find(([pos, angle]) => 
            pos === '66.6%100%' && Math.abs(angle) > 0);
        const puerta10 = Object.entries(states.servos).find(([pos, angle]) => 
            pos === '100%66.6%' && Math.abs(angle) > 0);

        console.log('Estado de puertas:', {
            puerta1: puerta1 ? {pos: puerta1[0], angle: puerta1[1]} : 'inactiva',
            puerta3: puerta3 ? {pos: puerta3[0], angle: puerta3[1]} : 'inactiva',
            puerta4: puerta4 ? {pos: puerta4[0], angle: puerta4[1]} : 'inactiva',
            puerta7: puerta7 ? {pos: puerta7[0], angle: puerta7[1]} : 'inactiva',
            puerta8: puerta8 ? {pos: puerta8[0], angle: puerta8[1]} : 'inactiva',
            puerta10: puerta10 ? {pos: puerta10[0], angle: puerta10[1]} : 'inactiva'
        });

        // Restricciones para puerta 4
        if (wallNumber === 4) {
            // Si puerta 1 está activa, no permitir ningún movimiento
            if (puerta1) {
                console.log('Puerta 1 activa, bloqueando movimiento de puerta 4');
                return false;
            }
            
            // Si puerta 3 está activa, solo permitir 0 y -90 grados
            if (puerta3) {
                console.log('Puerta 3 activa, verificando ángulo:', newAngle);
                if (newAngle === 0 || newAngle === -90) {
                    console.log('Permitiendo movimiento a', newAngle);
                    return true;
                }
                console.log('Forzando retorno a 0 grados');
                return 'returnToZero';
            }
            
            // Si ninguna puerta está activa, permitir todos los movimientos
            console.log('Ninguna puerta activa, permitiendo movimiento');
            return true;
        }

        // Restricciones para puerta 7
        if (wallNumber === 7) {
            if (puerta8) {
                return false; // No permitir movimiento si puerta 8 está activa
            }
            if (puerta10) {
                // Si la puerta 10 está activa, permitir solo giro de 90 grados
                if (newAngle === 90) {
                    return true;
                }
                console.log('Forzando retorno a 0 grados');
                return 'returnToZero';
            }
        }

        // Restricciones para puerta 1
        if (wallNumber === 1) {
            if (puerta4) {
                const puerta4Angle = puerta4[1];
                if (puerta4Angle === -90) {
                    console.log('Puerta 4 en -90, bloqueando activación de puerta 1');
                    return false;
                }
                if (puerta4Angle === -180) {
                    console.log('Puerta 4 en -180, bloqueando activación de puerta 1');
                    return false;
                }
            }
        }

        // Restricciones para puerta 3
        if (wallNumber === 3) {
            if (puerta4 && puerta4[1] === -180) {
                console.log('Puerta 4 en -180, bloqueando activación de puerta 3');
                return false;
            }
        }

        // Restricciones para puerta 8
        if (wallNumber === 8) {
            if (puerta7) {
                const puerta7Angle = puerta7[1];
                if (puerta7Angle === 90) {
                    console.log('Puerta 7 en 90, bloqueando activación de puerta 8');
                    return false;
                }
                if (puerta7Angle === 180) {
                    console.log('Puerta 7 en 180, bloqueando activación de puerta 8');
                    return false;
                }
            }
        }

        // Restricciones para puerta 10
        if (wallNumber === 10) {
            if (puerta7 && puerta7[1] === 180) {
                console.log('Puerta 7 en 180, bloqueando activación de puerta 10');
                return false;
            }
        }

        return true; // Permitir movimiento si no hay restricciones
    }

    // Inicializar el estado de los muros
    document.querySelectorAll('.wall').forEach(wall => {
        const wallPosition = wall.style.top + wall.style.left;
        const wallNumber = parseInt(wall.querySelector('.wall-number').textContent);
        
        // Inicializar el muro 7 en 180 grados (que será su posición 0)
        if (wallNumber === 7) {
            states.servos[wallPosition] = 0; // Estado inicial 0
            wall.style.transform = 'rotate(180deg)'; // Posición visual inicial
        } else {
            states.servos[wallPosition] = 0;
        }
    });

    // Añadir listeners a los muros
    document.querySelectorAll('.wall').forEach(wall => {
        wall.addEventListener('click', () => {
            const wallPosition = wall.style.top + wall.style.left;
            const currentAngle = states.servos[wallPosition] || 0;
            const wallNumber = parseInt(wall.querySelector('.wall-number').textContent);
            
            let newAngle;
            if (wallNumber === 4) {
                // Para muro 4: ciclo 0 -> -90 -> -180 -> 0 (antihorario)
                if (currentAngle === 0) newAngle = -90;
                else if (currentAngle === -90) newAngle = -180;
                else newAngle = 0;
            } else if (wallNumber === 7) {
                // Para muro 7: ciclo 0 -> 90 -> 180 -> 0 (horario)
                if (currentAngle === 0) newAngle = 90;
                else if (currentAngle === 90) newAngle = 180;
                else newAngle = 0;
            } else {
                // Para otros muros: mantener el comportamiento actual
                // Puertas del lado izquierdo (3, 6) y lado inferior (9, 10) rotan a -90°
                // Puertas del lado derecho (5, 8) y lado superior (1, 2) rotan a +90°
                const rotationDirection = [3, 6, 9, 10].includes(wallNumber) ? -90 : 90;
                newAngle = currentAngle === 0 ? rotationDirection : 0;
            }

            console.log('Intentando mover puerta', wallNumber, 'a ángulo', newAngle);
            console.log('Estado actual de la puerta:', currentAngle);
            console.log('Estado actual de states.servos:', states.servos);

            // Verificar restricciones antes de aplicar el movimiento
            const restrictionResult = verificarRestricciones(wallNumber, newAngle);
            
            if (restrictionResult === true) {
                if (wallNumber === 7) {
                    wall.style.transform = `rotate(${newAngle + 180}deg)`;
                } else {
                    wall.style.transform = `rotate(${newAngle}deg)`;
                }
                states.servos[wallPosition] = newAngle;
                console.log('Movimiento aplicado. Nuevo estado:', states.servos[wallPosition]);
                actualizarPuertasGlobal();
            } else if (restrictionResult === 'returnToZero') {
                // Forzar retorno a 0 grados
                if (wallNumber === 7) {
                    wall.style.transform = 'rotate(180deg)'; // 0 grados para puerta 7
                } else {
                    wall.style.transform = 'rotate(0deg)';
                }
                states.servos[wallPosition] = 0;
                console.log('Retornando a 0 grados');
                actualizarPuertasGlobal();
            } else {
                alert('Movimiento no permitido debido a restricciones de colisión');
                console.log('Movimiento bloqueado por restricciones');
            }
        });
    });

    // Función para actualizar el estado global de las puertas
    function actualizarPuertasGlobal() {
        const mapping = {
            '0px33.3%': 'puerta1',
            '0px66.6%': 'puerta2',
            '33.3%0px': 'puerta3',
            '33.3%33.3%': 'puerta4',
            '33.3%100%': 'puerta5',
            '66.6%0px': 'puerta6',
            '66.6%66.6%': 'puerta7',
            '66.6%100%': 'puerta8',
            '100%33.3%': 'puerta9',
            '100%66.6%': 'puerta10'
        };
        window.puertas = {};
        for (const [pos, nombre] of Object.entries(mapping)) {
            window.puertas[nombre] = states.servos[pos] || 0;
        }
        console.log('Estado global de puertas actualizado:', window.puertas);
        
        // Actualizar flechas indicadoras
        actualizarFlechasIndicadoras();
    }

    // Función para actualizar las flechas indicadoras según el estado de las puertas
    function actualizarFlechasIndicadoras() {
        const mapping = {
            '0px33.3%': 1,
            '0px66.6%': 2,
            '33.3%0px': 3,
            '33.3%33.3%': 4,
            '33.3%100%': 5,
            '66.6%0px': 6,
            '66.6%66.6%': 7,
            '66.6%100%': 8,
            '100%33.3%': 9,
            '100%66.6%': 10
        };

        document.querySelectorAll('.wall').forEach(wall => {
            const wallPosition = wall.style.top + wall.style.left;
            const wallNumber = mapping[wallPosition];
            const currentAngle = states.servos[wallPosition] || 0;
            const arrowIndicator = wall.querySelector('.arrow-indicator');
            
            if (arrowIndicator) {
                // Remover clases anteriores
                arrowIndicator.classList.remove('clockwise', 'counterclockwise');
                
                // Mostrar flecha siempre (activa o inactiva)
                arrowIndicator.style.display = 'flex';
                
                if (currentAngle === 0) {
                    // Puerta cerrada - mostrar flecha con dirección predeterminada
                    if (wallNumber === 4 || wallNumber === 7) {
                        // Puertas en L: horario para 7, antihorario para 4
                        if (wallNumber === 7) {
                            arrowIndicator.classList.add('clockwise');
                            arrowIndicator.title = `Puerta ${wallNumber} - Cerrada (0°) - Gira horario`;
                        } else {
                            arrowIndicator.classList.add('counterclockwise');
                            arrowIndicator.title = `Puerta ${wallNumber} - Cerrada (0°) - Gira antihorario`;
                        }
                    } else if ([3, 6, 9, 10].includes(wallNumber)) {
                        // Puertas con flechas invertidas: antihorario por defecto
                        arrowIndicator.classList.add('counterclockwise');
                        arrowIndicator.title = `Puerta ${wallNumber} - Cerrada (0°) - Gira antihorario`;
                    } else if ([5, 8].includes(wallNumber)) {
                        // Puertas 5 y 8: horario por defecto
                        arrowIndicator.classList.add('clockwise');
                        arrowIndicator.title = `Puerta ${wallNumber} - Cerrada (0°) - Gira horario`;
                    } else {
                        // Otras puertas normales: horario por defecto
                        arrowIndicator.classList.add('clockwise');
                        arrowIndicator.title = `Puerta ${wallNumber} - Cerrada (0°) - Gira horario`;
                    }
                } else {
                    // Puerta activa - mostrar flecha con dirección actual
                    if (currentAngle > 0) {
                        // Rotación horaria
                        arrowIndicator.classList.add('clockwise');
                        arrowIndicator.title = `Puerta ${wallNumber} - Abierta (${currentAngle}° horario)`;
                    } else {
                        // Rotación antihoraria
                        arrowIndicator.classList.add('counterclockwise');
                        arrowIndicator.title = `Puerta ${wallNumber} - Abierta (${Math.abs(currentAngle)}° antihorario)`;
                    }
                }
            }
        });
    }

    // Inicializar el estado global de las puertas al cargar la página
    actualizarPuertasGlobal();
    
    // Inicializar las flechas indicadoras
    actualizarFlechasIndicadoras();

    // ===== COMUNICACIÓN CON ARDUINO =====
    
    // IP del ESP32 (ajustar según tu configuración)
    const ESP32_IP = "192.168.0.100";
    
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
    
    // Función para enviar configuración al Arduino
    async function enviarConfiguracionArduino() {
        try {
            // Convertir estados de servos a comandos
            const comandosServos = new Array(10).fill(0);
            
            // Mapeo de posiciones a índices de servo (0-9)
            const mapeoServos = {
                '0px33.3%': 0,    // Puerta 1
                '0px66.6%': 1,    // Puerta 2
                '33.3%0px': 2,    // Puerta 3
                '33.3%33.3%': 3,  // Puerta 4 (L)
                '33.3%100%': 4,   // Puerta 5
                '66.6%0px': 5,    // Puerta 6
                '66.6%66.6%': 6,  // Puerta 7 (L)
                '66.6%100%': 7,   // Puerta 8
                '100%33.3%': 8,   // Puerta 9
                '100%66.6%': 9    // Puerta 10
            };
            
            // Convertir ángulos a comandos
            for (const [posicion, angulo] of Object.entries(states.servos)) {
                const indiceServo = mapeoServos[posicion];
                if (indiceServo !== undefined) {
                    const numeroPuerta = Object.keys(mapeoServos).find(key => mapeoServos[key] === indiceServo);
                    const numeroPuertaInt = parseInt(numeroPuerta.replace(/[^\d]/g, ''));
                    comandosServos[indiceServo] = convertirAnguloAServo(angulo, numeroPuertaInt);
                }
            }
            
            // Obtener estado de LEDs (cuadrantes 1-9)
            const estadoLeds = states.leds.map(led => led.toString()).join('');
            
            // Crear configuración para Piso 1
            const configuracion = `1%${comandosServos.join(',')}%${estadoLeds}`;
            
            console.log('Enviando configuración al Arduino:', configuracion);
            
            // Enviar al ESP32
            const url = `http://${ESP32_IP}/?config=${encodeURIComponent(configuracion)}`;
            const respuesta = await fetch(url);
            const resultado = await respuesta.text();
            
            console.log('Respuesta del Arduino:', resultado);
            
            // Mostrar respuesta en la interfaz
            mostrarRespuestaArduino(resultado);
            
        } catch (error) {
            console.error('Error al enviar configuración:', error);
            mostrarRespuestaArduino('Error: ' + error.message);
        }
    }
    
    // Función para mostrar respuesta del Arduino
    function mostrarRespuestaArduino(mensaje) {
        // Crear o actualizar elemento de respuesta
        let respuestaDiv = document.getElementById('respuesta-arduino');
        if (!respuestaDiv) {
            respuestaDiv = document.createElement('div');
            respuestaDiv.id = 'respuesta-arduino';
            respuestaDiv.style.cssText = `
                position: fixed;
                top: 10px;
                right: 10px;
                background: #333;
                color: white;
                padding: 10px;
                border-radius: 5px;
                font-size: 12px;
                z-index: 1000;
                max-width: 300px;
            `;
            document.body.appendChild(respuestaDiv);
        }
        respuestaDiv.textContent = mensaje;
        
        // Ocultar después de 3 segundos
        setTimeout(() => {
            respuestaDiv.style.display = 'none';
        }, 3000);
    }
    
    // Función para actualizar LEDs
    function actualizarLED(cuadrante, estado) {
        if (cuadrante >= 1 && cuadrante <= 9) {
            states.leds[cuadrante - 1] = estado;
            
            // Actualizar visualmente el botón
            const botones = document.querySelectorAll('.green-button');
            if (botones[cuadrante - 1]) {
                if (estado === 1) {
                    botones[cuadrante - 1].classList.remove('off');
                } else {
                    botones[cuadrante - 1].classList.add('off');
                }
            }
        }
    }
    
    // Añadir listeners a los botones LED
    document.querySelectorAll('.green-button').forEach((button, index) => {
        button.addEventListener('click', () => {
            const cuadrante = index + 1;
            const estadoActual = states.leds[index];
            const nuevoEstado = estadoActual === 1 ? 0 : 1;
            
            actualizarLED(cuadrante, nuevoEstado);
        });
    });
});
</script> 