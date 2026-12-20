'use strict';
// Scene geometry adapted from the supplied dizayn.html. The dashboard owns the timeline.
function makeTwin(THREE, canvas) {
  let showFOV=true, showLabels=false, mode='wide', oldTarget=null;
  const labelItems=[];
  function registerLabel(x,y,z,textMap,cls,info){
    labelItems.push({pos:new THREE.Vector3(x,y,z),textMap,cls,info});
  }
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x071120);
      scene.fog = new THREE.FogExp2(0x071120, 0.0048);

      const camera = new THREE.PerspectiveCamera(44, 16/9, 0.5, 500);
      camera.position.set(0, 58, 92);

      const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      renderer.setSize(960,540,false);
      
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.outputEncoding = THREE.sRGBEncoding;
      

      const controls = new THREE.OrbitControls(camera, canvas);
      controls.enableDamping = true;
      controls.dampingFactor = 0.06;
      controls.maxPolarAngle = Math.PI / 2 - 0.05;
      controls.minDistance = 6;
      controls.maxDistance = 175;
      controls.target.set(0, 2, 2);
      controls.update();

      // --- Lighting (Deep Blue Cyber + Soft Realistic Shadows) ---
      scene.add(new THREE.HemisphereLight(0x38bdf8, 0x0f172a, 0.8));

      const sunLight = new THREE.DirectionalLight(0xcceeff, 1.15);
      sunLight.position.set(55, 85, 48);
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.camera.near = 10;
      sunLight.shadow.camera.far = 240;
      const sBound = 80;
      sunLight.shadow.camera.left = -sBound;
      sunLight.shadow.camera.right = sBound;
      sunLight.shadow.camera.top = sBound;
      sunLight.shadow.camera.bottom = -sBound;
      sunLight.shadow.bias = -0.0005;
      scene.add(sunLight);

      const rimLight = new THREE.DirectionalLight(0x0ea5e9, 0.45);
      rimLight.position.set(-55, 30, -50);
      scene.add(rimLight);

      // --- Spacious Base Platform + Subtle Cyber Grid ---
      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(320, 320),
        new THREE.MeshStandardMaterial({ color: 0x0b172a, roughness: 0.96 })
      );
      ground.rotation.x = -Math.PI / 2;
      ground.receiveShadow = true;
      scene.add(ground);

      const gridHelper = new THREE.GridHelper(240, 48, 0x0284c7, 0x1e293b);
      gridHelper.position.y = 0.05;
      gridHelper.material.opacity = 0.28;
      gridHelper.material.transparent = true;
      scene.add(gridHelper);

      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(108, 0.4, 78),
        new THREE.MeshStandardMaterial({ color: 0x14263f, roughness: 0.9 })
      );
      slab.position.y = 0.2;
      slab.receiveShadow = true;
      scene.add(slab);

      const slabEdges = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(108.2, 0.42, 78.2)),
        new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 })
      );
      slabEdges.position.y = 0.2;
      scene.add(slabEdges);

      // --- Wide Outer Roads ---
      const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.92 });
      const dashMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      const curbMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });

      function addRoad(x, z, w, d, horizontal) {
        const road = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), asphaltMat);
        road.position.set(x, 0.42, z);
        road.receiveShadow = true;
        scene.add(road);

        const len = horizontal ? w : d;
        const count = Math.floor(len / 6);
        for (let i = -count / 2 + 0.5; i < count / 2; i++) {
          const dash = new THREE.Mesh(
            new THREE.BoxGeometry(horizontal ? 2.6 : 0.25, 0.02, horizontal ? 0.25 : 2.6),
            dashMat
          );
          dash.position.set(horizontal ? x + i * 6 : x, 0.47, horizontal ? z : z + i * 6);
          scene.add(dash);
        }
      }

      addRoad(0, 34, 122, 8.2, true);     // South outer road (Car LPR)
      addRoad(0, -34, 122, 8.2, true);    // North outer road (O'qituvchi)
      addRoad(-55, 0, 8.2, 76, false);    // West outer road
      addRoad(55, 0, 8.2, 76, false);     // East outer road (Abduljalil Matqobulov)

      // Spacious Southern Sidewalk (Child & Adult)
      const southSidewalk = new THREE.Mesh(new THREE.BoxGeometry(108, 0.16, 4.8), curbMat);
      southSidewalk.position.set(0, 0.48, 27.5);
      southSidewalk.receiveShadow = true;
      scene.add(southSidewalk);

      // Open School Plaza (18 Youths)
      const plaza = new THREE.Mesh(
        new THREE.BoxGeometry(36, 0.08, 12),
        new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.85 })
      );
      plaza.position.set(-2, 0.44, 12);
      plaza.receiveShadow = true;
      scene.add(plaza);

      // --- Procedural Window Facade Texture ---
      function makeFacadeTexture(baseHex, rows, cols, litChance) {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = baseHex;
        ctx.fillRect(0, 0, 256, 256);
        const padX = 256 / cols, padY = 256 / rows;
        for (let r = 0; r < rows; r++) {
          ctx.strokeStyle = 'rgba(0,0,0,0.18)';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(0, r * padY); ctx.lineTo(256, r * padY); ctx.stroke();
          for (let col = 0; col < cols; col++) {
            const rnd = Math.random();
            ctx.fillStyle = rnd < litChance * 0.55 ? '#bae6fd' : rnd < litChance ? '#fde68a' : '#0f172a';
            ctx.fillRect(col * padX + padX * 0.18, r * padY + padY * 0.22, padX * 0.64, padY * 0.54);
            ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1.5;
            ctx.strokeRect(col * padX + padX * 0.18, r * padY + padY * 0.22, padX * 0.64, padY * 0.54);
          }
        }
        const tex = new THREE.CanvasTexture(c);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }

      registerLabel(0, 2.2, -38.5, { uz: "O'qituvchi ko'chasi", ru: "улица Укитувчи", en: "O'qituvchi Street" }, 'label-street');
      registerLabel(58, 2.2, 0, { uz: "Abduljalil Matqobulov ko'chasi", ru: "улица Абдулжалил Маткабулов", en: "Abduljalil Matkabulov St" }, 'label-street');

      // --- CCTV System & Named Sequential Pole Cameras ---
      const cctvLEDs = [];
      const fovCones = [];
      const namedCameras = {}, mounts = {};
      const camBodyMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.4, roughness: 0.35 });
      const camDarkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });
      const fovMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false });

      function mountCameraAt(x, y, z, targetX, targetZ, camId) {
        const grp = new THREE.Group(); if(camId) mounts[camId]=grp;
        grp.position.set(x, y, z);

        const body = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.36, 0.8), camBodyMat);
        body.position.set(0, -0.05, 0.38);
        grp.add(body);

        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.14, 12), camDarkMat);
        lens.rotation.x = Math.PI / 2;
        lens.position.set(0, -0.05, 0.8);
        grp.add(lens);

        const ledMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
        const led = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), ledMat);
        led.position.set(0.14, 0.08, 0.8);
        grp.add(led);
        cctvLEDs.push({ mat: ledMat, phase: Math.random() * Math.PI * 2 });

        const cone = new THREE.Mesh(new THREE.ConeGeometry(4.6, 13, 16, 1, true), fovMat);
        cone.rotation.x = -Math.PI / 2 - 0.38;
        cone.position.set(0, -2.5, 6);
        cone.visible = showFOV;
        grp.add(cone);
        fovCones.push(cone);

        grp.lookAt(targetX, 0.5, targetZ);
        scene.add(grp);

        if (camId) {
          namedCameras[camId] = new THREE.Vector3(x, y, z);
          registerLabel(x, y + 1.2, z, { uz: camId, ru: camId, en: camId }, 'label-cam');
        }
      }

      function addPoleCamera(x, z, tx, tz, camId) {
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.22, 7.2, 8),
          new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.4 })
        );
        pole.position.set(x, 3.6, z);
        pole.castShadow = true;
        scene.add(pole);
        mountCameraAt(x, 7.2, z, tx, tz, camId);
      }

      // Car LPR Sequential Cameras
      addPoleCamera(-30, 38.5, -26, 34, 'CAM-01');
      addPoleCamera(0, 38.5, 0, 34, 'CAM-02');
      addPoleCamera(30, 38.5, 26, 34, 'CAM-03');

      // Child & Adult Sequential Cameras
      addPoleCamera(-26, 23.8, -22, 27.5, 'CAM-04');
      addPoleCamera(0, 23.8, 0, 27.5, 'CAM-05');
      addPoleCamera(26, 23.8, 22, 27.5, 'CAM-06');

      // Crowd Fight Risk Cameras
      addPoleCamera(-12, 7.5, -2, 14, 'CAM-07');
      addPoleCamera(8, 7.5, -2, 14, 'CAM-08');

      // 3D Laser Tracking Lines
      function makeLaserLine(colorHex) {
        const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
        const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.88 });
        const line = new THREE.Line(geo, mat);
        line.frustumCulled=false; scene.add(line);
        return line;
      }
      const carLaser = makeLaserLine(0x38bdf8);
      const pedLaser = makeLaserLine(0x22c55e);
      const crowdLaserA = makeLaserLine(0xf97316);
      const crowdLaserB = makeLaserLine(0xef4444);

      function updateLaser(line, fromVec, toVec, colorHex) {
        const pos = line.geometry.attributes.position;
        pos.setXYZ(0, fromVec.x, fromVec.y, fromVec.z);
        pos.setXYZ(1, toVec.x, toVec.y, toVec.z);
        pos.needsUpdate = true;
        if (colorHex !== undefined) line.material.color.setHex(colorHex);
      }

      // --- Buildings Builder ---
      function createBuilding(cfg) {
        const tex = makeFacadeTexture(cfg.color, cfg.floors, Math.max(3, Math.round(cfg.w / 2.2)), cfg.lit || 0.38);
        const sideMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72 });
        const roofMat = new THREE.MeshStandardMaterial({ color: cfg.roofColor || 0x1e293b, roughness: 0.88 });
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(cfg.w, cfg.h, cfg.d),
          [sideMat, sideMat, roofMat, roofMat, sideMat, sideMat]
        );
        mesh.position.set(cfg.x, 0.4 + cfg.h / 2, cfg.z);
        mesh.castShadow = true; mesh.receiveShadow = true;
        scene.add(mesh);

        const edges = new THREE.LineSegments(
          new THREE.EdgesGeometry(new THREE.BoxGeometry(cfg.w + 0.06, cfg.h + 0.06, cfg.d + 0.06)),
          new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: cfg.isSchool ? 0.55 : 0.25 })
        );
        edges.position.copy(mesh.position);
        scene.add(edges);

        if (cfg.floors >= 7) {
          const pent = new THREE.Mesh(new THREE.BoxGeometry(cfg.w * 0.28, 1.8, cfg.d * 0.32), roofMat);
          pent.position.set(cfg.x, 0.4 + cfg.h + 0.9, cfg.z);
          pent.castShadow = true;
          scene.add(pent);
        }
        if (cfg.isSchool) {
          const canopy = new THREE.Mesh(new THREE.BoxGeometry(7, 0.4, 3), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 }));
          canopy.position.set(cfg.x, 3.6, cfg.z + cfg.d / 2 + 1.5);
          scene.add(canopy);
        }
        if (cfg.cams) {
          const hy = Math.min(cfg.h - 1.2, 5.2);
          cfg.cams.forEach(c => {
            mountCameraAt(cfg.x + c.sx * (cfg.w / 2 + 0.2), 0.4 + hy, cfg.z + c.sz * (cfg.d / 2 + 0.2), cfg.x + c.sx * 16, cfg.z + c.sz * 16);
          });
        }
        registerLabel(cfg.x, cfg.h + 2.8, cfg.z, cfg.labelMap, cfg.labelClass, cfg.info);
      }

      // 2 Tall 7-Story Apartment Towers
      createBuilding({
        x: -36, z: -18, w: 13, h: 17.5, d: 8.5, floors: 7, color: '#475569', lit: 0.45,
        labelClass: 'label-tower', labelMap: { uz: 'Dom #1 • 7 qavat', ru: 'Дом №1 • 7 эт.', en: 'Block #1 • 7 Floors' },
        info: { title: { uz: 'Dom #1', ru: 'Дом №1', en: 'Block #1' }, type: { uz: '7 qavatli turar-joy', ru: '7-этажный дом', en: '7-story apartment' }, desc: { uz: "Shimoli-g'arbiy burchakdagi 7 qavatli dom.", ru: '7-этажный дом на северо-западе.', en: 'Northwestern 7-story tower.' } },
        cams: [{ sx: -1, sz: -1 }, { sx: 1, sz: 1 }]
      });
      createBuilding({
        x: 36, z: -18, w: 13, h: 17.5, d: 8.5, floors: 7, color: '#475569', lit: 0.45,
        labelClass: 'label-tower', labelMap: { uz: 'Dom #2 • 7 qavat', ru: 'Дом №2 • 7 эт.', en: 'Block #2 • 7 Floors' },
        info: { title: { uz: 'Dom #2', ru: 'Дом №2', en: 'Block #2' }, type: { uz: '7 qavatli turar-joy', ru: '7-этажный дом', en: '7-story apartment' }, desc: { uz: "Shimoli-sharqiy burchakdagi 7 qavatli dom.", ru: '7-этажный дом на северо-востоке.', en: 'Northeastern 7-story tower.' } },
        cams: [{ sx: 1, sz: -1 }, { sx: -1, sz: 1 }]
      });

      // 5 Medium 5-Story Residential Blocks
      [
        { id: 3, x: -38, z: 14, w: 12, d: 7.5, cams: [{ sx: -1, sz: 1 }] },
        { id: 4, x: -38, z: -2, w: 12, d: 7.5, cams: [{ sx: -1, sz: -1 }] },
        { id: 5, x: 38, z: 14, w: 12, d: 7.5, cams: [{ sx: 1, sz: 1 }] },
        { id: 6, x: 0, z: -20, w: 15, d: 7.5, cams: [{ sx: -1, sz: -1 }, { sx: 1, sz: -1 }] },
        { id: 7, x: 20, z: -20, w: 12, d: 7.5, cams: [{ sx: 1, sz: -1 }] }
      ].forEach(d => {
        createBuilding({
          x: d.x, z: d.z, w: d.w, h: 11.5, d: d.d, floors: 5, color: '#64748b', lit: 0.4,
          labelClass: 'label-dom', labelMap: { uz: `Dom #${d.id} • 5 qavat`, ru: `Дом №${d.id} • 5 эт.`, en: `Block #${d.id} • 5 Floors` },
          info: { title: { uz: `Dom #${d.id}`, ru: `Дом №${d.id}`, en: `Block #${d.id}` }, type: { uz: '5 qavatli turar-joy', ru: '5-этажный дом', en: '5-story apartment' }, desc: { uz: "Keng joylashgan 5 qavatli bino.", ru: 'Просторно расположенный 5-этажный дом.', en: 'Well-spaced 5-story residential block.' } },
          cams: d.cams
        });
      });

      // 1 Long 3-Story School (14-maktab) in Open Center
      createBuilding({
        x: -2, z: -2, w: 30, h: 8.2, d: 9.5, floors: 3, color: '#cbd5e1', roofColor: '#1e3a8a', lit: 0.55, isSchool: true,
        labelClass: 'label-school', labelMap: { uz: '14-maktab • 3 qavat', ru: 'Школа №14 • 3 эт.', en: 'School #14 • 3 Floors' },
        info: { title: { uz: '14-maktab', ru: 'Школа №14', en: 'School #14' }, type: { uz: '3 qavatli uzun maktab', ru: '3-этажная школа', en: '3-story long school' }, desc: { uz: "Markaziy o'quv binosi va ochiq hovli maydoni, 4 ta burchak CCTV kamerasi bilan.", ru: 'Центральная школа с просторным двором и 4 камерами CCTV.', en: 'Central school building with open plaza and 4 corner CCTV cameras.' } },
        cams: [{ sx: -1, sz: -1 }, { sx: 1, sz: -1 }, { sx: -1, sz: 1 }, { sx: 1, sz: 1 }]
      });

      // 1 Cozy 2-Story Kindergarten (Bog'cha №1)
      createBuilding({
        x: 34, z: -2, w: 13, h: 5.6, d: 8.5, floors: 2, color: '#e6b89c', roofColor: '#9a3412', lit: 0.45,
        labelClass: 'label-kg', labelMap: { uz: "Bog'cha №1 • 2 qavat", ru: 'Детсад №1 • 2 эт.', en: 'Kindergarten #1 • 2 Floors' },
        info: { title: { uz: "Bog'cha №1", ru: 'Детский сад №1', en: 'Kindergarten #1' }, type: { uz: "2 qavatli bog'cha", ru: '2-этажный детсад', en: '2-story kindergarten' }, desc: { uz: "2 qavatli bog'cha binosi va xavfsiz hovlisi.", ru: '2-этажный детский сад с безопасным двором.', en: '2-story kindergarten with safe courtyard.' } },
        cams: [{ sx: -1, sz: 1 }, { sx: 1, sz: -1 }]
      });

      // Stylized Multi-Layered Trees
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 });
      const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.8 });
      const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 });
      [[-46, 22], [-22, 22], [18, 22], [46, 22], [-20, -28], [18, -28], [-46, -10], [46, 6], [22, 8], [-22, 8]].forEach(([x, z]) => {
        const t = new THREE.Group();
        t.position.set(x, 0.4, z);
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.8, 6), trunkMat);
        trunk.position.y = 0.9;
        t.add(trunk);
        const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.3, 0), leafMat1);
        c1.position.y = 2.2; c1.castShadow = true;
        t.add(c1);
        const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), leafMat2);
        c2.position.set(0.35, 3.0, 0.2); c2.castShadow = true;
        t.add(c2);
        scene.add(t);
      });

      // --- SCENARIO 1: 3D Cyan Sedan Car ---
      const car = new THREE.Group();
      const carBody = new THREE.Mesh(new THREE.BoxGeometry(4, 0.98, 1.95), new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.7, roughness: 0.25 }));
      carBody.position.y = 0.66; carBody.castShadow = true; car.add(carBody);
      const carTop = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.74, 1.7), new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.5, roughness: 0.2 }));
      carTop.position.set(-0.2, 1.38, 0); car.add(carTop);
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.9 });
      [[-1.3, 1], [1.3, 1], [-1.3, -1], [1.3, -1]].forEach(([wx, wz]) => {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.26, 10), wheelMat);
        w.rotation.x = Math.PI / 2; w.position.set(wx, 0.38, wz); car.add(w);
      });
      car.position.set(-46, 0.46, 34);
      scene.add(car);

      // --- SCENARIO 2: Child & Following Adult ---
      function makeHuman(color, scale, hasBackpack) {
        const g = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.85, 0.32), new THREE.MeshStandardMaterial({ color }));
        body.position.y = 1.05; body.castShadow = true; g.add(body);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), new THREE.MeshStandardMaterial({ color: 0xf1c27d }));
        head.position.y = 1.72; head.castShadow = true; g.add(head);
        function part(parent,x,y,z,w,h,d,shade){
          const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color:shade}));
          mesh.position.set(x,y,z);
          mesh.castShadow=true;
          parent.add(mesh);
        }
        const hair = new THREE.Mesh(new THREE.SphereGeometry(.254,14,8,0,Math.PI*2,0,1.36),
          new THREE.MeshStandardMaterial({color:hasBackpack?0x1755ab:0x302438}));
        hair.position.y=1.72;
        g.add(hair);
        if(hasBackpack)part(g,0,1.8,.22,.4,.048,.26,0x1755ab);
        const legs=[],arms=[];
        for(const side of [-1,1]){
          part(g,.102*side,1.71,.214,.035,.05,.028,0x292436);
          const leg=new THREE.Group(),arm=new THREE.Group();
          leg.position.set(side*.135,.68,0);
          arm.position.set(side*.35,1.38,0);
          part(leg,0,-.29,0,.19,.59,.205,0x1e293b);
          part(leg,0,-.614,.05,.21,.13,.32,0x101727);
          part(leg,0,-.655,.05,.22,.048,.33,0xe0ebff);
          part(arm,0,-.22,0,.153,.57,.195,color);
          part(arm,0,-.563,.015,.137,.14,.15,0xf1b886);
          if(hasBackpack)part(g,side*.184,1.17,.165,.062,.55,.04,0xf59e0b);
          g.add(leg,arm);legs.push(leg);arms.push(arm);
        }
        if (hasBackpack) {
          const pack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.22), new THREE.MeshStandardMaterial({ color: 0xf59e0b }));
          pack.position.set(0, 1.08, -0.25); g.add(pack);
        }
        g.scale.setScalar(scale); g.rotation.y = Math.PI / 2;
        g.userData = { legs, arms };
        return g;
      }
      const child = makeHuman(0x38bdf8, 0.9, true);
      const adult = makeHuman(0xd97745, 1.28, false);
      scene.add(child, adult);

      // --- SCENARIO 3: 18 Youths Dynamic Fight / Confrontation (Organic Cluster) ---
      const crowdGroup = new THREE.Group();
      const crowdCenter = new THREE.Vector3(-2, 0.44, 13.5);
      const youths = [];
      const groupAColors = [0x3b82f6, 0x1d4ed8, 0x0ea5e9, 0x2563eb];
      const groupBColors = [0xef4444, 0xdc2626, 0xf97316, 0xe11d48];

      function makeYouth(color, baseFaceDir) {
        const g = new THREE.Group();

        // Articulated legs
        const legMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });
        const legL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 0.18), legMat);
        legL.position.set(-0.12, 0.28, 0);
        legL.castShadow = true;
        const legR = legL.clone();
        legR.position.x = 0.12;
        g.add(legL, legR);

        // Upper body pivot for leaning/twisting
        const upper = new THREE.Group();
        upper.position.set(0, 0.56, 0);

        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.72, 0.28), new THREE.MeshStandardMaterial({ color, roughness: 0.7 }));
        torso.position.y = 0.36;
        torso.castShadow = true;
        upper.add(torso);

        const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 10), new THREE.MeshStandardMaterial({ color: 0xf1c27d }));
        head.position.y = 0.92;
        head.castShadow = true;
        upper.add(head);

        const armMat = new THREE.MeshStandardMaterial({ color });
        const armL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.14), armMat);
        armL.position.set(-0.32, 0.48, 0.08);
        const armR = armL.clone();
        armR.position.x = 0.32;
        upper.add(armL, armR);

        g.add(upper);
        g.rotation.y = baseFaceDir;
        g.userData = {
          upper, legL, legR, armL, armR,
          baseX: 0, baseZ: 0, baseFaceDir,
          phase: Math.random() * Math.PI * 2,
          speed: 5.5 + Math.random() * 5.5,
          lungeAmp: 0.45 + Math.random() * 0.85,
          strafeAmp: 0.25 + Math.random() * 0.55,
          team: baseFaceDir > 0 ? 1 : -1
        };
        return g;
      }

      // Organic staggered cluster (NOT static 3x3 rows)
      for (let i = 0; i < 9; i++) {
        const y = makeYouth(groupAColors[i % 4], Math.PI / 2);
        const angle = (i / 9) * Math.PI * 1.15 - Math.PI * 0.57;
        const radius = 1.4 + (i % 3) * 1.15 + Math.random() * 0.7;
        y.userData.baseX = crowdCenter.x - Math.cos(angle) * radius - 0.55;
        y.userData.baseZ = crowdCenter.z + Math.sin(angle) * radius * 1.25;
        y.position.set(y.userData.baseX, 0.44, y.userData.baseZ);
        crowdGroup.add(y); youths.push(y);
      }
      for (let i = 0; i < 9; i++) {
        const y = makeYouth(groupBColors[i % 4], -Math.PI / 2);
        const angle = (i / 9) * Math.PI * 1.15 - Math.PI * 0.57;
        const radius = 1.4 + (i % 3) * 1.15 + Math.random() * 0.7;
        y.userData.baseX = crowdCenter.x + Math.cos(angle) * radius + 0.55;
        y.userData.baseZ = crowdCenter.z + Math.sin(angle) * radius * 1.25;
        y.position.set(y.userData.baseX, 0.44, y.userData.baseZ);
        crowdGroup.add(y); youths.push(y);
      }
      scene.add(crowdGroup);

  function moveCrowd(simTime){
        youths.forEach(y => {
          const d = y.userData;
          const ph = simTime * d.speed + d.phase;
          const lunge = Math.sin(ph * 0.55) * d.lungeAmp;
          const strafe = Math.cos(ph * 0.35) * d.strafeAmp;

          // Step forward/back & strafe sideways
          y.position.x = d.baseX + d.team * lunge;
          y.position.z = d.baseZ + strafe;
          y.position.y = 0.44 + Math.abs(Math.sin(ph * 0.9)) * 0.12;

          // Dynamic leg stepping
          const step = Math.sin(ph * 1.1) * 0.55;
          d.legL.rotation.x = step;
          d.legR.rotation.x = -step;

          // Torso leaning & twisting toward opponent
          d.upper.rotation.x = 0.18 + Math.max(0, lunge) * 0.25;
          d.upper.rotation.y = Math.sin(ph * 0.7) * 0.35;

          // Aggressive pushing & punching arms
          d.armL.rotation.x = -1.35 + Math.sin(ph * 1.45) * 0.95;
          d.armR.rotation.x = -1.35 - Math.cos(ph * 1.65) * 0.95;
          d.armL.rotation.z = Math.sin(ph * 0.8) * 0.25;
          d.armR.rotation.z = -Math.cos(ph * 0.8) * 0.25;
        });

        updateLaser(crowdLaserA, namedCameras['CAM-07'], new THREE.Vector3(crowdCenter.x - 1.5, 1.4, crowdCenter.z));
        updateLaser(crowdLaserB, namedCameras['CAM-08'], new THREE.Vector3(crowdCenter.x + 1.5, 1.4, crowdCenter.z));

  }

  const v=(x,y,z)=>new THREE.Vector3(x,y,z);
  const patrol=car.clone();
  patrol.children[0].material=new THREE.MeshStandardMaterial({color:0xf8fafc});
  const beacon=new THREE.Mesh(new THREE.BoxGeometry(1,.22,.6),new THREE.MeshBasicMaterial({color:0x168aff}));
  beacon.position.y=1.87;
  patrol.add(beacon);
  scene.add(patrol);
  const evidenceCamera=new THREE.PerspectiveCamera(36,16/9,.1,200);
  const rays=[carLaser,pedLaser,crowdLaserA,crowdLaserB];
  let hits=[],activeCar='',activePed='',mid=0;
  const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
  function target(){
    if(mode==='walk')return v(mid,1.5,27.5);
    if(mode==='car')return car.position.clone();
    if(mode==='group')return crowdCenter.clone();
    return v(0,2,2);
  }
  function view(next){
    mode=next;
    oldTarget=target();
    controls.target.copy(oldTarget);
    camera.position.copy(oldTarget).add(next==='wide'?v(0,56,90):
        next==='group'?v(2,13,23):next==='car'?v(7,5,12):v(0,5,15));
    controls.update();
  }
  function move(turn,factor){
    const offset=camera.position.clone().sub(controls.target);
    offset.applyAxisAngle(v(0,1,0),turn).multiplyScalar(factor);
    camera.position.copy(controls.target).add(offset);
    controls.update();
  }
  function update(frame){
    const {time,x,dist,index,moving}=frame;
    const progress=time*.08%1;
    car.position.x=-46+progress*92;
    activeCar=progress<.34?'CAM-01':progress<.67?'CAM-02':'CAM-03';
    activePed=['CAM-04','CAM-05','CAM-06'][index];
    mid=x-dist/2;
    child.position.set(x,.56,27.5);
    adult.position.set(x-dist,.56,27.5);
    for(const person of [child,adult]){
      const phase=person===child?time*9:time*7+Math.max(0,time-8)*1.3+1;
      const swing=moving?Math.sin(phase)*.48:.23;
      const {legs,arms}=person.userData;
      legs[0].rotation.x=arms[1].rotation.x=swing;
      legs[1].rotation.x=arms[0].rotation.x=-swing;
      person.position.y+=moving ? .032*Math.abs(Math.sin(phase)) : 0;
    }
    patrol.visible=frame.patrol!==null;
    if(patrol.visible) patrol.position.set(frame.patrol,.46,31.4);
    cctvLEDs.forEach(led=>led.mat.color.setHex(Math.sin(performance.now()*.005+led.phase)>0?0xff2222:0x3b0000));
    mounts[activeCar].lookAt(car.position);
    mounts[activePed].lookAt(mid,1.5,27.5);
    updateLaser(carLaser,namedCameras[activeCar],v(car.position.x,1.3,34),0x38bdf8);
    updateLaser(pedLaser,namedCameras[activePed],v(mid,1.5,27.5),[0x22c55e,0xeab308,0xef4444][index]);
    moveCrowd(frame.crowdTime);
    if(mode!=='wide' && oldTarget){
      const next=target(),delta=next.clone().sub(oldTarget);
      camera.position.add(delta);
      controls.target.add(delta);
      oldTarget=next;
    }
  }
  function point(p,cam){
    const n=p.clone().project(cam);
    return {x:(n.x+1)*480,y:(1-n.y)*270,visible:n.z>-1&&n.z<1};
  }
  function tag(pen,text,x,y,color,info){
    pen.font='bold 15px Arial';
    const w=pen.measureText(text).width+16;
    x=clamp(x-w/2,3,957-w);
    y=clamp(y,4,511);
    pen.fillStyle='#05162eee';
    pen.beginPath();pen.roundRect(x,y,w,24,6);pen.fill();
    pen.fillStyle=color;pen.fillText(text,x+8,y+17);
    if(info) hits.push({x,y,w,info});
  }
  function frameBox(pen,cam,pos,w,h,text,color){
    const p=point(pos,cam);
    if(!p.visible||p.x<0||p.x>960||p.y<0||p.y>540)return;
    const k=540/(2*Math.tan(cam.fov*Math.PI/360)*cam.position.distanceTo(pos));
    const width=Math.max(46,w*k),height=Math.max(32,h*k);
    pen.strokeStyle=color;pen.lineWidth=2;
    pen.strokeRect(p.x-width/2,p.y-height/2,width,height);
    tag(pen,text,p.x,p.y-height/2-26,color);
  }
  function render(pen,frame,snapshot=false){
    if(renderer.getContext().isContextLost()) throw Error('WebGL context lost');
    update(frame);
    let cam=camera;
    if(snapshot){
      cam=evidenceCamera;
      cam.position.set(mid,3.3,35);
      cam.lookAt(mid,1.86,27.5);
    }else{
      controls.update();
      hits=[];
    }
    for(const obj of [...fovCones,...rays])obj.visible=showFOV&&!snapshot;
    renderer.render(scene,cam);
    pen.drawImage(renderer.domElement,0,0,960,540);
    pen.save();
    pen.textAlign='left';
    if(showLabels&&!snapshot){
      for(const label of labelItems){
        const p=point(label.pos,cam);
        if(p.visible && p.x>0&&p.x<960&&p.y>0&&p.y<540)
          tag(pen,label.textMap[frame.lang],p.x,p.y,label.info?'#e5edff':'#8edaff',label.info);
      }
    }
    if(!snapshot && (mode==='wide'||mode==='car'))
      frameBox(pen,cam,v(car.position.x,1.56,34),5,2.6,activeCar+'  ·  01 A 777 AA','#5dd9ff');
    if(!snapshot && (mode==='wide'||mode==='group'))
      frameBox(pen,cam,v(-2,1.8,13.5),10,6,'CAM-07 / 08  ·  18','#ffb162');
    if(snapshot || mode==='walk'||mode==='wide')
      frameBox(pen,cam,v(mid,1.83,27.5),frame.dist+1.3,3.1,activePed+'  ·  #402  ·  '+frame.dist.toFixed(1)+' m',frame.color);
    pen.restore();
    return {car:activeCar,angle:Math.round((controls.getAzimuthalAngle()*180/Math.PI+360)%360),
      zoom:106/camera.position.distanceTo(controls.target)};
  }
  return {render,view,move,controls,
    toggle(key,on){
      if(key==='labels')showLabels=on;
      if(key==='rays')showFOV=on;
      if(key==='spin'){controls.autoRotate=on;controls.autoRotateSpeed=.7;}
    },
    info(x,y){return hits.find(h=>x>=h.x&&x<=h.x+h.w&&y>=h.y&&y<=h.y+24)?.info;}
  };
}
