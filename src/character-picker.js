import * as THREE from 'three';
import { Avatar } from './avatar.js';
import { CHARACTERS, getCharacter } from './characters.js';

const dialog = document.getElementById('character-picker');
const form = dialog.querySelector('form');
const options = document.getElementById('character-options');
options.innerHTML = CHARACTERS.map(({ id, name, detail, accent }) => `
  <label class="character-option" style="--character-accent: ${accent}">
    <input type="radio" name="character" value="${id}">
    <span class="character-card">
      <canvas data-character="${id}" width="240" height="280" aria-hidden="true"></canvas>
      <strong>${name}</strong>
      <span>${detail}</span>
    </span>
  </label>
`).join('');

function renderPortraits() {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(240, 280, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#e9f4ff', '#7b8294', 2));
  const key = new THREE.DirectionalLight('#fff0dd', 2.4);
  key.position.set(-2, 4, -3);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#8bbdff', 1.6);
  rim.position.set(1, 2, 3);
  scene.add(rim);
  const camera = new THREE.PerspectiveCamera(29, 240 / 280, 0.1, 20);
  camera.position.set(2.15, 1.85, -4.25);
  camera.lookAt(0, 0.95, 0);

  try {
    for (const { id, name, accent } of CHARACTERS) {
      const avatar = new Avatar(accent, name, id);
      avatar.tag.visible = false;
      avatar.gunPivot.visible = false;
      scene.add(avatar.root);
      try {
        renderer.render(scene, camera);
        options.querySelector(`[data-character="${id}"]`).getContext('2d').drawImage(renderer.domElement, 0, 0);
      } finally {
        avatar.dispose(scene);
      }
    }
  } finally {
    renderer.dispose();
    renderer.forceContextLoss();
  }
}

let portraitsReady = false;
export function chooseCharacter(previous) {
  if (!portraitsReady) {
    try {
      renderPortraits();
      portraitsReady = true;
    } catch (error) {
      console.warn('Character previews unavailable', error);
    }
    dialog.classList.toggle('portraits-ready', portraitsReady);
  }
  const selected = form.elements.character;
  selected.value = getCharacter(previous).id;
  dialog.showModal();
  form.querySelector(':checked').focus();

  return new Promise(resolve => {
    const finish = (character) => {
      form.onsubmit = null;
      dialog.oncancel = null;
      document.getElementById('character-back').onclick = null;
      dialog.close();
      resolve(character);
    };
    form.onsubmit = (event) => {
      event.preventDefault();
      finish(selected.value);
    };
    dialog.oncancel = (event) => {
      event.preventDefault();
      finish(null);
    };
    document.getElementById('character-back').onclick = () => finish(null);
  });
}
