import * as THREE from "three";

/**
 * Find the closest perspective camera that still contains the silhouette.
 * A long tail or a swept wing can span the whole frame in one view and
 * disappear behind the torso in another. A bounding box overestimates that
 * span, especially on a diagonal. Only run this for presets and resize.
 */
export function fitModelView(
  object: THREE.Object3D,
  camera: THREE.PerspectiveCamera,
  target: THREE.Vector3,
  coverage = 0.9,
) {
  const halfY = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * coverage;
  const halfX = halfY * camera.aspect;
  let left = Infinity, bottom = Infinity, right = -Infinity, top = -Infinity;
  const toView = new THREE.Matrix4().makeRotationFromQuaternion(camera.quaternion).transpose();
  const matrix = new THREE.Matrix4();
  const vertex = new THREE.Vector3();
  object.updateWorldMatrix(true, true);
  object.traverseVisible((mesh) => {
    if (!(mesh instanceof THREE.Mesh)) return;
    const positions = mesh.geometry.getAttribute("position");
    matrix.multiplyMatrices(toView, mesh.matrixWorld);
    for (let i = 0; i < positions.count; i++) {
      const { x, y, z } = vertex.fromBufferAttribute(positions, i).applyMatrix4(matrix);
      // For each axis we need |x - targetX| <= (distance - z) * halfX.
      left = Math.min(left, x - z * halfX);
      right = Math.max(right, x + z * halfX);
      bottom = Math.min(bottom, y - z * halfY);
      top = Math.max(top, y + z * halfY);
    }
  });
  const distance = Math.max((right - left) / (2 * halfX), (top - bottom) / (2 * halfY));
  if (!Number.isFinite(distance) || distance <= 0) throw new Error("Invalid model bounds");
  target.set((right + left) / 2, (top + bottom) / 2, 0).applyQuaternion(camera.quaternion);
  camera.position.set(0, 0, distance).applyQuaternion(camera.quaternion).add(target);
  return distance;
}

/** Fit a full turn about world Y once, at the camera's current elevation. */
export function fitModelOrbit(
  object: THREE.Object3D,
  camera: THREE.PerspectiveCamera,
  target: THREE.Vector3,
  coverage = 0.9,
): number {
  const direction = camera.position.clone().sub(target).normalize();
  if (!direction.lengthSq()) throw new Error("Invalid orbit direction");
  const s = direction.y;
  const c = Math.hypot(direction.x, direction.z);
  const invY = camera.zoom / (coverage * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  const invX = invY / camera.aspect;
  // For any yaw t, a point at radius r and height y has camera coordinates
  // (r sin t, c y - s r cos t, s y + c r cos t) before moving back.
  // Maximize z + |x| invX and z ± y invY analytically over that circle.
  const horizontal = Math.hypot(c, invX);
  const upper = Math.abs(c - s * invY);
  const lower = Math.abs(c + s * invY);
  const vertex = new THREE.Vector3();
  let distance = -Infinity;
  object.updateWorldMatrix(true, true);
  object.traverseVisible((mesh) => {
    if (!(mesh instanceof THREE.Mesh)) return;
    const positions = mesh.geometry.getAttribute("position");
    if (!positions) return;
    for (let i = 0; i < positions.count; i++) {
      const { x, y, z } = vertex.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
      const radius = Math.sqrt(x * x + z * z);
      const height = c * y * invY;
      distance = Math.max(distance, s * y + Math.max(
        radius * horizontal,
        radius * upper + height,
        radius * lower - height,
      ));
    }
  });
  if (!Number.isFinite(distance) || distance <= 0) throw new Error("Invalid model bounds");
  target.set(0, 0, 0);
  camera.position.copy(direction).multiplyScalar(distance);
  // Explicit yaw and pitch also handle a straight-down camera, where
  // lookAt would tilt the view slightly to avoid a parallel up vector.
  camera.rotation.set(-Math.atan2(s, c), Math.atan2(direction.x, direction.z), 0, "YXZ");
  return distance;
}
