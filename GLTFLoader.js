THREE.GLTFLoader = function() {
  this.load = function(url, onLoad, onProgress, onError) {
    const base = url.substring(0, url.lastIndexOf('/') + 1);
    fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(async gltf => {
      const buffers = await Promise.all((gltf.buffers || []).map(b =>
        fetch(b.uri.startsWith('data:') ? b.uri : base + b.uri).then(r => r.arrayBuffer())
      ));
      const texLoader = new THREE.TextureLoader();
      const textures = (gltf.textures || []).map(t => {
        const img = gltf.images[t.source];
        const tex = texLoader.load(img.uri.startsWith('data:') ? img.uri : base + img.uri);
        tex.flipY = false;
        return tex;
      });
      const materials = (gltf.materials || []).map(m => {
        const pbr = m.pbrMetallicRoughness || {};
        const col = pbr.baseColorFactor ? new THREE.Color(pbr.baseColorFactor[0], pbr.baseColorFactor[1], pbr.baseColorFactor[2]) : new THREE.Color(0xffffff);
        const map = pbr.baseColorTexture ? textures[pbr.baseColorTexture.index] : null;
        return new THREE.MeshStandardMaterial({
          color: col, map: map,
          metalness: pbr.metallicFactor !== undefined ? pbr.metallicFactor : 0.3,
          roughness: pbr.roughnessFactor !== undefined ? pbr.roughnessFactor : 0.6,
          side: m.doubleSided ? THREE.DoubleSide : THREE.FrontSide
        });
      });
      const COMP = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
      const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
      function getAcc(idx) {
        const acc = gltf.accessors[idx], bv = gltf.bufferViews[acc.bufferView];
        const T = COMP[acc.componentType], itemSize = SIZE[acc.type];
        const offset = (bv.byteOffset || 0) + (acc.byteOffset || 0);
        if (bv.byteStride && bv.byteStride > itemSize * T.BYTES_PER_ELEMENT) {
          const out = new T(acc.count * itemSize);
          const view = new DataView(buffers[bv.buffer]);
          for (let i = 0; i < acc.count; i++) {
            for (let j = 0; j < itemSize; j++) {
              const pos = offset + i * bv.byteStride + j * T.BYTES_PER_ELEMENT;
              out[i * itemSize + j] = T === Float32Array ? view.getFloat32(pos, true) : (T === Uint16Array ? view.getUint16(pos, true) : view.getUint32(pos, true));
            }
          }
          return { array: out, itemSize };
        }
        return { array: new T(buffers[bv.buffer], offset, acc.count * itemSize), itemSize };
      }
      function buildNode(idx) {
        const nd = gltf.nodes[idx], obj = new THREE.Group();
        if (nd.matrix) { obj.applyMatrix4(new THREE.Matrix4().fromArray(nd.matrix)); }
        else {
          if (nd.translation) obj.position.fromArray(nd.translation);
          if (nd.rotation) obj.quaternion.fromArray(nd.rotation);
          if (nd.scale) obj.scale.fromArray(nd.scale);
        }
        if (nd.mesh !== undefined) {
          gltf.meshes[nd.mesh].primitives.forEach(p => {
            const geo = new THREE.BufferGeometry();
            if (p.attributes.POSITION !== undefined) { const a = getAcc(p.attributes.POSITION); geo.setAttribute('position', new THREE.BufferAttribute(a.array, a.itemSize)); }
            if (p.attributes.NORMAL !== undefined) { const a = getAcc(p.attributes.NORMAL); geo.setAttribute('normal', new THREE.BufferAttribute(a.array, a.itemSize)); }
            if (p.attributes.TEXCOORD_0 !== undefined) { const a = getAcc(p.attributes.TEXCOORD_0); geo.setAttribute('uv', new THREE.BufferAttribute(a.array, a.itemSize)); }
            if (p.indices !== undefined) { const a = getAcc(p.indices); geo.setIndex(new THREE.BufferAttribute(a.array, 1)); }
            if (!geo.attributes.normal) geo.computeVertexNormals();
            const mat = p.material !== undefined ? materials[p.material] : new THREE.MeshStandardMaterial({ color: 0xcccccc });
            obj.add(new THREE.Mesh(geo, mat));
          });
        }
        (nd.children || []).forEach(c => obj.add(buildNode(c)));
        return obj;
      }
      const root = new THREE.Group();
      const sc = gltf.scenes[gltf.scene || 0];
      (sc.nodes || []).forEach(n => root.add(buildNode(n)));
      onLoad({ scene: root });
    }).catch(err => { if (onError) onError(err); });
  };
};
