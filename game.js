import * as THREE from 'three';

// Game constants
const MAZE_SIZE = 10;
const CELL_SIZE = 2;
const WALL_HEIGHT = 3;
const PLAYER_HEIGHT = 1.6;
const PLAYER_SPEED = 0.1;
const ROTATION_SPEED = 0.05;
const ZOMBIE_SPEED = 0.03;
const ZOMBIE_COUNT = 5;

// Game state
let scene, camera, renderer;
let maze = [];
let walls = [];
let player = { x: 0, y: 0, rotation: 0 };
let goal = { x: 0, y: 0 };
// Track keys by both physical key code (KeyW, KeyA, etc.) and character ('w', 'a', etc.)
let keys = {};
let gameStartTime = Date.now();
let score = 0;
let autoMode = false;
let pathfindingPath = [];
let zombies = [];
let raycaster = new THREE.Raycaster();
let shootCooldown = 0;

// Initialize game
function init() {
    // Create scene
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87ceeb); // Sky blue
    scene.fog = new THREE.Fog(0x87ceeb, 10, 50);

    // Create camera
    camera = new THREE.PerspectiveCamera(
        75,
        window.innerWidth / window.innerHeight,
        0.1,
        1000
    );
    camera.position.set(0, PLAYER_HEIGHT, 0);

    // Create renderer
    renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('game-canvas'), antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Add lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(20, 30, 20);
    directionalLight.castShadow = true;
    directionalLight.shadow.camera.left = -30;
    directionalLight.shadow.camera.right = 30;
    directionalLight.shadow.camera.top = 30;
    directionalLight.shadow.camera.bottom = -30;
    directionalLight.shadow.mapSize.width = 2048;
    directionalLight.shadow.mapSize.height = 2048;
    scene.add(directionalLight);

    // Generate maze
    generateMaze();
    buildMaze3D();
    placeGoal();
    placePlayer();
    spawnZombies();

    // Event listeners
    window.addEventListener('keydown', (e) => {
        // Track by physical code and by character
        if (e.code) keys[e.code] = true;
        if (e.key) keys[e.key.toLowerCase()] = true;

        if (e.code === 'KeyR' || e.key.toLowerCase() === 'r') {
            resetGame();
        }
        if (e.code === 'KeyP' || e.key.toLowerCase() === 'p') {
            toggleAutoMode();
        }
    });

    window.addEventListener('keyup', (e) => {
        if (e.code) keys[e.code] = false;
        if (e.key) keys[e.key.toLowerCase()] = false;
    });

    window.addEventListener('resize', onWindowResize);

    // Shooting with left mouse click
    window.addEventListener('mousedown', (e) => {
        if (e.button === 0) {
            shoot();
        }
    });

    // Start game loop
    animate();
    updateUI();
}

// Maze generation using recursive backtracking
function generateMaze() {
    // Initialize maze with all walls
    maze = Array(MAZE_SIZE).fill(null).map(() => 
        Array(MAZE_SIZE).fill(null).map(() => ({
            north: true,
            south: true,
            east: true,
            west: true,
            visited: false
        }))
    );

    // Recursive backtracking algorithm
    const stack = [];
    let current = { x: 0, y: 0 };
    maze[current.y][current.x].visited = true;

    while (true) {
        const neighbors = getUnvisitedNeighbors(current.x, current.y);
        
        if (neighbors.length > 0) {
            const next = neighbors[Math.floor(Math.random() * neighbors.length)];
            stack.push(current);

            // Remove wall between current and next
            if (next.x > current.x) {
                maze[current.y][current.x].east = false;
                maze[next.y][next.x].west = false;
            } else if (next.x < current.x) {
                maze[current.y][current.x].west = false;
                maze[next.y][next.x].east = false;
            } else if (next.y > current.y) {
                maze[current.y][current.x].south = false;
                maze[next.y][next.x].north = false;
            } else if (next.y < current.y) {
                maze[current.y][current.x].north = false;
                maze[next.y][next.x].south = false;
            }

            current = next;
            maze[current.y][current.x].visited = true;
        } else if (stack.length > 0) {
            current = stack.pop();
        } else {
            break;
        }
    }

    // Ensure entrance and exit are open
    maze[0][0].north = false;
    maze[MAZE_SIZE - 1][MAZE_SIZE - 1].south = false;
}

function getUnvisitedNeighbors(x, y) {
    const neighbors = [];
    const directions = [
        { x: 0, y: -1 }, // north
        { x: 1, y: 0 },  // east
        { x: 0, y: 1 },  // south
        { x: -1, y: 0 }  // west
    ];

    for (const dir of directions) {
        const nx = x + dir.x;
        const ny = y + dir.y;
        if (nx >= 0 && nx < MAZE_SIZE && ny >= 0 && ny < MAZE_SIZE) {
            if (!maze[ny][nx].visited) {
                neighbors.push({ x: nx, y: ny });
            }
        }
    }

    return neighbors;
}

// Build 3D maze from 2D representation
function buildMaze3D() {
    // Clear existing walls
    walls.forEach(wall => scene.remove(wall));
    walls = [];

    // Create floor
    const floorGeometry = new THREE.PlaneGeometry(MAZE_SIZE * CELL_SIZE, MAZE_SIZE * CELL_SIZE);
    const floorMaterial = new THREE.MeshStandardMaterial({
        color: 0x4a4a4a,
        roughness: 0.8,
        metalness: 0.2
    });
    const floor = new THREE.Mesh(floorGeometry, floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(
        (MAZE_SIZE * CELL_SIZE) / 2 - CELL_SIZE / 2,
        0,
        (MAZE_SIZE * CELL_SIZE) / 2 - CELL_SIZE / 2
    );
    floor.receiveShadow = true;
    scene.add(floor);

    // Create walls
    const wallMaterial = new THREE.MeshStandardMaterial({
        color: 0x8b7355,
        roughness: 0.7,
        metalness: 0.1
    });

    for (let y = 0; y < MAZE_SIZE; y++) {
        for (let x = 0; x < MAZE_SIZE; x++) {
            const cell = maze[y][x];
            const worldX = x * CELL_SIZE;
            const worldZ = y * CELL_SIZE;

            // North wall
            if (cell.north) {
                const wall = createWall(wallMaterial);
                wall.position.set(worldX, WALL_HEIGHT / 2, worldZ - CELL_SIZE / 2);
                walls.push(wall);
                scene.add(wall);
            }

            // South wall
            if (cell.south) {
                const wall = createWall(wallMaterial);
                wall.position.set(worldX, WALL_HEIGHT / 2, worldZ + CELL_SIZE / 2);
                walls.push(wall);
                scene.add(wall);
            }

            // East wall
            if (cell.east) {
                const wall = createWall(wallMaterial);
                wall.rotation.y = Math.PI / 2;
                wall.position.set(worldX + CELL_SIZE / 2, WALL_HEIGHT / 2, worldZ);
                walls.push(wall);
                scene.add(wall);
            }

            // West wall
            if (cell.west) {
                const wall = createWall(wallMaterial);
                wall.rotation.y = Math.PI / 2;
                wall.position.set(worldX - CELL_SIZE / 2, WALL_HEIGHT / 2, worldZ);
                walls.push(wall);
                scene.add(wall);
            }
        }
    }
}

function createWall(material) {
    const geometry = new THREE.BoxGeometry(CELL_SIZE, WALL_HEIGHT, 0.2);
    const wall = new THREE.Mesh(geometry, material);
    wall.castShadow = true;
    wall.receiveShadow = true;
    return wall;
}

// Place goal at the end of the maze
function placeGoal() {
    goal.x = MAZE_SIZE - 1;
    goal.y = MAZE_SIZE - 1;

    const goalGeometry = new THREE.CylinderGeometry(0.5, 0.5, 2, 16);
    const goalMaterial = new THREE.MeshStandardMaterial({
        color: 0xffd700,
        emissive: 0xffaa00,
        emissiveIntensity: 0.5
    });
    const goalMesh = new THREE.Mesh(goalGeometry, goalMaterial);
    goalMesh.position.set(
        goal.x * CELL_SIZE,
        1,
        goal.y * CELL_SIZE
    );
    goalMesh.castShadow = true;
    scene.add(goalMesh);

    // Add glow effect
    const glowGeometry = new THREE.CylinderGeometry(0.6, 0.6, 2.2, 16);
    const glowMaterial = new THREE.MeshBasicMaterial({
        color: 0xffd700,
        transparent: true,
        opacity: 0.3
    });
    const glow = new THREE.Mesh(glowGeometry, glowMaterial);
    glow.position.copy(goalMesh.position);
    scene.add(glow);
}

// Place player at start
function placePlayer() {
    // Start player at the logical center of the first maze cell (0,0)
    player.x = 0;
    player.y = 0;
    player.rotation = 0;
    camera.position.set(player.x, PLAYER_HEIGHT, player.y);
    camera.rotation.set(0, 0, 0);
}

// Spawn zombies at random maze cells (not too close to player)
function spawnZombies() {
    // Clear old zombies
    zombies.forEach(z => scene.remove(z.mesh));
    zombies = [];

    const zombieGeometry = new THREE.CapsuleGeometry(0.4, 1.0, 8, 16);
    const zombieMaterial = new THREE.MeshStandardMaterial({
        color: 0x00aa00,
        emissive: 0x003300,
        roughness: 0.8,
        metalness: 0.1
    });

    let spawned = 0;
    while (spawned < ZOMBIE_COUNT) {
        const zx = Math.floor(Math.random() * MAZE_SIZE);
        const zy = Math.floor(Math.random() * MAZE_SIZE);

        // Skip start and goal cells to avoid instant collisions
        if ((zx === 0 && zy === 0) || (zx === goal.x && zy === goal.y)) {
            continue;
        }

        const mesh = new THREE.Mesh(zombieGeometry, zombieMaterial);
        mesh.castShadow = true;
        mesh.position.set(zx * CELL_SIZE, 1, zy * CELL_SIZE);
        scene.add(mesh);

        zombies.push({
            cellX: zx,
            cellY: zy,
            mesh
        });

        spawned++;
    }
}

// Collision detection
function checkCollision(newX, newZ) {
    // Determine which maze cell the player is in, based on cell centers at (x*CELL_SIZE, y*CELL_SIZE)
    const cellX = Math.round(newX / CELL_SIZE);
    const cellZ = Math.round(newZ / CELL_SIZE);

    // Check bounds
    if (cellX < 0 || cellX >= MAZE_SIZE || cellZ < 0 || cellZ >= MAZE_SIZE) {
        return true;
    }

    const cell = maze[cellZ][cellX];

    // Compute local coordinates within this cell in [0, 1] range
    const cellMinX = cellX * CELL_SIZE - CELL_SIZE / 2;
    const cellMinZ = cellZ * CELL_SIZE - CELL_SIZE / 2;
    const localX = (newX - cellMinX) / CELL_SIZE;
    const localZ = (newZ - cellMinZ) / CELL_SIZE;

    // Check wall collisions with some margin
    const margin = 0.3;
    if (localX < margin && cell.west) return true;
    if (localX > 1 - margin && cell.east) return true;
    if (localZ < margin && cell.north) return true;
    if (localZ > 1 - margin && cell.south) return true;

    return false;
}

// Player movement
function updatePlayer() {
    if (autoMode && pathfindingPath.length > 0) {
        autoMove();
        return;
    }

    let moveX = 0;
    let moveZ = 0;

    // Rotation
    if (keys['KeyA'] || keys['a']) {
        player.rotation += ROTATION_SPEED;
    }
    if (keys['KeyD'] || keys['d']) {
        player.rotation -= ROTATION_SPEED;
    }

    // Movement
    if (keys['KeyW'] || keys['w']) {
        // Move forward relative to where the player is facing
        moveX = -Math.sin(player.rotation) * PLAYER_SPEED;
        moveZ = -Math.cos(player.rotation) * PLAYER_SPEED;
    }
    if (keys['KeyS'] || keys['s']) {
        // Move backward relative to where the player is facing
        moveX = Math.sin(player.rotation) * PLAYER_SPEED;
        moveZ = Math.cos(player.rotation) * PLAYER_SPEED;
    }

    // Apply movement with collision detection
    const newX = camera.position.x + moveX;
    const newZ = camera.position.z + moveZ;

    if (!checkCollision(newX, newZ)) {
        camera.position.x = newX;
        camera.position.z = newZ;
        player.x = camera.position.x;
        player.y = camera.position.z;
    }

    // Update camera rotation
    camera.rotation.y = player.rotation;
}

// Update zombies (simple chase towards player)
function updateZombies() {
    const playerPos = new THREE.Vector3(camera.position.x, 0, camera.position.z);

    for (const zombie of zombies) {
        const pos = zombie.mesh.position;
        const dir = new THREE.Vector3().subVectors(playerPos, new THREE.Vector3(pos.x, 0, pos.z));
        const distance = dir.length();

        // Game over if zombie reaches player
        if (distance < 0.8) {
            document.getElementById('status').textContent = 'You were caught by a zombie! Press R to reset.';
            autoMode = false;
            pathfindingPath = [];
            return;
        }

        // Move zombie towards player if not too close
        if (distance > 0.1) {
            dir.normalize();
            const stepX = dir.x * ZOMBIE_SPEED;
            const stepZ = dir.z * ZOMBIE_SPEED;
            const newX = pos.x + stepX;
            const newZ = pos.z + stepZ;

            // Reuse collision to stop zombies walking through walls
            if (!checkCollision(newX, newZ)) {
                pos.x = newX;
                pos.z = newZ;
            }
        }
    }
}

// Shooting using a raycast from the camera forward
function shoot() {
    if (shootCooldown > 0) return;
    shootCooldown = 0.2; // seconds

    // Set up ray from camera forward
    const origin = new THREE.Vector3().copy(camera.position);
    const direction = new THREE.Vector3(0, 0, -1);
    direction.applyEuler(camera.rotation).normalize();

    raycaster.set(origin, direction);

    const zombieMeshes = zombies.map(z => z.mesh);
    const intersects = raycaster.intersectObjects(zombieMeshes, false);

    if (intersects.length > 0) {
        const hitMesh = intersects[0].object;
        // Remove zombie
        scene.remove(hitMesh);
        zombies = zombies.filter(z => z.mesh !== hitMesh);

        // Reward score and message
        score += 500;
        document.getElementById('status').textContent = 'Zombie eliminated!';
    }
}

// Pathfinding using A* algorithm
function findPath(start, end) {
    const openSet = [{ x: start.x, y: start.y, g: 0, h: heuristic(start, end), f: 0, parent: null }];
    const closedSet = new Set();
    const cameFrom = new Map();

    const getKey = (node) => `${node.x},${node.y}`;

    while (openSet.length > 0) {
        openSet.sort((a, b) => a.f - b.f);
        const current = openSet.shift();
        const currentKey = getKey(current);

        if (closedSet.has(currentKey)) continue;
        closedSet.add(currentKey);

        if (current.x === end.x && current.y === end.y) {
            // Reconstruct path
            const path = [];
            let node = current;
            while (node) {
                path.unshift({ x: node.x, y: node.y });
                node = node.parent;
            }
            return path;
        }

        const neighbors = getNeighbors(current.x, current.y);
        for (const neighbor of neighbors) {
            const neighborKey = getKey(neighbor);
            if (closedSet.has(neighborKey)) continue;

            const tentativeG = current.g + 1;
            const h = heuristic(neighbor, end);
            const f = tentativeG + h;

            const existing = openSet.find(n => getKey(n) === neighborKey);
            if (!existing || tentativeG < existing.g) {
                openSet.push({
                    x: neighbor.x,
                    y: neighbor.y,
                    g: tentativeG,
                    h: h,
                    f: f,
                    parent: current
                });
            }
        }
    }

    return [];
}

function getNeighbors(x, y) {
    const neighbors = [];
    const cell = maze[y][x];
    
    // Check each direction from current cell
    // North
    if (y > 0 && !cell.north) {
        neighbors.push({ x: x, y: y - 1 });
    }
    // East
    if (x < MAZE_SIZE - 1 && !cell.east) {
        neighbors.push({ x: x + 1, y: y });
    }
    // South
    if (y < MAZE_SIZE - 1 && !cell.south) {
        neighbors.push({ x: x, y: y + 1 });
    }
    // West
    if (x > 0 && !cell.west) {
        neighbors.push({ x: x - 1, y: y });
    }

    return neighbors;
}

function heuristic(a, b) {
    return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

let pathIndex = 0;
function autoMove() {
    if (pathfindingPath.length === 0) return;

    const target = pathfindingPath[pathIndex];
    const targetWorldX = target.x * CELL_SIZE;
    const targetWorldZ = target.y * CELL_SIZE;

    const dx = targetWorldX - camera.position.x;
    const dz = targetWorldZ - camera.position.z;
    const distance = Math.sqrt(dx * dx + dz * dz);

    if (distance < 0.2) {
        pathIndex++;
        if (pathIndex >= pathfindingPath.length) {
            autoMode = false;
            pathfindingPath = [];
            pathIndex = 0;
            return;
        }
    } else {
        const angle = Math.atan2(dx, dz);
        player.rotation = angle;
        camera.rotation.y = angle;

        const moveX = Math.sin(angle) * PLAYER_SPEED * 2;
        const moveZ = Math.cos(angle) * PLAYER_SPEED * 2;

        const newX = camera.position.x + moveX;
        const newZ = camera.position.z + moveZ;

        if (!checkCollision(newX, newZ)) {
            camera.position.x = newX;
            camera.position.z = newZ;
            player.x = camera.position.x;
            player.y = camera.position.z;
        }
    }
}

function toggleAutoMode() {
    autoMode = !autoMode;
    if (autoMode) {
        const start = { x: Math.floor(player.x / CELL_SIZE), y: Math.floor(player.y / CELL_SIZE) };
        const end = { x: goal.x, y: goal.y };
        pathfindingPath = findPath(start, end);
        pathIndex = 0;
    } else {
        pathfindingPath = [];
        pathIndex = 0;
    }
}

// Check if player reached goal
function checkGoal() {
    const playerCellX = Math.floor(player.x / CELL_SIZE);
    const playerCellZ = Math.floor(player.y / CELL_SIZE);

    if (playerCellX === goal.x && playerCellZ === goal.y) {
        const elapsed = Math.floor((Date.now() - gameStartTime) / 1000);
        score = Math.max(0, 10000 - elapsed * 10);
        document.getElementById('status').textContent = 'Goal Reached! Press R to reset.';
        return true;
    }
    return false;
}

// Update mini-map
function updateMinimap() {
    const minimap = document.getElementById('minimap');
    minimap.innerHTML = '';

    const cellSize = 200 / MAZE_SIZE;

    // Draw maze
    for (let y = 0; y < MAZE_SIZE; y++) {
        for (let x = 0; x < MAZE_SIZE; x++) {
            const cell = maze[y][x];
            const cellDiv = document.createElement('div');
            cellDiv.style.position = 'absolute';
            cellDiv.style.left = x * cellSize + 'px';
            cellDiv.style.top = y * cellSize + 'px';
            cellDiv.style.width = cellSize + 'px';
            cellDiv.style.height = cellSize + 'px';
            cellDiv.style.backgroundColor = '#333';
            cellDiv.style.border = '1px solid #555';

            // Draw walls
            if (cell.north) {
                const wall = document.createElement('div');
                wall.style.position = 'absolute';
                wall.style.left = '0';
                wall.style.top = '0';
                wall.style.width = '100%';
                wall.style.height = '2px';
                wall.style.backgroundColor = '#fff';
                cellDiv.appendChild(wall);
            }
            if (cell.south) {
                const wall = document.createElement('div');
                wall.style.position = 'absolute';
                wall.style.left = '0';
                wall.style.bottom = '0';
                wall.style.width = '100%';
                wall.style.height = '2px';
                wall.style.backgroundColor = '#fff';
                cellDiv.appendChild(wall);
            }
            if (cell.east) {
                const wall = document.createElement('div');
                wall.style.position = 'absolute';
                wall.style.right = '0';
                wall.style.top = '0';
                wall.style.width = '2px';
                wall.style.height = '100%';
                wall.style.backgroundColor = '#fff';
                cellDiv.appendChild(wall);
            }
            if (cell.west) {
                const wall = document.createElement('div');
                wall.style.position = 'absolute';
                wall.style.left = '0';
                wall.style.top = '0';
                wall.style.width = '2px';
                wall.style.height = '100%';
                wall.style.backgroundColor = '#fff';
                cellDiv.appendChild(wall);
            }

            minimap.appendChild(cellDiv);
        }
    }

    // Draw goal
    const goalDiv = document.createElement('div');
    goalDiv.style.position = 'absolute';
    goalDiv.style.left = goal.x * cellSize + cellSize / 4 + 'px';
    goalDiv.style.top = goal.y * cellSize + cellSize / 4 + 'px';
    goalDiv.style.width = cellSize / 2 + 'px';
    goalDiv.style.height = cellSize / 2 + 'px';
    goalDiv.style.backgroundColor = '#ffd700';
    goalDiv.style.borderRadius = '50%';
    minimap.appendChild(goalDiv);

    // Draw player
    const playerDiv = document.createElement('div');
    playerDiv.style.position = 'absolute';
    const playerCellX = player.x / CELL_SIZE;
    const playerCellZ = player.y / CELL_SIZE;
    playerDiv.style.left = playerCellX * cellSize + cellSize / 4 + 'px';
    playerDiv.style.top = playerCellZ * cellSize + cellSize / 4 + 'px';
    playerDiv.style.width = cellSize / 2 + 'px';
    playerDiv.style.height = cellSize / 2 + 'px';
    playerDiv.style.backgroundColor = '#0f0';
    playerDiv.style.borderRadius = '50%';
    playerDiv.style.border = '2px solid #fff';
    minimap.appendChild(playerDiv);
}

// Update UI
function updateUI() {
    const elapsed = Math.floor((Date.now() - gameStartTime) / 1000);
    const minutes = Math.floor(elapsed / 60);
    const seconds = elapsed % 60;
    document.getElementById('timer').textContent = `Time: ${minutes}:${seconds.toString().padStart(2, '0')}`;
    document.getElementById('score').textContent = `Score: ${score} | Zombies left: ${zombies.length}`;
    updateMinimap();
}

// Reset game
function resetGame() {
    gameStartTime = Date.now();
    score = 0;
    autoMode = false;
    pathfindingPath = [];
    pathIndex = 0;
     shootCooldown = 0;
    document.getElementById('status').textContent = '';
    generateMaze();
    buildMaze3D();
    placeGoal();
    placePlayer();
    spawnZombies();
}

// Window resize handler
function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

// Animation loop
function animate() {
    requestAnimationFrame(animate);

    const reachedGoal = checkGoal();
    if (!reachedGoal) {
        updatePlayer();
        updateZombies();
    }

    // Update shooting cooldown (using a fixed timestep approximation)
    if (shootCooldown > 0) {
        shootCooldown -= 1 / 60;
        if (shootCooldown < 0) shootCooldown = 0;
    }

    updateUI();
    renderer.render(scene, camera);
}

// Start game
init();

