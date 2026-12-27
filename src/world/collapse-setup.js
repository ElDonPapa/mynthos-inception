// Branche tout le décor sur l'effondrement du grand final (voir engine/collapse.js).
import { collapsing } from '../engine/collapse.js';
import { bronze, friezeMaterial, wallMaterial } from '../engine/materials.js';
import { columnParts, relics, wallHorns } from './decor.js';
import { fires } from './fires.js';
import { jarMeshes } from './jars.js';
import { friezeMesh, wallMesh } from './walls.js';

for (const mesh of [...columnParts, jarMeshes, wallHorns, ...relics]) {
  mesh.material = collapsing(mesh.material);
}

wallMesh.material = collapsing(wallMaterial, true);
friezeMesh.material = collapsing(friezeMaterial, true);

for (const fire of fires) {
  fire.children[0].material = collapsing(bronze);
}
