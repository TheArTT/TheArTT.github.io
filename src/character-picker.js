import * as THREE from 'three';
import { Avatar } from './avatar.js';
import { CHARACTERS, getCharacter } from './characters.js';
import { loadCharacterModels } from './character-models.js';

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
      if (avatar.gunPivot) avatar.gunPivot.visible = false;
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
let portraitsPromise = null;
function preparePortraits() {
  if (portraitsReady) return Promise.resolve(true);
  if (!portraitsPromise) {
    portraitsPromise = (async () => {
      let modelsLoaded = true;
      try { await loadCharacterModels(); }
      catch (error) { modelsLoaded = false; console.warn('Character models unavailable', error); }
      try {
        renderPortraits();
        portraitsReady = true;
        dialog.classList.add('portraits-ready');
      } catch (error) {
        console.warn('Character previews unavailable', error);
      }
      return modelsLoaded;
    })();
  }
  return portraitsPromise;
}

export function chooseCharacter(previous) {
  const selected = form.elements.character;
  selected.value = getCharacter(previous).id;
  const confirm = document.getElementById('character-confirm');
  const description = document.getElementById('character-description');
  confirm.disabled = !portraitsReady;
  description.textContent = portraitsReady
    ? 'Your character is visible to other players. All characters play the same.'
    : 'Loading operator models…';
  dialog.showModal();
  form.querySelector(':checked').focus();

  const choice = new Promise(resolve => {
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
  if (!portraitsReady) {
    preparePortraits().then(modelsLoaded => {
      if (!dialog.open) return;
      confirm.disabled = false;
      description.textContent = modelsLoaded
        ? 'Your character is visible to other players. All characters play the same.'
        : 'Some operator models could not load; previews use the standard characters.';
    });
  }
  return choice;
}
