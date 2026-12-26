THREE.GLTFLoader = function() {
  this.load = function(url, onLoad, onProg, onErr) {
    const base = url.substring(0, url.lastIndexOf('/') + 1);
    fetch(url).then(r => r.json()).then(async g => {
      const bufs = await Promise.all((g.buffers || []).map(b =>
        fetch(b.uri.startsWith('data:') ? b.uri : base + b.uri).then(r => r.arrayBuffer())
      ));
      const tl = new THREE.TextureLoader();
      const texs = (g.textures || []).map(t => {
        const im = g.images[t.source];
        const tx = tl.load(im.uri.startsWith('data:') ? im.uri : base + im.uri);
        tx.flipY = false;
        return tx;
      });
      const mats = (g.materials || []).map(m => {
        const p = m.pbrMetallicRoughness || {};
        const c = p.baseColorFactor ? new THREE.Color(p.baseColorFactor[0], p.baseColorFactor[1], p.baseColorFactor[2]) : new THREE.Color(0xffffff);
        return new THREE.MeshStandardMaterial({
          color: c,
          map: p.baseColorTexture ? texs[p.baseColorTexture.index] : null,
          side: m.doubleSided ? THREE.DoubleSide : THREE.FrontSide
        });
      });
      const C = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
      const S = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
      const acc = i => {
        const a = g.accessors[i], v = g.bufferViews[a.bufferView], T = C[a.componentType], sz = S[a.type];
        const off = (v.byteOffset || 0) + (a.byteOffset || 0);
        if (v.byteStride && v.byteStride > sz * T.BYTES_PER_ELEMENT) {
          const out = new T(a.count * sz), dv = new DataView(bufs[v.buffer]);
          for (let k = 0; k < a.count; k++) for (let j = 0; j < sz; j++) {
            const p = off + k * v.byteStride + j * T.BYTES_PER_ELEMENT;
            out[k * sz + j] = T === Float32Array ? dv.getFloat32(p, true) : (T === Uint16Array ? dv.getUint16(p, true) : dv.getUint32(p, true));
          }
          return { array: out, sz };
        }
        return { array: new T(bufs[v.buffer], off, a.count * sz), sz };
      };
      const node = i => {
        const n = g.nodes[i], o = new THREE.Group();
        if (n.matrix) o.applyMatrix4(new THREE.Matrix4().fromArray(n.matrix));
        else {
          if (n.translation) o.position.fromArray(n.translation);
          if (n.rotation) o.quaternion.fromArray(n.rotation);
          if (n.scale) o.scale.fromArray(n.scale);
        }
        if (n.mesh !== undefined) g.meshes[n.mesh].primitives.forEach(p => {
          const geo = new THREE.BufferGeometry();
          if (p.attributes.POSITION !== undefined) { const a = acc(p.attributes.POSITION); geo.setAttribute('position', new THREE.BufferAttribute(a.array, a.sz)); }
          if (p.attributes.NORMAL !== undefined) { const a = acc(p.attributes.NORMAL); geo.setAttribute('normal', new THREE.BufferAttribute(a.array, a.sz)); }
          if (p.attributes.TEXCOORD_0 !== undefined) { const a = acc(p.attributes.TEXCOORD_0); geo.setAttribute('uv', new THREE.BufferAttribute(a.array, a.sz)); }
          if (p.indices !== undefined) { const a = acc(p.indices); geo.setIndex(new THREE.BufferAttribute(a.array, 1)); }
          if (!geo.attributes.normal) geo.computeVertexNormals();
          o.add(new THREE.Mesh(geo, p.material !== undefined ? mats[p.material] : new THREE.MeshStandardMaterial({ color: 0xcccccc })));
        });
        (n.children || []).forEach(c => o.add(node(c)));
        return o;
      };
      const root = new THREE.Group();
      (g.scenes[g.scene || 0].nodes || []).forEach(n => root.add(node(n)));
      onLoad({ scene: root });
    }).catch(e => { if (onErr) onErr(e); });
  };
};
