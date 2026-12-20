/**
 * The Crossing — one continuous 3D location from the first step to the rune altar.
 * Original geometry, textures, effects and level composition; Three.js r160 MIT.
 * No AI-generated scenery. Gameplay state remains in player.js / Supabase.
 */
import * as THREE from "./vendor/three.module.js";

(() => {
  "use strict";
  const el = id => document.getElementById(id);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050a12);
  scene.fog = new THREE.FogExp2(0x09131e, 0.0085);
  const camera = new THREE.PerspectiveCamera(63, 1, 0.07, 650);
  camera.position.set(0, 1.85, 18);
  const renderer = new THREE.WebGLRenderer({
    antialias: false,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0x050a12, 1);
  // Resolution is capped to a practical render budget and adapts to slow frames.
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.36;
  renderer.shadowMap.enabled = true;
  // Every shadow caster is static. Bake the shadow map once, not every frame.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const canvas = renderer.domElement;
  canvas.id = "continuousWorld3D";
  canvas.className = "continuous-world-3d";
  canvas.setAttribute("aria-label", "Ancient bridge and eleven destinations");
  canvas.style.touchAction = "manipulation";

  // Deterministic surface noise — no repeating AI-art textures.
  let seed = 0x73adf091;
  const rand = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
  const range = (min, max) => min + (max - min) * rand();
  function stoneTexture(base = 90, dimension = 256) {
    const c = document.createElement("canvas");
    c.width = c.height = dimension;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    const im = ctx.createImageData(dimension, dimension);
    const grid = Array.from({ length: 17 * 17 }, () => range(-30, 30));
    function gridVal(x, y) {
      const xi = Math.max(0, Math.min(15, Math.floor(x)));
      const yi = Math.max(0, Math.min(15, Math.floor(y)));
      const dx = x - xi;
      const dy = y - yi;
      const a = grid[yi * 17 + xi], b = grid[yi * 17 + xi + 1];
      const cc = grid[(yi + 1) * 17 + xi], d = grid[(yi + 1) * 17 + xi + 1];
      return a * (1 - dx) * (1 - dy) + b * dx * (1 - dy) +
        cc * (1 - dx) * dy + d * dx * dy;
    }
    for (let y = 0; y < dimension; y++) {
      for (let x = 0; x < dimension; x++) {
        const n = gridVal(x / dimension * 15, y / dimension * 15);
        const grain = range(-19, 19);
        const vein = Math.sin(x * .075 + y * .039) * 5.5;
        const v = Math.max(19, Math.min(180, base + n + grain + vein));
        const i = (y * dimension + x) * 4;
        im.data[i] = Math.round(v * .86);
        im.data[i + 1] = Math.round(v * .94);
        im.data[i + 2] = Math.round(v);
        im.data[i + 3] = 255;
      }
    }
    ctx.putImageData(im, 0, 0);
    for (let line = 0; line < 11; line++) {
      ctx.beginPath();
      let x = range(0, dimension);
      let y = range(0, dimension);
      ctx.moveTo(x, y);
      for (let j = 0; j < 9; j++) {
        x += range(-14, 16); y += range(3, 18);
        ctx.lineTo(x, y);
      }
      ctx.strokeStyle = "rgba(19,25,32,.11)";
      ctx.lineWidth = range(.5, 2);
      ctx.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return t;
  }
  const cobbleMap = stoneTexture(111);
  const wallMap = stoneTexture(87);
  const slabMap = stoneTexture(92);
  const groundMat = new THREE.MeshStandardMaterial({
    map: cobbleMap, color: 0xaaa49a, roughness: .97, metalness: .0
  });
  const sideMat = new THREE.MeshStandardMaterial({
    map: wallMap, color: 0xaba69d, roughness: .99, metalness: .0, flatShading: false
  });
  const darkStone = new THREE.MeshStandardMaterial({
    map: slabMap, color: 0xc3bdb0, roughness: .98, metalness: .0,
    side: THREE.DoubleSide, flatShading: true
  });
  const edgeMat = new THREE.MeshStandardMaterial({
    color: 0x344957, roughness: .97, metalness: .02
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xa99a79, metalness: .1, roughness: .86,
    emissive: 0x342c1a, emissiveIntensity: .13
  });
  const runeMat = new THREE.MeshBasicMaterial({
    color: 0xb0e5db, transparent: true, opacity: .88,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });

  // Replace initial procedural backup maps with photographic medieval masonry
  // once locally bundled licensed textures are ready.
  const texLoader=new THREE.TextureLoader();
  texLoader.load("./assets/textures/stone-masonry.webp",tex=>{
    tex.colorSpace=THREE.SRGBColorSpace;
    tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
    tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    const materials=[groundMat,sideMat,darkStone];
    materials.forEach((mat,i)=>{
      const copy=tex.clone();
      copy.wrapS=copy.wrapT=THREE.RepeatWrapping;
      copy.repeat.set(i===2?.34:1,i===2?.34:1);
      copy.colorSpace=THREE.SRGBColorSpace;
      copy.anisotropy=tex.anisotropy;
      copy.needsUpdate=true;
      mat.map=copy;
      mat.needsUpdate=true;
    });
  },undefined,()=>{/* the procedural stone texture is the offline fallback */});
  texLoader.load("./assets/textures/stone-height.webp",tex=>{
    tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
    [groundMat,sideMat,darkStone].forEach((mat,i)=>{
      const copy=tex.clone();
      copy.wrapS=copy.wrapT=THREE.RepeatWrapping;
      copy.repeat.set(i===2?.34:1,i===2?.34:1);
      copy.needsUpdate=true;
      mat.bumpMap=copy;
      mat.bumpScale=i===2?.105:.045;
      mat.needsUpdate=true;
    });
  });
  const key = new THREE.DirectionalLight(0xb5cad7, 2.6);
  key.position.set(-18, 26, -7);
  key.target.position.set(0, 0, -28);
  scene.add(key.target);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, {left:-12,right:12,top:47,bottom:-47,near:.5,far:100});
  key.shadow.normalBias = .035;
  key.shadow.bias = -.0002;
  key.shadow.radius = 2;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xd5a68b, .72);
  fill.position.set(14, 4, -60);
  scene.add(fill);
  scene.add(new THREE.HemisphereLight(0xb7c5c5, 0x222329, 1.05));
  const faceLight = new THREE.DirectionalLight(0xf5dac4, 1.25);
  faceLight.position.set(0, 14, 28);
  scene.add(faceLight);
  const altarLight = new THREE.PointLight(0x9fd7cf, 9.5, 19, 2);
  altarLight.position.set(0, 6.8, -53.2);
  scene.add(altarLight);

  // Chipped, bevelled polygon stones rather than rows of identical flat boxes.
  // Eight instanced batches keep the full bridge practical on an iPad.
  function weatheredBlock(width, length, depth) {
    const outline = new THREE.Shape();
    const corners = [[-.5,-.5],[0,-.5],[.5,-.5],[.5,0],[.5,.5],[0,.5],[-.5,.5],[-.5,0]];
    corners.forEach(([x,y],i)=>{
      const px=(x+range(-.045,.045))*width, py=(y+range(-.045,.045))*length;
      i ? outline.lineTo(px,py) : outline.moveTo(px,py);
    });
    outline.closePath();
    const geo=new THREE.ExtrudeGeometry(outline,{depth,steps:1,bevelEnabled:true,
      bevelThickness:.035,bevelSize:.045,bevelSegments:2,curveSegments:1});
    geo.rotateX(-Math.PI/2);
    geo.translate(0,-depth,0);
    return geo;
  }
  const foundation=new THREE.Mesh(new THREE.BoxGeometry(5.65,1.15,76),sideMat);
  foundation.position.set(0,-.88,-17.5);
  foundation.receiveShadow=true;
  scene.add(foundation);
  const dummy=new THREE.Object3D(),stoneTint=new THREE.Color();
  for(let variant=0;variant<8;variant++){
    const positions=[];
    for(let row=0;row<94;row++)for(let col=0;col<5;col++){
      if((row*5+col)%8===variant)positions.push([row,col]);
    }
    const batch=new THREE.InstancedMesh(weatheredBlock(.99,.73,.21),groundMat,positions.length);
    positions.forEach(([row,col],i)=>{
      dummy.position.set((col-2)*1.035+(row%2?.09:-.09)+range(-.025,.025),
        -.055+range(-.026,.028),20-row*.8+range(-.025,.025));
      dummy.rotation.set(range(-.027,.027),range(-.045,.045),range(-.025,.025));
      dummy.scale.set(range(.94,1.04),range(.9,1.18),range(.94,1.04));
      dummy.updateMatrix();batch.setMatrixAt(i,dummy.matrix);
      stoneTint.setHSL(range(.075,.115),range(.03,.09),range(.58,.86));
      batch.setColorAt(i,stoneTint);
    });
    batch.castShadow=true;batch.receiveShadow=true;scene.add(batch);
  }
  const parapetGeo=weatheredBlock(.58,1.35,.48);
  const parapetTransforms=[];
  for(let row=0;row<53;row++)for(const side of [-1,1]){
    const z=20-row*1.42;
    const courses=(row%11===4||row%13===7)?1:2;
    for(let course=0;course<courses;course++){
      dummy.position.set(side*2.82+range(-.06,.06),.36+course*.45,z+range(-.06,.06));
      dummy.rotation.set(range(-.035,.035),range(-.055,.055),side*range(-.035,.035));
      dummy.scale.set(1,range(.88,1.08),1);
      dummy.updateMatrix();parapetTransforms.push(dummy.matrix.clone());
    }
  }
  // Same stone geometry and transforms, now in one draw call.
  const parapetBatch=new THREE.InstancedMesh(parapetGeo,sideMat,parapetTransforms.length);
  parapetTransforms.forEach((matrix,i)=>parapetBatch.setMatrixAt(i,matrix));
  parapetBatch.castShadow=true;parapetBatch.receiveShadow=true;
  scene.add(parapetBatch);
  // The broad landing physically joins the narrow bridge to the standing stone.
  const landing=new THREE.Mesh(new THREE.CylinderGeometry(7.2,6.6,1.5,14),sideMat);
  landing.position.set(0,-.82,-55.8);landing.receiveShadow=true;landing.castShadow=true;scene.add(landing);
  const landingTop=new THREE.Mesh(new THREE.CylinderGeometry(7.08,7.08,.18,14),groundMat);
  landingTop.position.set(0,-.06,-55.8);landingTop.receiveShadow=true;scene.add(landingTop);
  // Buttresses and ruined uprights make the bridge feel built and heavy.
  for(let i=0;i<7;i++)for(const side of [-1,1]){
    const support=new THREE.Mesh(new THREE.BoxGeometry(1.15,4.6,1.8),sideMat);
    support.position.set(side*2.55,-2.7,13-i*10.7);support.rotation.z=side*.1;
    support.castShadow=true;support.receiveShadow=true;scene.add(support);
    if(i%2===0){
      const pillar=new THREE.Mesh(weatheredBlock(.95,1.0,range(2.2,3.9)),sideMat);
      pillar.position.set(side*3.55,2.8,12-i*10.7);pillar.rotation.z=side*range(.025,.065);
      pillar.castShadow=true;pillar.receiveShadow=true;scene.add(pillar);
    }
  }
  // A few independent heavy monoliths anchor the world and sell its scale.
  const rockGeo = new THREE.IcosahedronGeometry(1, 2);
  const distantRocks = [];
  for (let i = 0; i < 22; i++) {
    const radius = range(.9, 4.5);
    const r = new THREE.Mesh(rockGeo, sideMat);
    const side = i % 2 ? -1 : 1;
    r.position.set(side * range(24, 70), range(-20, 30), range(-160, -8));
    r.scale.set(radius * range(.6, 1.5), radius * range(.4, 1.8), radius * range(.5, 1.4));
    r.rotation.set(range(-3, 3), range(-3, 3), range(-3, 3));
    r.userData.speed = range(-.00045, .00045);
    distantRocks.push(r);
    scene.add(r);
  }

  // Real depth in a cosmic sky, not another disconnected 2D illustration.
  const skyPositions = new Float32Array(2200 * 3);
  const skyColors = new Float32Array(2200 * 3);
  for (let i = 0; i < 2200; i++) {
    let x = range(-340, 340), y = range(-185, 240), z = range(-360, -100);
    skyPositions[i * 3] = x;
    skyPositions[i * 3 + 1] = y;
    skyPositions[i * 3 + 2] = z;
    const c = new THREE.Color().setHSL(range(.53, .66), range(.06, .25), range(.58, 1.0));
    skyColors[i * 3] = c.r;
    skyColors[i * 3 + 1] = c.g;
    skyColors[i * 3 + 2] = c.b;
  }
  const skyGeo = new THREE.BufferGeometry();
  skyGeo.setAttribute("position", new THREE.BufferAttribute(skyPositions, 3));
  skyGeo.setAttribute("color", new THREE.BufferAttribute(skyColors, 3));
  scene.add(new THREE.Points(skyGeo,
    new THREE.PointsMaterial({ size: .8, vertexColors: true,
      transparent: true, opacity: .83, sizeAttenuation: true })));

  // Distance haze is a procedural aurora-like scatter (restrained, atmospheric).
  function mistPlane() {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 256;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(280, 116, 16, 256, 128, 230);
    g.addColorStop(0, "rgba(77,119,133,.29)");
    g.addColorStop(.44, "rgba(41,70,94,.11)");
    g.addColorStop(1, "rgba(8,18,30,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 256);
    const t = new THREE.CanvasTexture(c);
    const m = new THREE.MeshBasicMaterial({
      map: t, transparent: true, opacity: .55, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(250, 135), m);
    mesh.position.set(0, 18, -130);
    scene.add(mesh);
  }
  mistPlane();

  const groundMist=[];
  const mistCanvas=document.createElement("canvas");
  mistCanvas.width=256;mistCanvas.height=128;
  const mistCtx=mistCanvas.getContext("2d");
  for(let i=0;i<26;i++){
    const x=range(30,226),y=range(38,90),r=range(22,65);
    const haze=mistCtx.createRadialGradient(x,y,0,x,y,r);
    haze.addColorStop(0,"rgba(144,166,174,.16)");haze.addColorStop(1,"rgba(144,166,174,0)");
    mistCtx.fillStyle=haze;mistCtx.fillRect(0,0,256,128);
  }
  const mistMap=new THREE.CanvasTexture(mistCanvas);
  for(let i=0;i<8;i++){
    const mist=new THREE.Mesh(new THREE.PlaneGeometry(15,3.6),new THREE.MeshBasicMaterial({
      map:mistMap,transparent:true,opacity:.23,depthWrite:false,side:THREE.DoubleSide
    }));
    mist.position.set(range(-2,2),.35,12-i*9.5);
    mist.userData.origin=mist.position.x;mist.userData.phase=range(0,6.28);
    groundMist.push(mist);scene.add(mist);
  }

  // A heavy, irregular carved standing stone with REAL 3D depth (not an AI image).
  const stoneOutline = new THREE.Shape();
  stoneOutline.moveTo(-4.0, .0);
  stoneOutline.lineTo(-4.8, 2.0);
  stoneOutline.lineTo(-4.55, 7.85);
  stoneOutline.lineTo(-3.72, 10.2);
  stoneOutline.lineTo(-2.18, 11.15);
  stoneOutline.lineTo(.7, 11.34);
  stoneOutline.lineTo(3.35, 10.72);
  stoneOutline.lineTo(4.38, 8.05);
  stoneOutline.lineTo(4.55, 3.12);
  stoneOutline.lineTo(3.9, 0);
  stoneOutline.closePath();
  const standingStone = new THREE.Mesh(new THREE.ExtrudeGeometry(stoneOutline, {
    depth: 1.95,
    bevelEnabled: true,
    bevelThickness: .27,
    bevelSize: .31,
    bevelSegments: 2,
    steps: 1,
    curveSegments: 1
  }), darkStone);
  standingStone.position.z = -56.8;
  standingStone.rotation.y = .015;
  standingStone.castShadow = true;
  standingStone.receiveShadow = true;
  scene.add(standingStone);
  // Stone feet embedded in the bridge.
  for (const side of [-1, 1]) {
    const stoneFoot = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 1.15, 2.8), sideMat);
    stoneFoot.position.set(side * 3.85, -.05, -55.3);
    stoneFoot.rotation.y = side * .17;
    scene.add(stoneFoot);
  }
  // Two real stone braziers echo the warm firelight of the approved portal gate.
  const flameMat = new THREE.MeshBasicMaterial({
    color:0xffb15c,transparent:true,opacity:.85,
    blending:THREE.AdditiveBlending,depthWrite:false
  });
  const torches=[];
  for(const side of [-1,1]){
    const brazier=new THREE.Mesh(
      new THREE.CylinderGeometry(.55,.44,.37,10),
      new THREE.MeshStandardMaterial({color:0x4c4a43,roughness:.95,metalness:.15})
    );
    brazier.position.set(side*4.08,1.1,-53.65);
    scene.add(brazier);
    const flame=new THREE.Mesh(new THREE.ConeGeometry(.25,1.05,9),flameMat);
    flame.position.set(side*4.08,1.76,-53.65);
    flame.userData.baseY=flame.position.y;
    scene.add(flame);torches.push(flame);
    const warmth=new THREE.PointLight(0xfca25e,5.5,14,2);
    warmth.position.set(side*4.08,1.85,-53.5);
    scene.add(warmth);
  }
  const slabZ = -54.52;
  const centerY = 5.8;
  const bezel = new THREE.Mesh(
    new THREE.TorusGeometry(3.43, .12, 8, 80), goldMat);
  bezel.position.set(0, centerY, slabZ + .09);
  scene.add(bezel);
  const carvedGroove = new THREE.Mesh(
    new THREE.TorusGeometry(3.88, .023, 8, 80), edgeMat);
  carvedGroove.position.set(0, centerY, slabZ + .1);
  scene.add(carvedGroove);
  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.0, .055, 8, 80), goldMat);
  innerRing.position.set(0, centerY, slabZ + .13);
  scene.add(innerRing);
  const centre = new THREE.Mesh(
    new THREE.CircleGeometry(1.2,48),
    new THREE.MeshStandardMaterial({
      map:slabMap, color:0x8d8d84, metalness:0,roughness:.99,
      side:THREE.DoubleSide
    })
  );
  centre.position.set(0,centerY,slabZ+.13);
  scene.add(centre);
  // Fine stone fissures are geometric (in 3D), not painted fake runes.
  for (let i = 0; i < 27; i++) {
    const a = range(0, Math.PI * 2);
    const rad = range(3.9, 4.65);
    const x = Math.cos(a) * rad, y = centerY + Math.sin(a) * rad;
    const points = [
      new THREE.Vector3(x, y, slabZ + .02),
      new THREE.Vector3(x + range(-.15, .15), y + range(-.3, .3), slabZ + .03),
      new THREE.Vector3(x + range(-.22, .22), y + range(-.55, .55), slabZ + .05)
    ];
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(points),
      new THREE.LineBasicMaterial({ color: 0x192b2f, opacity: .8, transparent: true })
    );
    scene.add(line);
  }

  // Deliberately draw rune glyphs as hand-chiselled vector strokes. Unicode
  // rune fonts are missing on some iPads AND Chrome Linux, leaving blank sockets.
  const runeLines = {
    "ᚠ":[[[.31,.12],[.31,.89]],[[.31,.18],[.74,.18]],[[.31,.49],[.68,.49]]],
    "ᚹ":[[[.29,.11],[.29,.9]],[[.29,.13],[.75,.34],[.29,.55]]],
    "ᛉ":[[[.5,.11],[.5,.9]],[[.5,.49],[.21,.19]],[[.5,.49],[.79,.19]]],
    "ᚱ":[[[.3,.11],[.3,.9]],[[.3,.14],[.7,.14],[.73,.4],[.3,.52]],[[.31,.52],[.76,.89]]],
    "ᛚ":[[[.31,.1],[.31,.89]],[[.31,.15],[.74,.49]]],
    "ᛟ":[[[.5,.11],[.79,.48],[.5,.73],[.21,.48],[.5,.11]],[[.21,.48],[.12,.91]],[[.79,.48],[.88,.91]]],
    "ᚨ":[[[.31,.09],[.31,.9]],[[.31,.30],[.78,.14]],[[.31,.59],[.77,.42]]],
    "ᛞ":[[[.2,.15],[.2,.86],[.8,.15],[.8,.86],[.2,.15]]],
    "ᛃ":[[[.15,.27],[.42,.12],[.42,.47]],[[.85,.73],[.58,.88],[.58,.53]]],
    "ᛏ":[[[.5,.12],[.5,.89]],[[.13,.39],[.5,.12],[.87,.39]]],
    "ᛒ":[[[.28,.12],[.28,.88]],[[.28,.12],[.76,.32],[.28,.50],[.76,.70],[.28,.88]]]
  };
  function runeTexture(symbol) {
    const c = document.createElement("canvas");
    c.width=c.height=256;
    const ctx=c.getContext("2d");
    ctx.clearRect(0,0,256,256);
    const halo=ctx.createRadialGradient(128,128,12,128,128,121);
    halo.addColorStop(0,"rgba(141,222,207,.18)");
    halo.addColorStop(.56,"rgba(88,170,164,.065)");
    halo.addColorStop(1,"rgba(48,92,108,0)");
    ctx.fillStyle=halo;ctx.fillRect(0,0,256,256);
    const lines=runeLines[symbol]||runeLines["ᛟ"];
    ctx.lineCap="square";ctx.lineJoin="miter";
    for(const line of lines){
      const stroke=(color,width,blur)=>{
        ctx.beginPath();line.forEach(([x,y],i)=>{
          const px=35+x*184,py=24+y*204;
          i?ctx.lineTo(px,py):ctx.moveTo(px,py);
        });
        ctx.shadowColor="#a3eed6";ctx.shadowBlur=blur;
        ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
      };
      stroke("rgba(14,37,40,.9)",23,0);
      stroke("rgba(153,227,207,.68)",12,9);
      stroke("rgba(234,238,202,.86)",5,2);
    }
    const tex=new THREE.CanvasTexture(c);
    tex.colorSpace=THREE.SRGBColorSpace;
    return tex;
  }
  const runeMeshes = [];
  const runeGroup = new THREE.Group();
  scene.add(runeGroup);
  let selectedLocations = [];
  let selectedSignature = "";
  let selectRune = () => {};
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  function makeRunes(locations) {
    for (const node of runeGroup.children.slice()) {
      node.traverse(obj => { if (obj.geometry) obj.geometry.dispose(); if (obj.material?.map) obj.material.map.dispose(); if (obj.material && obj.material !== goldMat) obj.material.dispose(); });
      runeGroup.remove(node);
    }
    runeMeshes.length = 0;
    const list = locations.slice(0, 16);
    list.forEach((place, i) => {
      const angle = -Math.PI / 2 + (i * 2 * Math.PI / list.length);
      const rad = 3.06;
      const x = Math.cos(angle) * rad;
      const y = centerY + Math.sin(angle) * rad;
      const node = new THREE.Group();
      node.position.set(x, y, slabZ + .21);
      node.userData.placeId = place.id;
      const recess = new THREE.Mesh(
        new THREE.CircleGeometry(.54, 32),
        new THREE.MeshStandardMaterial({
          color: 0x15272d, metalness: .2, roughness: .84,
          emissive: 0x0a2023, emissiveIntensity: .55
        })
      );
      recess.position.z = 0.0;
      node.add(recess);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(.57, .06, 8, 32),
        goldMat
      );
      ring.position.z = .035;
      node.add(ring);
      const rune = new THREE.Mesh(
        new THREE.PlaneGeometry(.88, .88),
        new THREE.MeshBasicMaterial({
          map: runeTexture(place.rune || "ᛟ"), transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false, side: THREE.DoubleSide
        })
      );
      rune.position.z = .082;
      node.add(rune);
      const hit = new THREE.Mesh(
        new THREE.CircleGeometry(.66, 28),
        new THREE.MeshBasicMaterial({
          visible: false, side: THREE.DoubleSide, depthWrite: false
        })
      );
      hit.position.z = .19;
      hit.userData.placeId = place.id;
      node.add(hit);
      runeMeshes.push(hit);
      runeGroup.add(node);
    });
  }
  const endSigil = new THREE.Mesh(
    new THREE.PlaneGeometry(2.0, 2.0),
    new THREE.MeshBasicMaterial({
      map: runeTexture("ᛟ"), transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false
    })
  );
  endSigil.position.set(0, centerY, slabZ + .3);
  scene.add(endSigil);

  let phase = "off";
  let progress = 0;
  let goal = 0;
  let lastTick = 0;
  let frameId = null;
  let bobImpulse = 0;
  let stepSerial = 0;
  let resolutionScale=1, slowFrames=0, renderWidth=0, renderHeight=0, pixelRatio=0;
  const reducedMotion=matchMedia("(prefers-reduced-motion: reduce)").matches;

  function resize() {
    const parent = canvas.parentElement;
    if (!parent || phase === "off") return;
    const w = Math.max(1, parent.clientWidth);
    const h = Math.max(1, parent.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const ratio=Math.max(.45,Math.min(window.devicePixelRatio||1,1.2,Math.sqrt(1500000/(w*h)))*resolutionScale);
    if(Math.abs(ratio-pixelRatio)>.01){renderer.setPixelRatio(ratio);pixelRatio=ratio;}
    if(w!==renderWidth||h!==renderHeight){renderer.setSize(w,h,false);renderWidth=w;renderHeight=h;}
  }
  function animate(t) {
    frameId=null;
    if(phase==="off"||document.hidden)return;
    frameId=requestAnimationFrame(animate);
    const movingNow=Math.abs(goal-progress)>.0005||Math.abs(bobImpulse)>.005;
    const interval=movingNow?15:32;
    if(lastTick&&t-lastTick<interval)return;
    const elapsed=lastTick?t-lastTick:16.7;
    const delta=Math.min(.25,Math.max(.001,elapsed/1000));
    lastTick=t;
    // Reduce render size only after sustained slow frames. Animation speed uses
    // elapsed time, so low FPS no longer makes every footstep crawl.
    if(elapsed>52)slowFrames++;else slowFrames=Math.max(0,slowFrames-1);
    if(slowFrames>=10&&resolutionScale>.56){resolutionScale=Math.max(.55,resolutionScale*.83);slowFrames=0;resize();}
    progress=reducedMotion?goal:progress+(goal-progress)*(1-Math.exp(-delta*8.8));
    if(Math.abs(goal-progress)<.0005)progress=goal;
    bobImpulse*=Math.pow(.025,delta);
    const baseZ = 17.5 - progress * 60 + (phase==="slab" ? Math.max(0,1-camera.aspect)*7 : 0);
    const moving=Math.min(1,Math.abs(goal-progress)*38);
    const stride=progress*60/1.35*Math.PI*2;
    const bob = Math.sin(stride*2)*.025*moving + bobImpulse*.035;
    camera.position.set(
      Math.sin(stride)*.025*moving + bobImpulse*.02,
      1.87 + bob + .1 * progress,
      baseZ
    );
    const lookY = THREE.MathUtils.lerp(1.88, centerY - .18, THREE.MathUtils.smoothstep(progress, .63, 1));
    camera.lookAt(0, lookY, -55);
    for (const rock of distantRocks) rock.rotation.y += rock.userData.speed * delta * 50;
    for(const mist of groundMist){
      mist.position.x=mist.userData.origin+Math.sin(t*.00013+mist.userData.phase)*1.3;
      mist.material.opacity=.18+Math.sin(t*.00019+mist.userData.phase)*.035;
    }
    for(const [i,flame] of torches.entries()){
      flame.scale.y=.8+Math.sin(t*.006+i*2.8)*.11+Math.sin(t*.013+i)*.07;
      flame.position.y=flame.userData.baseY+Math.sin(t*.009+i)*.07;
    }
    endSigil.material.opacity = .85 + Math.sin(t * .001) * .12;
    for (const node of runeGroup.children) node.rotation.z = Math.sin(t * .0008 + node.position.x) * .009;
    renderer.render(scene, camera);
  }
  function ensureLoop() {
    if(!frameId&&phase!=="off"&&!document.hidden){lastTick=0;frameId=requestAnimationFrame(animate);}
  }
  function setPhase(next) {
    phase = next === "walk" || next === "slab" ? next : "off";
    canvas.hidden = phase === "off";
    if (phase === "off") {
      if(frameId)cancelAnimationFrame(frameId);
      frameId=null;
      return;
    }
    const mount = el(phase + "Stage");
    if (mount && canvas.parentElement !== mount) mount.appendChild(canvas);
    canvas.style.pointerEvents = phase === "slab" ? "auto" : "none";
    if (phase === "slab") goal = 1;
    else if (goal > .98) goal = 0;
    resize();
    ensureLoop();
  }
  function step(p) {
    const next = Math.max(0, Math.min(1, p));
    if (next < goal) progress = next;
    goal = next;
    bobImpulse = stepSerial++ % 2 ? -.7 : .7;
  }
  function setLocations(places, handler) {
    if (Array.isArray(places)) {
      selectRune = typeof handler === "function" ? handler : () => {};
      const sig = places.slice(0, 16).map(p => p.id + ":" + p.rune).join("|");
      if (sig !== selectedSignature) {
        selectedLocations = places;
        selectedSignature = sig;
        makeRunes(selectedLocations);
      }
    }
  }
  function onPointer(event) {
    if (phase !== "slab" || !runeMeshes.length) return;
    const box = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - box.left) / box.width) * 2 - 1;
    pointer.y = -((event.clientY - box.top) / box.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(runeMeshes, false);
    if (hits.length) {
      event.preventDefault();
      selectRune(hits[0].object.userData.placeId);
    }
  }
  canvas.addEventListener("pointerdown", onPointer);
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden){if(frameId)cancelAnimationFrame(frameId);frameId=null;}
    else if(phase!=="off"){resize();ensureLoop();}
  });
  canvas.addEventListener("webglcontextlost",event=>{
    event.preventDefault();
    setPhase("off");document.body.classList.remove("world3d-ready");
    window.portal3d=null;canvas.remove();
  });
  // Allows physical tap-target QA on real screens and automated visual regression.
  function getRuneCenters() {
    const bounds = canvas.getBoundingClientRect();
    return runeGroup.children.map(node => {
      const p = node.position.clone().project(camera);
      return {
        id: node.userData.placeId,
        x: bounds.left + (p.x + 1) / 2 * bounds.width,
        y: bounds.top + (1 - p.y) / 2 * bounds.height
      };
    });
  }
  const api = { setPhase, step, setLocations, resize, getRuneCenters,
    getRenderStats:()=>({calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,pixelRatio,shadowAutoUpdate:renderer.shadowMap.autoUpdate,parapetBlocks:parapetTransforms.length}),
    get active() { return phase !== "off"; } };
  document.body.classList.add("world3d-ready");
  window.portal3d = api;
  window.dispatchEvent(new Event("portal3dready"));
})();

