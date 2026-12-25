import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// ==========================================
// 1. КОНФИГУРАЦИЯ ВАШИХ 3 МАШИН
// ==========================================
const CARS_LIST = [
    { name: 'Gentra', path: 'models/gentra/scene.gltf', rotY: Math.PI },
    { name: 'Cobalt', path: 'models/cobalt/scene.gltf', rotY: Math.PI },
    { name: 'Nexia 2', path: 'models/nexia 2/scene.gltf', rotY: Math.PI }
];
let currentCarIndex = 0;

// ==========================================
// 2. СЦЕНА, ОСВЕЩЕНИЕ И ОТРАЖЕНИЯ
// ==========================================
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xdbe9f4);
scene.fog = new THREE.FogExp2(0xdbe9f4, 0.006);

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 600);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
document.body.appendChild(renderer.domElement);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const sun = new THREE.DirectionalLight(0xfff5e4, 2.3);
sun.position.set(35, 55, 25);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
const sb = 50;
sun.shadow.camera.left = -sb;
sun.shadow.camera.right = sb;
sun.shadow.camera.top = sb;
sun.shadow.camera.bottom = -sb;
sun.shadow.bias = -0.0005;
scene.add(sun);
scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 0.8));

// ==========================================
// 3. АСФАЛЬТ И РАЗМЕТКА
// ==========================================
function createAsphalt() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#26282a';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 30000; i++) {
        const v = 30 + Math.random() * 25;
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(40, 40);

    const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(300, 300),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, metalness: 0.1 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
}
createAsphalt();

// ==========================================
// 4. ЗАГРУЗКА МОДЕЛЕЙ GENTRA / COBALT / NEXIA 2
// ==========================================
const car = new THREE.Group();
scene.add(car);

const carModelContainer = new THREE.Group();
car.add(carModelContainer);

const colliderMesh = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.2, 4.4));
colliderMesh.position.y = 0.8;
colliderMesh.visible = false;
car.add(colliderMesh);

const gltfLoader = new GLTFLoader();
const carSwitchBtn = document.getElementById('car-switch-btn');

function loadCarModel(index) {
    const carData = CARS_LIST[index];
    carSwitchBtn.textContent = `🚗 Загрузка ${carData.name}...`;
    carModelContainer.clear();

    gltfLoader.load(
        encodeURI(carData.path),
        (gltf) => {
            const model = gltf.scene;

            const box = new THREE.Box3().setFromObject(model);
            const size = box.getSize(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.z);
            const scaleFactor = 4.4 / maxDim;
            model.scale.setScalar(scaleFactor);

            model.rotation.y = carData.rotY;

            const scaledBox = new THREE.Box3().setFromObject(model);
            const center = scaledBox.getCenter(new THREE.Vector3());
            model.position.x = -center.x;
            model.position.z = -center.z;
            model.position.y = -scaledBox.min.y;

            model.traverse((node) => {
                if (node.isMesh) {
                    node.castShadow = true;
                    node.receiveShadow = true;
                    if (node.material) node.material.envMapIntensity = 1.4;
                }
            });

            carModelContainer.add(model);
            carSwitchBtn.textContent = `🚗 Авто: ${carData.name}`;
        },
        undefined,
        (err) => {
            console.error(`Ошибка загрузки ${carData.path}:`, err);
            carSwitchBtn.textContent = `❌ Ошибка: ${carData.name}`;
        }
    );
}

loadCarModel(currentCarIndex);

carSwitchBtn.addEventListener('click', () => {
    currentCarIndex = (currentCarIndex + 1) % CARS_LIST.length;
    loadCarModel(currentCarIndex);
});

// ==========================================
// 5. ПРЕПЯТСТВИЯ И ПАРКОВОЧНОЕ МЕСТО
// ==========================================
const obstacles = [];
function createObstacle(w, h, d, x, z, color = 0x7f8c8d) {
    const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshStandardMaterial({ color, roughness: 0.7 })
    );
    mesh.position.set(x, h / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    obstacles.push(new THREE.Box3().setFromObject(mesh));
}

const targetPos = new THREE.Vector3(6, 0.02, -18);
const parkingZone = new THREE.Mesh(
    new THREE.PlaneGeometry(3.0, 5.4),
    new THREE.MeshBasicMaterial({ color: 0x2ecc71, transparent: true, opacity: 0.4 })
);
parkingZone.rotation.x = -Math.PI / 2;
parkingZone.position.copy(targetPos);
scene.add(parkingZone);

createObstacle(2.0, 1.4, 4.5, 2.5, -18, 0x1c2833);
createObstacle(2.0, 1.4, 4.5, 9.5, -18, 0x566573);
createObstacle(18, 0.4, 0.6, 6, -21.5, 0xbdc3c7);

// ==========================================
// 6. СЕНСОРНОЕ УПРАВЛЕНИЕ И КАМЕРА
// ==========================================
const state = {
    steer: 0,
    isSteering: false,
    gas: false,
    brake: false,
    gear: 1,
    velocity: 0,
    camMode: 0,
    camOrbitAngle: 0,
    gameOver: false
};

const wheelEl = document.getElementById('steering-wheel');
function updateWheel(e) {
    e.preventDefault();
    const touch = e.touches ? e.touches[0] : e;
    const rect = wheelEl.getBoundingClientRect();
    const angle = Math.atan2(touch.clientY - (rect.top + rect.height / 2), touch.clientX - (rect.left + rect.width / 2));
    let deg = (angle * 180 / Math.PI) + 90;
    if (deg > 180) deg -= 360;
    deg = Math.max(-135, Math.min(135, deg));
    state.steer = -deg / 135;
    wheelEl.style.transform = `rotate(${deg}deg)`;
}
wheelEl.addEventListener('touchstart', (e) => { state.isSteering = true; updateWheel(e); });
wheelEl.addEventListener('touchmove', (e) => { if (state.isSteering) updateWheel(e); });
wheelEl.addEventListener('touchend', () => { state.isSteering = false; });

function bindButton(id, prop) {
    const el = document.getElementById(id);
    el.addEventListener('touchstart', (e) => { e.preventDefault(); state[prop] = true; el.classList.add('pressed'); });
    el.addEventListener('touchend', (e) => { e.preventDefault(); state[prop] = false; el.classList.remove('pressed'); });
    el.addEventListener('mousedown', () => { state[prop] = true; el.classList.add('pressed'); });
    el.addEventListener('mouseup', () => { state[prop] = false; el.classList.remove('pressed'); });
}
bindButton('gas-pedal', 'gas');
bindButton('brake-pedal', 'brake');

const gearD = document.getElementById('gear-d');
const gearR = document.getElementById('gear-r');
gearD.addEventListener('click', () => { state.gear = 1; gearD.className = 'gear active-d'; gearR.className = 'gear'; });
gearR.addEventListener('click', () => { state.gear = -1; gearR.className = 'gear active-r'; gearD.className = 'gear'; });

document.getElementById('cam-btn').addEventListener('click', () => {
    state.camMode = (state.camMode + 1) % 3;
    state.camOrbitAngle = 0;
});

let lastTouchX = null;
renderer.domElement.addEventListener('touchmove', (e) => {
    if (e.touches.length === 1 && state.camMode === 0) {
        const x = e.touches[0].clientX;
        if (lastTouchX !== null) state.camOrbitAngle -= (x - lastTouchX) * 0.008;
        lastTouchX = x;
    }
});
renderer.domElement.addEventListener('touchend', () => { lastTouchX = null; });

// ==========================================
// 7. ФИЗИКА И ИГРОВОЙ ЦИКЛ
// ==========================================
function endGame(title, desc, isWin) {
    state.gameOver = true;
    const overlay = document.getElementById('overlay');
    const titleEl = document.getElementById('overlay-title');
    titleEl.textContent = title;
    titleEl.style.color = isWin ? '#2ecc71' : '#e74c3c';
    document.getElementById('overlay-desc').textContent = desc;
    overlay.style.display = 'flex';
}

function animate() {
    requestAnimationFrame(animate);
    if (state.gameOver) return;

    if (!state.isSteering && Math.abs(state.steer) > 0.01) {
        state.steer *= 0.88;
        wheelEl.style.transform = `rotate(${-state.steer * 135}deg)`;
    }

    if (state.gas) state.velocity += 0.008 * state.gear;
    if (state.brake) state.velocity *= 0.82;
    state.velocity *= 0.975;
    state.velocity = Math.max(-0.22, Math.min(0.32, state.velocity));

    const wheelBase = 2.7;
    const wheelAngle = state.steer * 0.55;
    if (Math.abs(state.velocity) > 0.001) {
        const angularVel = (state.velocity / wheelBase) * Math.tan(wheelAngle);
        car.rotation.y += angularVel;
        car.position.x -= Math.sin(car.rotation.y) * state.velocity;
        car.position.z -= Math.cos(car.rotation.y) * state.velocity;
    }
document.getElementById('speed-val').textContent = Math.round(Math.abs(state.velocity) * 180);
if (state.camMode === 0) {
const offset = new THREE.Vector3(
Math.sin(state.camOrbitAngle) * 7.5,
3.6,
Math.cos(state.camOrbitAngle) * 7.5
).applyAxisAngle(new THREE.Vector3(0, 1, 0), car.rotation.y);
camera.position.lerp(car.position.clone().add(offset), 0.15);
camera.lookAt(car.position.x, car.position.y + 1.1, car.position.z);
} else if (state.camMode === 1) {
const hood = new THREE.Vector3(0, 1.45, -0.3).applyMatrix4(car.matrixWorld);
const target = new THREE.Vector3(0, 1.3, -10).applyMatrix4(car.matrixWorld);
camera.position.copy(hood);
camera.lookAt(target);
} else {
camera.position.set(car.position.x, 13, car.position.z + 2);
camera.lookAt(car.position);
}
const carBox = new THREE.Box3().setFromObject(colliderMesh);
for (const obs of obstacles) {
if (carBox.intersectsBox(obs)) {
endGame('АВАРИЯ! 💥', 'Вы задели препятствие или соседнее авто.', false);
return;
}
}
const dist = car.position.distanceTo(targetPos);
const angleDiff = Math.abs(Math.sin(car.rotation.y));
if (dist < 0.7 && angleDiff < 0.15 && Math.abs(state.velocity) < 0.005) {
endGame('ОТЛИЧНАЯ ПАРКОВКА! 🇺🇿', 'Уровень пройден!', true);
}
renderer.render(scene, camera);
}
window.addEventListener('resize', () => {
camera.aspect = window.innerWidth / window.innerHeight;
camera.updateProjectionMatrix();
renderer.setSize(window.innerWidth, window.innerHeight);
});
animate();
