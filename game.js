import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// 1. Сцена, камера и рендер
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 50, 300);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

// 2. Свет
const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 1.2);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
dirLight.position.set(50, 100, 50);
dirLight.castShadow = true;
scene.add(dirLight);

// 3. Земля и дорога
const groundGeo = new THREE.PlaneGeometry(2000, 2000);
const groundMat = new THREE.MeshStandardMaterial({ color: 0x3a3a3a });
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Сетка для ощущения скорости
const grid = new THREE.GridHelper(2000, 200, 0x555555, 0x444444);
scene.add(grid);

// 4. Контейнер для машины
const carContainer = new THREE.Group();
scene.add(carContainer);

// Заглушка (куб), пока грузится модель или если файла car.glb ещё нет
const placeholder = new THREE.Mesh(
  new THREE.BoxGeometry(2, 1, 4),
  new THREE.MeshStandardMaterial({ color: 0xff3333 })
);
placeholder.position.y = 0.5;
carContainer.add(placeholder);

// Загрузка твоей 3D-модели машины (укажи свой путь к .glb файлу)
const loader = new GLTFLoader();
loader.load(
  './car.glb', 
  (gltf) => {
    carContainer.remove(placeholder); // убираем заглушку
    const model = gltf.scene;
    model.traverse((node) => {
      if (node.isMesh) node.castShadow = true;
    });
    // При необходимости поправь масштаб и поворот модели:
    // model.scale.set(1, 1, 1);
    // model.rotation.y = Math.PI; 
    carContainer.add(model);
  },
  undefined,
  (err) => console.log('Модель car.glb не найдена, используется заглушка:', err)
);

// 5. Управление (клавиатура + сенсорные кнопки)
const keys = { up: false, down: false, left: false, right: false };

window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'ц') keys.up = true;
  if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'ы') keys.down = true;
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'ф') keys.left = true;
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'в') keys.right = true;
});

window.addEventListener('keyup', (e) => {
  if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'ц') keys.up = false;
  if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'ы') keys.down = false;
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'ф') keys.left = false;
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'в') keys.right = false;
});

// Привязка сенсорных кнопок для iPhone
const bindTouch = (id, key) => {
  const btn = document.getElementById(id);
  btn.addEventListener('touchstart', (e) => { e.preventDefault(); keys[key] = true; });
  btn.addEventListener('touchend', (e) => { e.preventDefault(); keys[key] = false; });
};
bindTouch('up', 'up');
bindTouch('down', 'down');
bindTouch('left', 'left');
bindTouch('right', 'right');

// 6. Физика движения и игровой цикл
let speed = 0;
const maxSpeed = 0.8;
const acceleration = 0.015;
const friction = 0.98;
const turnSpeed = 0.035;

function animate() {
  requestAnimationFrame(animate);

  // Разгон и торможение
  if (keys.up) speed += acceleration;
  if (keys.down) speed -= acceleration;
  speed *= friction;
  speed = Math.max(-maxSpeed / 2, Math.min(maxSpeed, speed));

  // Поворот работает только когда машина едет
  if (Math.abs(speed) > 0.01) {
    const dir = speed > 0 ? 1 : -1;
    if (keys.left) carContainer.rotation.y += turnSpeed * dir;
    if (keys.right) carContainer.rotation.y -= turnSpeed * dir;
  }

  // Движение вперёд по направлению машины
  carContainer.position.x -= Math.sin(carContainer.rotation.y) * speed;
  carContainer.position.z -= Math.cos(carContainer.rotation.y) * speed;

  // Плавная камера позади машины
  const cameraOffset = new THREE.Vector3(0, 4, 9);
  cameraOffset.applyMatrix4(carContainer.matrixWorld);
  camera.position.lerp(cameraOffset, 0.1);
  camera.lookAt(carContainer.position.x, carContainer.position.y + 1.5, carContainer.position.z);

  renderer.render(scene, camera);
}

// Адаптация под поворот экрана телефона
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();
