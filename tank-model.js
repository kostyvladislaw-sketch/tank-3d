window.TankModel = (() => {
  const geometryCache = new Map();
  const materialCache = new Map();

  function boxGeometry(width, height, depth) {
    const key = `box:${width}:${height}:${depth}`;
    if (!geometryCache.has(key)) geometryCache.set(key, new THREE.BoxGeometry(width, height, depth));
    return geometryCache.get(key);
  }

  function cylinderGeometry(radiusTop, radiusBottom, height, segments) {
    const key = `cylinder:${radiusTop}:${radiusBottom}:${height}:${segments}`;
    if (!geometryCache.has(key)) geometryCache.set(key, new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments));
    return geometryCache.get(key);
  }

  function phongMaterial(color, shininess) {
    const key = `phong:${color}:${shininess}`;
    if (!materialCache.has(key)) {
      materialCache.set(key, new THREE.MeshPhongMaterial({ color, shininess, specular: 0x444444 }));
    }
    return materialCache.get(key);
  }

  function createTank(config) {
    const group = new THREE.Group();
    const hullMaterial = phongMaterial(config.color, 50);
    const darkMaterial = phongMaterial(0x1c1c1c, 20);
    const isLight = config.type === 'light';
    const isHeavy = config.type === 'heavy';
    const isPtSau = config.type === 'ptsau';

    const hullWidth = isHeavy ? 2.8 : isLight ? 2.0 : 2.4;
    const hullLength = isHeavy ? 4.0 : isLight ? 3.2 : 3.6;
    const hullHeight = isHeavy ? 0.9 : 0.7;
    const trackWidth = isHeavy ? 0.7 : isLight ? 0.45 : 0.55;
    const trackX = hullWidth / 2 + 0.25;
    const trackLength = hullLength + 0.5;

    const hull = new THREE.Mesh(boxGeometry(hullWidth, hullHeight, hullLength), hullMaterial);
    hull.position.y = 0.35 + hullHeight / 2;
    group.add(hull);

    const front = new THREE.Mesh(boxGeometry(hullWidth * 0.9, 0.45, 0.8), hullMaterial);
    front.position.set(0, hull.position.y + 0.25, hullLength / 2 - 0.2);
    front.rotation.x = -0.25;
    group.add(front);

    const wheelRadius = isHeavy ? 0.34 : isLight ? 0.24 : 0.28;
    const wheelOffset = hullLength * 0.36;
    const wheelZ = isLight ? [-wheelOffset, wheelOffset] : [-wheelOffset, 0, wheelOffset];

    [-1, 1].forEach((side) => {
      const track = new THREE.Mesh(boxGeometry(trackWidth, 0.65, trackLength), darkMaterial);
      track.position.set(side * trackX, 0.45, 0);
      group.add(track);

      wheelZ.forEach((z) => {
        const wheel = new THREE.Mesh(cylinderGeometry(wheelRadius, wheelRadius, trackWidth + 0.07, 10), darkMaterial);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(side * trackX, 0.45, z);
        group.add(wheel);
      });
    });

    const turret = new THREE.Group();
    turret.position.y = 1.05;
    group.add(turret);

    let muzzleZ;
    if (isPtSau) {
      const casemate = new THREE.Mesh(boxGeometry(1.8, 0.7, 2.2), hullMaterial);
      casemate.position.set(0, 0.25, -0.2);
      turret.add(casemate);

      const barrelLength = 4.2;
      const barrel = new THREE.Mesh(cylinderGeometry(0.08, 0.12, barrelLength, 8), darkMaterial);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.35, barrelLength / 2 + 0.5);
      turret.add(barrel);
      muzzleZ = barrelLength + 0.55;
    } else {
      const turretRadius = isHeavy ? 1.25 : isLight ? 0.8 : 1.0;
      const turretMesh = new THREE.Mesh(
        cylinderGeometry(turretRadius * 0.85, turretRadius, 0.55, isHeavy ? 16 : 12),
        hullMaterial
      );
      turretMesh.position.y = 0.25;
      turret.add(turretMesh);

      const barrelLength = isHeavy ? 3.2 : isLight ? 2.2 : 2.8;
      const barrel = new THREE.Mesh(
        cylinderGeometry(isHeavy ? 0.14 : 0.1, isHeavy ? 0.18 : 0.14, barrelLength, 8),
        darkMaterial
      );
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.35, barrelLength / 2 + 0.5);
      turret.add(barrel);
      muzzleZ = barrelLength + 0.55;
    }

    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.35, muzzleZ);
    turret.add(muzzle);

    return { group, turret, muzzle, canRotate: !isPtSau };
  }

  return { createTank };
})();
