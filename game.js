import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// ==========================================
// 1. ТВОИ ПАПКИ С МОДЕЛЯМИ МАШИН
// ==========================================
const CARS = [
  { name: 'Cobalt',  file: './cobalt/scene.gltf', maxSpeed: 1.15, color: 0xffffff, rotationY: 0 },
  { name: 'Gentra',  file: './gentra/scene.gltf', maxSpeed: 1.20, color: 0x111111, rotationY: 0 },
  { name: 'Nexia 2', file: './nexia2/scene.gltf', maxSpeed: 1.05, color: 0xcccccc, rotationY: 0 }
];

// Координаты центра Ташкента (Сквер Амира Темура)
const CENTER_LAT = 41.3111;
const CENTER_LON = 69.2797;
const RADIUS_METERS = 700;

let selectedCar = CARS[0];
let isPlaying = false;

// ==========================================
// 2. СЦЕНА, КАМЕРА И ОСВЕЩЕНИЕ
// ==========================================
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 100, 650);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1500);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xffffff, 0x555555, 1.4));
const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
dirLight.position.set(100, 200, 100);
dirLight.castShadow = true;
scene.add(dirLight);

// Земля города
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(5000, 5000),
  new THREE.MeshStandardMaterial({ color: 0x4b5d46 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.05;
scene.add(ground);

// ==========================================
// 3. ЗАГРУЗКА КАРТЫ ТАШКЕНТА (OPENSTREETMAP)
// ==========================================
function latLonToMeters(lat, lon) {
  const x = (lon - CENTER_LON) * 111320 * Math.cos(CENTER_LAT * Math.PI / 180);
  const z = -(lat - CENTER_LAT) * 110540;
  return { x, z };
}

async function loadTashkentMap() {
  const loadingEl = document.getElementById('loading');
  const query = `
    [out:json][timeout:25];
    (
      way["building"](around:${RADIUS_METERS},${CENTER_LAT},${CENTER_LON});
      way["highway"](around:${RADIUS_METERS},${CENTER_LAT},${CENTER_LON});
    );
    out body;
    >;
    out skel qt;
  `;

  try {
    const response = await fetch('https://overpass-api.de', {
      method: 'POST',
      body: query
    });
    const data = await response.json();

    const nodes = {};
    data.elements.forEach(el => {
      if (el.type === 'node') nodes[el.id] = { lat: el.lat, lon: el.lon };
    });

    const buildingMat = new THREE.MeshStandardMaterial({ color: 0xd9d2c5, roughness: 0.8 });
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x2b2b2b, roughness: 0.9 });

    data.elements.forEach(el => {
      if (el.type !== 'way' || !el.nodes) return;

      const points = el.nodes
        .map(id => nodes[id])
        .filter(Boolean)
        .map(n => latLonToMeters(n.lat, n.lon));

      if (points.length < 2) return;

      // Здания
      if (el.tags && el.tags.building && points.length >= 3) {
        const shape = new THREE.Shape();
        shape.moveTo(points[0].x, -points[0].z);
        for (let i = 1; i < points.length; i++) {
          shape.lineTo(points[i].x, -points[i].z);
        }

        const levels = parseInt(el.tags['building:levels']) || Math.floor(Math.random() * 5 + 3);
        const height = levels * 3.5;

        const geo = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
        geo.rotateX(-Math.PI / 2);

        const mesh = new THREE.Mesh(geo, buildingMat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        scene.add(mesh);
      }

      // Дороги
      if (el.tags && el.tags.highway) {
        const roadWidth = ['primary', 'secondary', 'trunk'].includes(el.tags.highway) ? 14 : 8;
        for (let i = 0; i < points.length - 1; i++) {
          const p1 = points[i];
          const p2 = points[i + 1];
          const dx = p2.x - p1.x;
          const dz = p2.z - p1.z;
          const length = Math.hypot(dx, dz);
          if (length < 0.5) continue;

          const roadSeg = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth, length), roadMat);
          roadSeg.rotation.x = -Math.PI / 2;
          roadSeg.rotation.z = -Math.atan2(dx, dz);
          roadSeg.position.set((p1.x + p2.x) / 2, 0.02, (p1.z + p2.z) / 2);
          scene.add(roadSeg);
        }
      }
    });

    loadingEl.textContent = 'Ташкент загружен!';
    setTimeout(() => loadingEl.style.display = 'none', 2500);
  } catch (err) {
    console.error('Ошибка загрузки OSM:', err);
    loadingEl.textContent = 'Карта не загрузилась (проверь сеть)';
  }
}

loadTashkentMap();

// ==========================================
// 4. ГАРАЖ И ЗАГРУЗКА ТВОИХ МОДЕЛЕЙ
// ==========================================
const carContainer = new THREE.Group();
scene.add(carContainer);
const loader = new GLTFLoader();

function loadCarModel(carData) {
  while (carContainer.children.length > 0) {
    carContainer.remove(carContainer.children[0]);
  }

  const fallback = new THREE.Mesh(
    new THREE.BoxGeometry(2, 1.1, 4.2),
    new THREE.MeshStandardMaterial({ color: carData.color })
  );
  fallback.position.y = 0.55;
  carContainer.add(fallback);

  loader.load(
    carData.file,
    (gltf) => {
      carContainer.remove(fallback);
      const model = gltf.scene;

      // Авто-масштаб под длину машины ~4.4 метра
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z);
      if (maxDim > 0) {
        model.scale.setScalar(4.4 / maxDim);
      }

      // Выравнивание по центру и постановка колёс ровно на дорогу (y = 0)
      const scaledBox = new THREE.Box3().setFromObject(model);
      const center = scaledBox.getCenter(new THREE.Vector3());
      model.position.x -= center.x;
      model.position.z -= center.z;
      model.position.y -= scaledBox.min.y;
      model.rotation.y = carData.rotationY;

      model.traverse((node) => {
        if (node.isMesh) {
          node.castShadow = true;
          node.receiveShadow = true;
        }
      });

      carContainer.add(model);
    },
    undefined,
    (err) => console.error(`Ошибка загрузки ${carData.file}:`, err)
  );
}

// Генерация кнопок выбора машин
const carListEl = document.getElementById('car-list');
CARS.forEach((car, index) => {
  const btn = document.createElement('button');
  btn.className = 'car-btn' + (index === 0 ? ' active' : '');
  btn.textContent = car.name;
  btn.onclick = () => {
    document.querySelectorAll('.car-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedCar = car;
    loadCarModel(car);
  };
  carListEl.appendChild(btn);
});

loadCarModel(selectedCar);

// Кнопки интерфейса
const menuEl = document.getElementById('menu');
const hudEl = document.getElementById('hud');
const controlsEl = document.getElementById('controls');
const speedValEl = document.getElementById('speed-val');

document.getElementById('play-btn').onclick = () => {
  menuEl.style.display = 'none';
  hudEl.style.display = 'flex';
  controlsEl.style.display = 'flex';
  isPlaying = true;
};

document.getElementById('garage-btn').onclick = () => {
  isPlaying = false;
  speed = 0;
  menuEl.style.display = 'flex';
  hudEl.style.display = 'none';
  controlsEl.style.display = 'none';
};

// ==========================================
// 5. УПРАВЛЕНИЕ И ФИЗИКА ДВИЖЕНИЯ
// ==========================================
const keys = { up: false, down: false, left: false, right: false };

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'w', 'W', 'ц', 'Ц'].includes(e.key)) keys.up = true;
  if (['ArrowDown', 's', 'S', 'ы', 'Ы'].includes(e.key)) keys.down = true;
  if (['ArrowLeft', 'a', 'A', 'ф', 'Ф'].includes(e.key)) keys.left = true;
  if (['ArrowRight', 'd', 'D', 'в', 'В'].includes(e.key)) keys.right = true;
});

window.addEventListener('keyup', (e) => {
  if (['ArrowUp', 'w', 'W', 'ц', 'Ц'].includes(e.key)) keys.up = false;
  if (['ArrowDown', 's', 'S', 'ы', 'Ы'].includes(e.key)) keys.down = false;
  if (['ArrowLeft', 'a', 'A', 'ф', 'Ф'].includes(e.key)) keys.left = false;
  if (['ArrowRight', 'd', 'D', 'в', 'В'].includes(e.key)) keys.right = false;
});

const bindTouch = (id, key) => {
  const btn = document.getElementById(id);
  btn.addEventListener('touchstart', (e) => { e.preventDefault(); keys[key] = true; });
  btn.addEventListener('touchend', (e) => { e.preventDefault(); keys[key] = false; });
};
bindTouch('up', 'up');
bindTouch('down', 'down');
bindTouch('left', 'left');
bindTouch('right', 'right');

let speed = 0;
const acceleration = 0.018;
const friction = 0.98;
const turnSpeed = 0.035;

function animate() {
  requestAnimationFrame(animate);

  if (isPlaying) {
    if (keys.up) speed += acceleration;
    if (keys.down) speed -= acceleration;
    speed *= friction;
    speed = Math.max(-selectedCar.maxSpeed / 2, Math.min(selectedCar.maxSpeed, speed));

    if (Math.abs(speed) > 0.01) {
      const dir = speed > 0 ? 1 : -1;
      if (keys.left) carContainer.rotation.y += turnSpeed * dir;
      if (keys.right) carContainer.rotation.y -= turnSpeed * dir;
    }

    carContainer.position.x -= Math.sin(carContainer.rotation.y) * speed;
    carContainer.position.z -= Math.cos(carContainer.rotation.y) * speed;

    speedValEl.textContent = Math.round(Math.abs(speed) * 140);

    // Плавная камера за машиной
    const cameraOffset = new THREE.Vector3(0, 4.2, 9.5);
    cameraOffset.applyMatrix4(carContainer.matrixWorld);
    camera.position.lerp(cameraOffset, 0.12);
    camera.lookAt(carContainer.position.x, carContainer.position.y + 1.4, carContainer.position.z);
  } else {
// Вращение камеры в гараже
const time = Date.now() * 0.0005;
camera.position.x = carContainer.position.x + Math.sin(time) * 7.5;
camera.position.z = carContainer.position.z + Math.cos(time) * 7.5;
camera.position.y = carContainer.position.y + 3;
camera.lookAt(carContainer.position.x, carContainer.position.y + 1, carContainer.position.z);
}
renderer.render(scene, camera);
}
window.addEventListener('resize', () => {
camera.aspect = window.innerWidth / window.innerHeight;
camera.updateProjectionMatrix();
renderer.setSize(window.innerWidth, window.innerHeight);
});
animate();
