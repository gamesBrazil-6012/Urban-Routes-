/* TDSLoader local para Three.js r128 (Urban Routes).
   Implementação própria e compacta do formato 3DS: malhas, UV, materiais,
   cor, transparência, mapas de textura e grupos de material.
   API compatível com THREE.TDSLoader: new THREE.TDSLoader(manager).parse(buffer, path) */
(function (root) {
  'use strict';

  function parseData(buf) {
    if (buf && buf.buffer && !(buf instanceof ArrayBuffer)) buf = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    var dv = new DataView(buf), len = buf.byteLength;
    var objects = [], materials = {};

    function str(o, end) {
      var s = '';
      while (o < end) { var c = dv.getUint8(o++); if (!c) break; s += String.fromCharCode(c); }
      return { s: s, o: o };
    }
    function color(o, end, out) {
      while (o + 6 <= end) {
        var id = dv.getUint16(o, true), l = dv.getUint32(o + 2, true);
        if (l < 6) break;
        if (id === 0x0010 || id === 0x0013) out.c = [dv.getFloat32(o + 6, true), dv.getFloat32(o + 10, true), dv.getFloat32(o + 14, true)];
        else if (id === 0x0011 || id === 0x0012) out.c = [dv.getUint8(o + 6) / 255, dv.getUint8(o + 7) / 255, dv.getUint8(o + 8) / 255];
        o += l;
      }
    }
    function pct(o, end) {
      while (o + 6 <= end) {
        var id = dv.getUint16(o, true), l = dv.getUint32(o + 2, true);
        if (l < 6) break;
        if (id === 0x0030) return dv.getUint16(o + 6, true);
        if (id === 0x0031) return dv.getFloat32(o + 6, true);
        o += l;
      }
      return 0;
    }
    function texMap(o, end) {
      var t = { file: '', us: 1, vs: 1, uo: 0, vo: 0 };
      while (o + 6 <= end) {
        var id = dv.getUint16(o, true), l = dv.getUint32(o + 2, true);
        if (l < 6) break;
        if (id === 0xA300) t.file = str(o + 6, o + l).s;
        else if (id === 0xA354) t.vs = dv.getFloat32(o + 6, true);
        else if (id === 0xA356) t.us = dv.getFloat32(o + 6, true);
        else if (id === 0xA358) t.uo = dv.getFloat32(o + 6, true);
        else if (id === 0xA35A) t.vo = dv.getFloat32(o + 6, true);
        o += l;
      }
      return t;
    }
    function material(o, end) {
      var m = { name: '', diffuse: [0.8, 0.8, 0.8], specular: [0, 0, 0], shininess: 0, transparency: 0, twoSided: false, map: null, opacityMap: null, bump: null };
      while (o + 6 <= end) {
        var id = dv.getUint16(o, true), l = dv.getUint32(o + 2, true);
        if (l < 6) break;
        var a = o + 6, e = o + l;
        if (id === 0xA000) m.name = str(a, e).s;
        else if (id === 0xA020) { var t = {}; color(a, e, t); if (t.c) m.diffuse = t.c; }
        else if (id === 0xA030) { var t2 = {}; color(a, e, t2); if (t2.c) m.specular = t2.c; }
        else if (id === 0xA040) m.shininess = pct(a, e);
        else if (id === 0xA050) m.transparency = pct(a, e);
        else if (id === 0xA081) m.twoSided = true;
        else if (id === 0xA200) m.map = texMap(a, e);
        else if (id === 0xA210) m.opacityMap = texMap(a, e);
        else if (id === 0xA230) m.bump = texMap(a, e);
        o += l;
      }
      materials[m.name] = m;
    }
    function mesh(o, end, name) {
      var M = { name: name, pos: null, uv: null, idx: null, groups: [], origin: null };
      while (o + 6 <= end) {
        var id = dv.getUint16(o, true), l = dv.getUint32(o + 2, true);
        if (l < 6) break;
        var a = o + 6, e = o + l, n, i;
        if (id === 0x4110) {
          n = dv.getUint16(a, true); a += 2; M.pos = new Float32Array(n * 3);
          for (i = 0; i < n * 3; i++) M.pos[i] = dv.getFloat32(a + i * 4, true);
        } else if (id === 0x4140) {
          n = dv.getUint16(a, true); a += 2; M.uv = new Float32Array(n * 2);
          for (i = 0; i < n * 2; i++) M.uv[i] = dv.getFloat32(a + i * 4, true);
        } else if (id === 0x4160) {
          M.origin = [dv.getFloat32(a + 36, true), dv.getFloat32(a + 40, true), dv.getFloat32(a + 44, true)];
        } else if (id === 0x4120) {
          n = dv.getUint16(a, true); a += 2; M.idx = new Uint32Array(n * 3);
          for (i = 0; i < n; i++) {
            M.idx[i * 3] = dv.getUint16(a, true); M.idx[i * 3 + 1] = dv.getUint16(a + 2, true); M.idx[i * 3 + 2] = dv.getUint16(a + 4, true); a += 8;
          }
          while (a + 6 <= e) {
            var sid = dv.getUint16(a, true), sl = dv.getUint32(a + 2, true);
            if (sl < 6) break;
            if (sid === 0x4130) {
              var r = str(a + 6, a + sl), c = dv.getUint16(r.o, true), f = new Uint32Array(c);
              for (i = 0; i < c; i++) f[i] = dv.getUint16(r.o + 2 + i * 2, true);
              M.groups.push({ material: r.s, faces: f });
            }
            a += sl;
          }
        }
        o += l;
      }
      return M;
    }
    function walk(o, end) {
      while (o + 6 <= end) {
        var id = dv.getUint16(o, true), l = dv.getUint32(o + 2, true);
        if (l < 6 || o + l > end + 0) { if (l < 6) break; }
        var a = o + 6, e = Math.min(o + l, end);
        if (id === 0x4D4D || id === 0x3D3D) walk(a, e);
        else if (id === 0xAFFF) material(a, e);
        else if (id === 0x4000) {
          var r = str(a, e);
          var q = r.o;
          while (q + 6 <= e) {
            var sid = dv.getUint16(q, true), sl = dv.getUint32(q + 2, true);
            if (sl < 6) break;
            if (sid === 0x4100) { var mm = mesh(q + 6, q + sl, r.s); if (mm.pos && mm.idx) objects.push(mm); }
            q += sl;
          }
        }
        o += l;
      }
    }
    if (len < 6 || dv.getUint16(0, true) !== 0x4D4D) throw new Error('Arquivo 3DS inválido.');
    walk(0, len);
    return { objects: objects, materials: materials };
  }

  /* Converte os dados em objetos Three.js. Eixos: o 3DS é Z-up; opts.zUp (padrão true) gira para Y-up. */
  function build(THREE, data, manager, path, opts) {
    opts = opts || {};
    var zUp = opts.zUp !== false, group = new THREE.Group();
    var cache = {}, loader = new THREE.TextureLoader(manager);
    function tex(t) {
      if (!t || !t.file) return null;
      if (opts.getTexture) return opts.getTexture(t.file) || null;
      var k = t.file.toLowerCase();
      if (cache[k]) return cache[k];
      var tx = loader.load((path || '') + t.file);
      tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
      tx.userData.urFile = t.file;
      if (t.us !== 1 || t.vs !== 1) tx.repeat.set(t.us || 1, t.vs || 1);
      if (t.uo || t.vo) tx.offset.set(t.uo, t.vo);
      return (cache[k] = tx);
    }
    var mats = {};
    function mat(name) {
      if (mats[name]) return mats[name];
      var d = data.materials[name], m;
      if (!d) { m = new THREE.MeshPhongMaterial({ color: 0xcccccc }); }
      else {
        var op = 1 - Math.min(1, d.transparency / 100);
        m = new THREE.MeshPhongMaterial({
          color: new THREE.Color(d.diffuse[0], d.diffuse[1], d.diffuse[2]),
          specular: new THREE.Color(d.specular[0] * .5, d.specular[1] * .5, d.specular[2] * .5),
          shininess: Math.max(5, d.shininess),
          transparent: op < 1, opacity: op,
          side: d.twoSided ? THREE.DoubleSide : THREE.FrontSide
        });
        var mp = tex(d.map);
        if (mp) {
          m.map = mp; m.color.setRGB(1, 1, 1);
        }
        var om = d.opacityMap && tex(d.opacityMap);
        if (om) { m.alphaMap = om; m.transparent = true; }
        m.userData.urTexFile = d.map ? d.map.file : '';
      }
      m.name = name;
      return (mats[name] = m);
    }
    data.objects.forEach(function (o) {
      var vc = o.pos.length / 3, pos = new Float32Array(o.pos.length), i;
      for (i = 0; i < vc; i++) {
        var x = o.pos[i * 3], y = o.pos[i * 3 + 1], z = o.pos[i * 3 + 2];
        if (zUp) { pos[i * 3] = x; pos[i * 3 + 1] = z; pos[i * 3 + 2] = -y; } else { pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; }
      }
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      if (o.uv && o.uv.length / 2 === vc) g.setAttribute('uv', new THREE.BufferAttribute(o.uv, 2));
      // agrupa faces por material
      var faceMat = new Int32Array(o.idx.length / 3).fill(-1), names = [];
      o.groups.forEach(function (gr) {
        var mi = names.indexOf(gr.material); if (mi < 0) { names.push(gr.material); mi = names.length - 1; }
        for (var k = 0; k < gr.faces.length; k++) faceMat[gr.faces[k]] = mi;
      });
      var hasNone = false; for (i = 0; i < faceMat.length; i++) if (faceMat[i] < 0) { hasNone = true; break; }
      if (hasNone) { names.push(''); var ni = names.length - 1; for (i = 0; i < faceMat.length; i++) if (faceMat[i] < 0) faceMat[i] = ni; }
      var buckets = names.map(function () { return []; });
      for (i = 0; i < faceMat.length; i++) buckets[faceMat[i]].push(o.idx[i * 3], o.idx[i * 3 + 1], o.idx[i * 3 + 2]);
      var all = [], mlist = [], start = 0;
      buckets.forEach(function (b, bi) {
        if (!b.length) return;
        g.addGroup(start, b.length, mlist.length); start += b.length;
        for (var k = 0; k < b.length; k++) all.push(b[k]);
        mlist.push(mat(names[bi]));
      });
      g.setIndex(new THREE.BufferAttribute(vc > 65535 ? new Uint32Array(all) : new Uint16Array(all), 1));
      g.computeVertexNormals();
      var me = new THREE.Mesh(g, mlist.length === 1 ? mlist[0] : mlist);
      me.name = o.name;
      if (o.origin) me.userData.tdsOrigin = o.origin;
      group.add(me);
    });
    return group;
  }

  var TDSLoader = function (manager) { this.manager = manager || (root.THREE && new root.THREE.LoadingManager()); this.path = ''; this.zUp = true; };
  TDSLoader.prototype = {
    constructor: TDSLoader,
    load: function (url, onLoad, onProgress, onError) {
      var self = this, THREE = root.THREE, l = new THREE.FileLoader(this.manager);
      l.setResponseType('arraybuffer');
      l.load(url, function (b) { try { onLoad(self.parse(b, url.replace(/[^\/]*$/, ''))); } catch (e) { onError && onError(e); } }, onProgress, onError);
    },
    parse: function (buffer, path) {
      return build(root.THREE, parseData(buffer), this.manager, path || this.path, { zUp: this.zUp });
    }
  };
  TDSLoader.parseData = parseData;
  TDSLoader.build = build;
  if (root.THREE) root.THREE.TDSLoader = TDSLoader;
  if (typeof module !== 'undefined') module.exports = { TDSLoader: TDSLoader, parseData: parseData };
})(typeof window !== 'undefined' ? window : globalThis);

