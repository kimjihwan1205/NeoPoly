import assert from "node:assert/strict";
import { test } from "node:test";
import * as THREE from "three";
import { fitModelOrbit, fitModelView } from "./modelFraming";

test("넓은 날개와 긴 꼬리가 정면, 사선, 측면, 윗면에서 모두 화면 안에 들어온다", () => {
  const model = new THREE.Group();
  const shape = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-3.2, 0.1, -0.1), new THREE.Vector3(3.2, 0.1, -0.1),
    new THREE.Vector3(0, -0.92, -2.67), new THREE.Vector3(0, 1.29, 2.4),
  ]);
  const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial());
  mesh.position.set(0.3, 0.45, -0.2);
  model.scale.setScalar(0.6);
  model.add(mesh);
  const target = new THREE.Vector3();
  for (const aspect of [0.62, 1, 1.9, 2.8]) {
    for (const direction of [[0, 0, 1], [0.6, 0.25, 0.71], [1, 0, 0], [0, 1, 0.001]]) {
      for (const fov of [2.5, 29]) {
        const camera = new THREE.PerspectiveCamera(fov, aspect, 0.01, 500);
        camera.position.fromArray(direction);
        camera.lookAt(0, 0, 0);
        fitModelView(model, camera, target);
        camera.updateMatrixWorld();
        const coords = Array.from({ length: 4 }, (_, index) =>
          new THREE.Vector3().fromBufferAttribute(shape.attributes.position, index)
            .applyMatrix4(mesh.matrixWorld).project(camera)
        );
        const max = Math.max(...coords.flatMap(({ x, y }) => [Math.abs(x), Math.abs(y)]));
        assert.ok(Math.abs(max - 0.9) < 1e-6);
        assert.ok(coords.every(({ z }) => Math.abs(z) < 1));
      }
    }
  }
  shape.dispose();
  mesh.material.dispose();
});

test("자동 회전은 한 번의 거리 계산으로 모든 수평 각도에서 날개와 꼬리까지 맞춘다", () => {
  const model = new THREE.Group();
  const points = [
    new THREE.Vector3(-3.3, 0.3, 0.5), new THREE.Vector3(2.9, -0.11, -0.1),
    new THREE.Vector3(0.15, -1.3, -2.45), new THREE.Vector3(0.27, 0.94, 2.47),
  ];
  const mesh = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints(points), new THREE.MeshBasicMaterial());
  mesh.position.set(0.17, -0.1, 0.19);
  mesh.rotation.set(-0.15, 0.34, 0.19);
  model.scale.set(0.67, 0.75, 0.63);
  model.add(mesh);
  const hidden = mesh.clone();
  hidden.scale.setScalar(100);
  hidden.visible = false;
  model.add(hidden);
  const axis = new THREE.Vector3(0, 1, 0);
  const projected = new THREE.Vector3();
  for (const aspect of [0.58, 1, 2.7]) {
    for (const pitch of [0, 32, -48, 89.94, 90, -90]) {
      for (const fov of [2.5, 35]) {
        const camera = new THREE.PerspectiveCamera(fov, aspect, 0.01, 500);
        camera.zoom = 1.12;
        camera.updateProjectionMatrix();
        const target = new THREE.Vector3(0.26, -0.38, 0.61);
        const direction = new THREE.Vector3(0, 0, 1)
          .applyAxisAngle(new THREE.Vector3(1, 0, 0), -THREE.MathUtils.degToRad(pitch))
          .applyAxisAngle(axis, 0.69);
        camera.position.copy(direction).multiplyScalar(9).add(target);
        camera.lookAt(target);
        const coverage = fov === 35 ? 0.82 : 0.9;
        const distance = fitModelOrbit(model, camera, target, coverage);
        assert.deepEqual(target.toArray(), [0, 0, 0]);
        assert.ok(camera.position.distanceTo(direction.clone().multiplyScalar(distance)) < 1e-9);
        camera.updateMatrixWorld();
        // Turning the world about Y is equivalent to orbiting the camera.
        // Check the full turn, including the headings between presets.
        let maximum = 0;
        for (let yaw = 0; yaw < 360; yaw += 0.5) {
          for (const point of points) {
            projected.copy(point).applyMatrix4(mesh.matrixWorld)
              .applyAxisAngle(axis, THREE.MathUtils.degToRad(yaw)).project(camera);
            maximum = Math.max(maximum, Math.abs(projected.x), Math.abs(projected.y));
            assert.ok(Math.abs(projected.z) < 1);
          }
        }
        assert.ok(maximum <= coverage + 1e-6);
        assert.ok(maximum > coverage - 0.00002);
      }
    }
  }
  mesh.geometry.dispose();
  mesh.material.dispose();
});

test("정확한 윗면에서는 각 정점의 반경과 높이를 함께 고려한다", () => {
  const mesh = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(3, -1, 4), new THREE.Vector3(0, 2, 1),
  ]), new THREE.MeshBasicMaterial());
  const camera = new THREE.PerspectiveCamera(90, 2, 0.01, 100);
  camera.position.set(0, 1, 0);
  const distance = fitModelOrbit(mesh, camera, new THREE.Vector3());
  assert.ok(Math.abs(distance - (5 / 0.9 - 1)) < 1e-9);
  camera.updateMatrixWorld();
  assert.ok(new THREE.Vector3(0, -1, 0).distanceTo(camera.getWorldDirection(new THREE.Vector3())) < 1e-9);
  mesh.geometry.dispose();
  mesh.material.dispose();
});
