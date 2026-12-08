import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const container = document.querySelector("#landscape");
const scene = new THREE.Scene();
scene.background = new THREE.Color("#fcfce7");
const camera = new THREE.PerspectiveCamera(55, 2, 0.1, 1000);
camera.position.set(30, 55, 90);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
const canvas = renderer.domElement;
container.appendChild(canvas);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 5, 0);
controls.enablePan = false;
controls.enableZoom = false;
controls.update();
controls.addEventListener("change", () => renderer.render(scene, camera));

const gridWidth = 400;
const gridDepth = 400;
const columns = 500;
const rows = 500;
const stride = columns + 1;
const vertexCount = stride * (rows + 1);
const xs = Float64Array.from({ length: stride }, (_, i) => gridWidth * (i / columns - 0.5));
const zs = Float64Array.from({ length: rows + 1 }, (_, i) => gridDepth * (i / rows - 0.5));
const positions = new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3);
const colours = new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3);
const palette = ["#879ba8", "#8fa681", "#d2b568", "#bd776e"].map(colour => new THREE.Color(colour));
let hills = [];
let animationFrame;

const indices = [];
for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
        const index = row * stride + column;
        positions.setXYZ(index, xs[column], 0, zs[row]);
        if (column < columns) indices.push(index, index + 1);
        if (row < rows) indices.push(index, index + stride);
    }
}

const geometry = new THREE.BufferGeometry();
geometry.setAttribute("position", positions.setUsage(THREE.DynamicDrawUsage));
geometry.setAttribute("color", colours.setUsage(THREE.DynamicDrawUsage));
geometry.setIndex(indices);
const material = new THREE.LineBasicMaterial({ vertexColors: true });
const grid = new THREE.LineSegments(geometry, material);
grid.frustumCulled = false; // The wireframe's vertical bounds change with its heights.
scene.add(grid);

//turns a peak into a hill with x, z coordinates, height, and width based on the peak's word and count. The terrain word is used if it exists, otherwise the normalized word is used. The height is scaled by the count of the peak.
function wordToHill(peak) {
    const word = peak.terrain_word ?? peak.normalized_word;
    let sum = 0;
    let weightedSum = 0;
    let hash = 0xcbf29ce484222325n;
    for (let i = 0; i < word.length; i++) {
        const code = word.charCodeAt(i);
        sum += code;
        weightedSum += code * (i + 1);
        hash = BigInt.asUintN(64, (hash ^ BigInt(code)) * 0x100000001b3n);
    }

    //preserve the original coordinates and give new words a finer range of positions.
    const x = peak.terrain_word ? weightedSum % 61 - 30 : Number(hash >> 32n) / 2 ** 32 * 60 - 30;
    const z = peak.terrain_word ? (sum * 7 + weightedSum * 3) % 61 - 30 :
        Number(hash & 0xffffffffn) / 2 ** 32 * 60 - 30;
    return {
        peak,
        x,
        z,
        height: (2 + (sum % 40) / 10) * peak.count,
        width: 2 + (weightedSum % 30) / 10,
    };
}

//calculate the heights of the terrain based on the hills. Each hill contributes a Gaussian bump to the heights of the terrain, with its height and width determined by the peak's count and word. The heights are calculated for each vertex in the grid.
function terrainHeights() {
    const heights = new Float32Array(vertexCount);
    for (const hill of hills) {
        // A Gaussian separates into an X and a Z factor, so each can be reused.
        const denominator = 2 * hill.width ** 2;
        const xFactors = xs.map(x => Math.exp(-((x - hill.x) ** 2) / denominator));
        for (let row = 0; row <= rows; row++) {
            const zFactor = hill.height * Math.exp(-((zs[row] - hill.z) ** 2) / denominator);
            for (let column = 0; column <= columns; column++) {
                heights[row * stride + column] += zFactor * xFactors[column];
            }
        }
    }
    return heights;
}

//update the terrain heights and colours based on the start and target heights, and the progress of the animation. The heights are interpolated between the start and target heights, and the colours are determined by the height of each vertex. The terrain is then rendered to the canvas.
function drawTerrain(start, target, progress) {
    for (let i = 0; i < vertexCount; i++) {
        const height = THREE.MathUtils.lerp(start[i], target[i], progress);
        const colour = palette[height < 2 ? 0 : height < 3.5 ? 1 : height < 5.5 ? 2 : 3];
        positions.setY(i, height);
        colours.setXYZ(i, colour.r, colour.g, colour.b);
    }
    positions.needsUpdate = true;
    colours.needsUpdate = true;
    renderer.render(scene, camera);
}

//build the terrain with the given peaks. Each peak is converted to a hill and the terrain heights are calculated and drawn.
export function buildTerrain(peaks) {
    hills = peaks.map(wordToHill);
    cancelAnimationFrame(animationFrame);
    const start = Float32Array.from({ length: vertexCount }, (_, i) => positions.getY(i));
    const target = terrainHeights();
    const startedAt = performance.now();

    function animate(now) {
        const progress = Math.min((now - startedAt) / 450, 1);
        drawTerrain(start, target, progress * progress * (3 - 2 * progress));
        if (progress < 1) animationFrame = requestAnimationFrame(animate);
    }

    animationFrame = requestAnimationFrame(animate);
}


function surfaceHeight(x, z) {
    const column = (x / gridWidth + 0.5) * columns;
    const row = (z / gridDepth + 0.5) * rows;
    const left = Math.floor(column);
    const top = Math.floor(row);
    const index = top * stride + left;
    const across = column - left;
    const near = THREE.MathUtils.lerp(positions.getY(index), positions.getY(index + 1), across);
    const far = THREE.MathUtils.lerp(positions.getY(index + stride), positions.getY(index + stride + 1), across);
    return THREE.MathUtils.lerp(near, far, row - top);
}

//centering of hills based on camera angle, returns closest peak to pointer. Passed to onPeakSelect 
function pickPeak(event) {
    const bounds = canvas.getBoundingClientRect();
    const point = new THREE.Vector3();
    let nearest = null;
    let distance = 22;

    for (const hill of hills) {
        point.set(hill.x, surfaceHeight(hill.x, hill.z), hill.z).project(camera);
        if (point.z < -1 || point.z > 1) continue;
        const x = bounds.left + (point.x + 1) * bounds.width / 2;
        const y = bounds.top + (1 - point.y) * bounds.height / 2;
        const offset = Math.hypot(event.clientX - x, event.clientY - y);
        if (offset < distance) {
            nearest = hill.peak;
            distance = offset;
        }
    }
    return nearest;
}
//picking a peak displays word and count 
export function onPeakSelect(callback) {
    let start;
    canvas.addEventListener("pointerdown", event => {
        if (event.isPrimary && event.button === 0) {
            start = { x: event.clientX, y: event.clientY, id: event.pointerId };
        }
    });
    canvas.addEventListener("pointermove", event => {
        if (start?.id === event.pointerId && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 5) {
            start = undefined;
        }
    });
    canvas.addEventListener("pointercancel", () => { start = undefined; });
    canvas.addEventListener("pointerup", event => {
        if (start?.id === event.pointerId) {
            start = undefined;
            callback(pickPeak(event));
        }
    });
}

function resizeGrid() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    renderer.render(scene, camera);
}

resizeGrid();
buildTerrain([]);
new ResizeObserver(resizeGrid).observe(container);
