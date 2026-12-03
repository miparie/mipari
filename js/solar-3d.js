// =========================================
// 태양계 3D (Three.js r147)
//
// 구성
//   1. 천체 데이터        PLANETS / SUN_INFO
//   2. 절차적 텍스처      이미지 파일 없이 캔버스로 행성 표면을 그림
//   3. 장면 만들기        배경(성운·별), 태양(셰이더+빛번짐), 행성, 고리, 달, 소행성대
//   4. 조작              궤도 카메라, 클릭 선택, 카메라 이동·따라가기
//   5. 화면 UI           조작 패널, 정보 패널, 이름표, 바로 가기
//   6. 애니메이션 루프
//
// 거리와 크기는 실제 비율이 아니라 보기 좋게 줄인 값입니다.
// =========================================

(function () {
  "use strict";

  const stage = document.getElementById("stage");
  const canvas = document.getElementById("space");
  const msg = document.getElementById("stageMsg");

  // Three.js 를 불러오지 못했거나 WebGL 을 쓸 수 없을 때
  function fail(text) {
    msg.hidden = false;
    msg.textContent = text;
  }
  if (typeof THREE === "undefined" || !THREE.OrbitControls) {
    fail("3D 라이브러리(Three.js)를 불러오지 못했습니다. 인터넷 연결을 확인한 뒤 새로고침해 주세요.");
    return;
  }
  const testGl = document.createElement("canvas").getContext("webgl");
  if (!testGl) {
    fail("이 브라우저에서는 3D(WebGL)를 사용할 수 없습니다.");
    return;
  }

  // ---------- 1. 천체 데이터 ----------
  //  dist: 태양에서 거리(장면 단위)  r: 반지름  period: 공전 주기(지구=1)
  //  spin: 자전 속도(장면용)  tilt: 자전축 기울기(도)
  const PLANETS = [
    { key: "mercury", ko: "수성", en: "MERCURY", type: "지구형", dist: 14, r: 0.5, period: 0.24, spin: 0.15, tilt: 0.03,
      au: "0.39 AU", size: "4,879 km", year: "88일", day: "약 59일",
      desc: "태양에 가장 가깝고 가장 작은 행성. 대기가 거의 없어 낮과 밤의 온도 차가 큽니다." },
    { key: "venus", ko: "금성", en: "VENUS", type: "지구형", dist: 19, r: 0.95, period: 0.62, spin: -0.08, tilt: 177,
      au: "0.72 AU", size: "12,104 km", year: "225일", day: "약 243일 (거꾸로 자전)",
      desc: "두꺼운 이산화탄소 대기의 온실 효과로 가장 뜨거운 행성입니다." },
    { key: "earth", ko: "지구", en: "EARTH", type: "지구형", dist: 25, r: 1, period: 1, spin: 0.6, tilt: 23.4,
      au: "1 AU", size: "12,756 km", year: "365일", day: "24시간",
      desc: "액체 상태의 물과 생명이 있는 것으로 알려진 유일한 행성입니다." },
    { key: "mars", ko: "화성", en: "MARS", type: "지구형", dist: 31, r: 0.7, period: 1.88, spin: 0.58, tilt: 25,
      au: "1.52 AU", size: "6,792 km", year: "687일", day: "24시간 37분",
      desc: "산화철 때문에 붉게 보이는 행성. 태양계에서 가장 높은 화산이 있습니다." },
    { key: "jupiter", ko: "목성", en: "JUPITER", type: "목성형", dist: 52, r: 3, period: 11.86, spin: 1.4, tilt: 3,
      au: "5.2 AU", size: "142,984 km", year: "11.9년", day: "9시간 56분",
      desc: "태양계에서 가장 큰 행성. 거대한 폭풍인 대적점이 있습니다." },
    { key: "saturn", ko: "토성", en: "SATURN", type: "목성형", dist: 68, r: 2.6, period: 29.46, spin: 1.3, tilt: 26.7,
      au: "9.5 AU", size: "120,536 km", year: "29.5년", day: "10시간 34분",
      desc: "얼음과 암석 조각으로 된 아름다운 고리가 있는 행성입니다." },
    { key: "uranus", ko: "천왕성", en: "URANUS", type: "목성형", dist: 82, r: 1.6, period: 84, spin: -0.9, tilt: 97.8,
      au: "19.2 AU", size: "51,118 km", year: "84년", day: "17시간 14분",
      desc: "자전축이 거의 옆으로 누워 있어 굴러가듯 공전하는 행성입니다." },
    { key: "neptune", ko: "해왕성", en: "NEPTUNE", type: "목성형", dist: 94, r: 1.55, period: 164.8, spin: 0.95, tilt: 28.3,
      au: "30.1 AU", size: "49,528 km", year: "165년", day: "16시간 6분",
      desc: "태양에서 가장 먼 행성. 태양계에서 가장 강한 바람이 붑니다." }
  ];
  const SUN_INFO = {
    key: "sun", ko: "태양", en: "SUN", type: "항성",
    size: "1,392,700 km", temp: "약 5,500℃", age: "약 46억 년",
    desc: "태양계의 중심 별. 태양계 전체 질량의 약 99.8%를 차지하며, 핵융합으로 빛과 열을 냅니다."
  };
  const SUN_R = 6;
  const EARTH_YEAR_SEC = 30; // 1× 속도에서 지구가 한 바퀴 도는 시간(초)

  // 같은 결과가 나오는 난수 (새로고침해도 행성 무늬가 같게)
  let seed = 20261203;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // ---------- 2. 절차적 텍스처 ----------
  function canvasTex(w, h, draw) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 4;
    return t;
  }

  // 울퉁불퉁한 암석 행성 (수성, 화성, 달)
  function rockyTex(base, spots, craters) {
    return canvasTex(1024, 512, (g, w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 1400; i++) {            // 얼룩
        g.globalAlpha = 0.05 + rand() * 0.12;
        g.fillStyle = spots[(rand() * spots.length) | 0];
        g.beginPath();
        g.ellipse(rand() * w, rand() * h, 4 + rand() * 40, 3 + rand() * 22, 0, 0, Math.PI * 2);
        g.fill();
      }
      for (let i = 0; i < craters; i++) {         // 충돌 구덩이
        const x = rand() * w, y = h * 0.1 + rand() * h * 0.8, r = 2 + rand() * 9;
        g.globalAlpha = 0.35;
        g.strokeStyle = "rgba(0,0,0,.6)";
        g.lineWidth = 1.5;
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke();
        g.globalAlpha = 0.15;
        g.fillStyle = "#fff";
        g.beginPath(); g.arc(x - r * 0.25, y - r * 0.25, r * 0.6, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
    });
  }

  // 줄무늬 가스 행성 (목성, 토성, 천왕성, 해왕성, 금성 구름)
  function bandTex(colors, turbulence, extra) {
    return canvasTex(1024, 512, (g, w, h) => {
      const phase = rand() * 10;
      for (let y = 0; y < h; y++) {
        const t = y / h;
        const n = Math.sin(t * 22 + phase) * 0.5 + Math.sin(t * 57 + phase * 2) * 0.3 + Math.sin(t * 131) * 0.2;
        const idx = Math.abs(Math.floor((t + n * 0.04) * colors.length * 2)) % colors.length;
        g.fillStyle = colors[idx];
        g.fillRect(0, y, w, 1);
      }
      for (let i = 0; i < 900 * turbulence; i++) {   // 소용돌이 결
        g.globalAlpha = 0.04 + rand() * 0.08;
        g.fillStyle = colors[(rand() * colors.length) | 0];
        g.beginPath();
        g.ellipse(rand() * w, rand() * h, 20 + rand() * 90, 1 + rand() * 4, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
      if (extra) extra(g, w, h);
    });
  }

  function earthTex() {
    return canvasTex(1024, 512, (g, w, h) => {
      const sea = g.createLinearGradient(0, 0, 0, h);
      sea.addColorStop(0, "#0b2a5b"); sea.addColorStop(0.5, "#1d5fa8"); sea.addColorStop(1, "#0b2a5b");
      g.fillStyle = sea;
      g.fillRect(0, 0, w, h);
      const land = ["#2f7d32", "#3d8b37", "#6b8e23", "#8d7a4a", "#a08c5b"];
      for (let c = 0; c < 9; c++) {                     // 대륙 덩어리
        const cx = rand() * w, cy = h * 0.2 + rand() * h * 0.6;
        const spread = 60 + rand() * 110;
        for (let i = 0; i < 260; i++) {
          g.globalAlpha = 0.5 + rand() * 0.5;
          g.fillStyle = land[(rand() * land.length) | 0];
          const a = rand() * Math.PI * 2, d = Math.pow(rand(), 1.6) * spread;
          g.beginPath();
          g.arc(cx + Math.cos(a) * d * 1.4, cy + Math.sin(a) * d * 0.7, 3 + rand() * 12, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.globalAlpha = 1;
      g.fillStyle = "#eef6ff";                          // 극지방 얼음
      g.fillRect(0, 0, w, h * 0.06);
      g.fillRect(0, h * 0.94, w, h * 0.06);
    });
  }

  function cloudTex() {
    return canvasTex(1024, 512, (g, w, h) => {
      for (let i = 0; i < 700; i++) {
        g.globalAlpha = 0.04 + rand() * 0.1;
        g.fillStyle = "#ffffff";
        g.beginPath();
        g.ellipse(rand() * w, h * 0.08 + rand() * h * 0.84, 10 + rand() * 60, 3 + rand() * 12, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
    });
  }

  // 토성 고리: 가로 방향이 고리 안→밖
  function ringTex(alphaScale, tint) {
    return canvasTex(1024, 4, (g, w, h) => {
      for (let x = 0; x < w; x++) {
        const t = x / w;
        let a = 0.35 + 0.45 * Math.sin(t * 40) * Math.sin(t * 13 + 1) + (rand() - 0.5) * 0.3;
        if (t > 0.62 && t < 0.67) a *= 0.1;               // 카시니 간극
        a = Math.max(0, Math.min(1, a)) * alphaScale;
        g.fillStyle = `rgba(${tint},${a.toFixed(3)})`;
        g.fillRect(x, 0, 1, h);
      }
    });
  }

  // 동그란 빛 (별 점, 태양 빛번짐)
  function glowTex(inner, outer) {
    return canvasTex(256, 256, (g, w) => {
      const grad = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      grad.addColorStop(0, inner);
      grad.addColorStop(0.25, outer);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, w, w);
    });
  }

  // 배경 성운 + 은하수
  function skyTex() {
    return canvasTex(2048, 1024, (g, w, h) => {
      g.fillStyle = "#000";
      g.fillRect(0, 0, w, h);
      const clouds = [
        [w * 0.2, h * 0.35, 420, "rgba(139,123,255,0.16)"],
        [w * 0.7, h * 0.6, 520, "rgba(79,209,255,0.10)"],
        [w * 0.45, h * 0.75, 380, "rgba(180,60,140,0.10)"],
        [w * 0.9, h * 0.25, 300, "rgba(139,123,255,0.10)"]
      ];
      clouds.forEach(([x, y, r, c]) => {
        const grad = g.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, c);
        grad.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = grad;
        g.fillRect(0, 0, w, h);
      });
      for (let i = 0; i < 9000; i++) {                  // 은하수 띠의 작은 별
        const x = rand() * w;
        const y = h * 0.5 + Math.sin(x / w * Math.PI * 2) * h * 0.12 + (rand() + rand() + rand() - 1.5) * h * 0.1;
        g.globalAlpha = rand() * 0.6;
        g.fillStyle = rand() > 0.8 ? "#cfd8ff" : "#ffffff";
        g.fillRect(x, y, 1, 1);
      }
      g.globalAlpha = 1;
    });
  }

  // ---------- 3. 장면 만들기 ----------
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 3000);
  const HOME_POS = new THREE.Vector3(0, 105, 195);
  camera.position.copy(HOME_POS);

  const controls = new THREE.OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minDistance = 2;
  controls.maxDistance = 500;
  controls.rotateSpeed = 0.6;

  // 빛
  scene.add(new THREE.AmbientLight(0xffffff, 0.12));
  const sunLight = new THREE.PointLight(0xfff1d6, 1.35, 0, 0);
  scene.add(sunLight);

  // 배경: 성운 구 + 별 점
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1400, 48, 24),
    new THREE.MeshBasicMaterial({ map: skyTex(), side: THREE.BackSide, depthWrite: false })
  );
  scene.add(sky);

  (function addStars() {
    const count = 7000;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const palette = [[1, 1, 1], [0.8, 0.85, 1], [1, 0.92, 0.8], [0.75, 0.7, 1]];
    for (let i = 0; i < count; i++) {
      const r = 500 + rand() * 800;
      const th = rand() * Math.PI * 2, ph = Math.acos(2 * rand() - 1);
      pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      pos[i * 3 + 1] = r * Math.cos(ph);
      pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
      const c = palette[(rand() * palette.length) | 0], b = 0.5 + rand() * 0.5;
      col[i * 3] = c[0] * b; col[i * 3 + 1] = c[1] * b; col[i * 3 + 2] = c[2] * b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    scene.add(new THREE.Points(geo, new THREE.PointsMaterial({
      size: 2.2, map: glowTex("rgba(255,255,255,1)", "rgba(255,255,255,0.4)"),
      vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    })));
  })();

  // 태양: 끓어오르는 표면 셰이더 + 빛번짐
  const sunMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec3 vPos;
      varying vec3 vNormal;
      void main() {
        vPos = position;
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vPos;
      varying vec3 vNormal;
      float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float noise(vec3 x) {
        vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      float fbm(vec3 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
      void main() {
        vec3 p = normalize(vPos) * 3.0;
        float t = fbm(p + vec3(uTime * 0.06)) * 0.6 + fbm(p * 2.2 - vec3(uTime * 0.09)) * 0.4;
        vec3 c = mix(vec3(1.0, 0.32, 0.02), vec3(1.0, 0.78, 0.3), smoothstep(0.25, 0.7, t));
        c = mix(c, vec3(1.0, 0.97, 0.82), smoothstep(0.62, 0.85, t));
        float rim = 1.0 - max(dot(vNormal, vec3(0.0, 0.0, 1.0)), 0.0);
        c += vec3(1.0, 0.45, 0.1) * pow(rim, 2.0) * 0.7;
        gl_FragColor = vec4(c * 1.25, 1.0);
      }`
  });
  const sun = new THREE.Mesh(new THREE.SphereGeometry(SUN_R, 64, 32), sunMat);
  sun.userData = { info: SUN_INFO };
  scene.add(sun);

  const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex("rgba(255,220,150,0.9)", "rgba(255,140,30,0.35)"),
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true
  }));
  sunGlow.scale.set(SUN_R * 7, SUN_R * 7, 1);
  scene.add(sunGlow);

  // 대기 빛 (가장자리가 빛나는 껍질)
  function atmosphere(radius, color, power, intensity) {
    return new THREE.Mesh(
      new THREE.SphereGeometry(radius, 48, 24),
      new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(color) }, uPower: { value: power }, uIntensity: { value: intensity } },
        vertexShader: `
          varying vec3 vNormal; varying vec3 vView;
          void main() {
            vNormal = normalize(normalMatrix * normal);
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vView = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `
          uniform vec3 uColor; uniform float uPower; uniform float uIntensity;
          varying vec3 vNormal; varying vec3 vView;
          void main() {
            float f = pow(1.0 - abs(dot(vNormal, vView)), uPower);
            gl_FragColor = vec4(uColor * f * uIntensity, 1.0);
          }`,
        blending: THREE.AdditiveBlending, transparent: true, depthWrite: false
      })
    );
  }

  // 궤도선
  const orbitLines = new THREE.Group();
  scene.add(orbitLines);
  function addOrbit(radius) {
    const pts = [];
    for (let i = 0; i <= 256; i++) {
      const a = (i / 256) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
    }
    orbitLines.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: 0x8b7bff, transparent: true, opacity: 0.28 })
    ));
  }

  const TEXTURES = {
    mercury: () => rockyTex("#8c8580", ["#6e6862", "#a39d96", "#57524d"], 260),
    venus: () => bandTex(["#e8c98a", "#d9b26f", "#f0d9a6", "#c99c58"], 1.4),
    earth: earthTex,
    mars: () => rockyTex("#b5532a", ["#8e3b1d", "#c96b3c", "#6b2a14", "#d98a5b"], 120),
    jupiter: () => bandTex(["#d8a26b", "#f1dcc0", "#b07a4a", "#e9c59a", "#9c6a43"], 1, (g, w, h) => {
      g.fillStyle = "rgba(190,80,50,0.85)";             // 대적점
      g.beginPath(); g.ellipse(w * 0.65, h * 0.62, 46, 22, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "rgba(240,200,160,0.6)"; g.lineWidth = 4; g.stroke();
    }),
    saturn: () => bandTex(["#e8d29a", "#d9bd7c", "#f3e4bd", "#c9a968"], 0.8),
    uranus: () => bandTex(["#8fe3ea", "#7fd6df", "#9ee8ee", "#76ccd6"], 0.3),
    neptune: () => bandTex(["#3d5fd9", "#4a6fe6", "#2f4fc2", "#5b80ef"], 0.6, (g, w, h) => {
      g.fillStyle = "rgba(20,30,90,0.7)";                // 대흑점
      g.beginPath(); g.ellipse(w * 0.3, h * 0.4, 30, 14, 0, 0, Math.PI * 2); g.fill();
    })
  };
  const ATMOS = {
    venus: ["#ffd9a0", 3, 1.1], earth: ["#5fb4ff", 3.2, 1.4],
    uranus: ["#a8f0ff", 3, 0.9], neptune: ["#6f9bff", 3, 1.1], mars: ["#ff9a6a", 4, 0.5]
  };

  const bodies = [];   // { data, anchor, mesh, pivot, angle0 }
  const pickables = [sun];

  PLANETS.forEach((p, i) => {
    addOrbit(p.dist);

    const pivot = new THREE.Object3D();                 // 태양 둘레를 도는 축
    scene.add(pivot);
    const anchor = new THREE.Object3D();                // 행성 위치
    anchor.position.x = p.dist;
    pivot.add(anchor);
    const tilt = new THREE.Object3D();                  // 자전축 기울기
    tilt.rotation.z = THREE.MathUtils.degToRad(p.tilt);
    anchor.add(tilt);

    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(p.r, 64, 32),
      new THREE.MeshStandardMaterial({ map: TEXTURES[p.key](), roughness: 1, metalness: 0 })
    );
    tilt.add(mesh);

    if (ATMOS[p.key]) tilt.add(atmosphere(p.r * 1.08, ...ATMOS[p.key]));

    if (p.key === "earth") {
      const clouds = new THREE.Mesh(
        new THREE.SphereGeometry(p.r * 1.02, 64, 32),
        new THREE.MeshStandardMaterial({ map: cloudTex(), transparent: true, depthWrite: false, roughness: 1 })
      );
      mesh.add(clouds);
      // 달
      const moonPivot = new THREE.Object3D();
      anchor.add(moonPivot);
      const moon = new THREE.Mesh(
        new THREE.SphereGeometry(0.27, 32, 16),
        new THREE.MeshStandardMaterial({ map: rockyTex("#9a9a9a", ["#7d7d7d", "#b5b5b5", "#666"], 200), roughness: 1 })
      );
      moon.position.x = 2.2;
      moonPivot.add(moon);
      p.moonPivot = moonPivot;
    }

    if (p.key === "saturn" || p.key === "uranus") {
      const inner = p.r * (p.key === "saturn" ? 1.25 : 1.5);
      const outer = p.r * (p.key === "saturn" ? 2.3 : 1.9);
      const geo = new THREE.RingGeometry(inner, outer, 128, 1);
      // 고리 텍스처를 안→밖 방향으로 입히도록 UV 다시 계산
      const pos = geo.attributes.position, uv = geo.attributes.uv, v = new THREE.Vector3();
      for (let k = 0; k < pos.count; k++) {
        v.fromBufferAttribute(pos, k);
        uv.setXY(k, (v.length() - inner) / (outer - inner), 0.5);
      }
      const ring = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
        map: p.key === "saturn" ? ringTex(1, "230,210,160") : ringTex(0.35, "170,230,240"),
        side: THREE.DoubleSide, transparent: true, depthWrite: false
      }));
      ring.rotation.x = -Math.PI / 2;
      tilt.add(ring);
    }

    // 작은 행성도 누르기 쉽게: 보이지 않는 큰 클릭 영역
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(Math.max(p.r * 1.6, 1.4), 12, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    anchor.add(hit);
    hit.userData = { info: p };
    pickables.push(hit);

    const angle0 = i * 2.4 + 0.6;                       // 처음 위치를 골고루 흩어 놓기
    pivot.rotation.y = angle0;
    bodies.push({ data: p, anchor, mesh, pivot, angle0 });
  });

  // 소행성대 (화성과 목성 사이)
  const belt = (function () {
    const count = 1800;
    const geo = new THREE.IcosahedronGeometry(0.14, 0);
    const mat = new THREE.MeshStandardMaterial({ color: 0x8a8178, roughness: 1, flatShading: true });
    const inst = new THREE.InstancedMesh(geo, mat, count);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), e = new THREE.Euler(), t = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2, r = 37 + (rand() + rand()) * 3.5;
      t.set(Math.cos(a) * r, (rand() - 0.5) * 1.4, Math.sin(a) * r);
      e.set(rand() * 6, rand() * 6, rand() * 6);
      q.setFromEuler(e);
      const k = 0.4 + rand() * 1.4;
      s.set(k, k * (0.6 + rand() * 0.6), k);
      m.compose(t, q, s);
      inst.setMatrixAt(i, m);
    }
    scene.add(inst);
    return inst;
  })();

  // 빛번짐(블룸) 후처리
  const composer = new THREE.EffectComposer(renderer);
  composer.addPass(new THREE.RenderPass(scene, camera));
  const bloom = new THREE.UnrealBloomPass(new THREE.Vector2(1, 1), 1.1, 0.55, 0.88);
  composer.addPass(bloom);

  // ---------- 4. 조작: 선택 · 카메라 이동 · 따라가기 ----------
  let focus = null;               // 지금 따라가는 천체 { info, object }
  let tween = null;               // 카메라 이동 중 정보
  const lastFocusPos = new THREE.Vector3();
  const tmp = new THREE.Vector3();

  function objectFor(info) {
    if (info.key === "sun") return sun;
    return bodies.find(b => b.data.key === info.key).anchor;
  }

  function flyTo(info) {
    const obj = info ? objectFor(info) : null;
    const radius = info ? (info.key === "sun" ? SUN_R : info.r) : 0;
    const dist = info ? radius * (info.key === "saturn" ? 8 : 6) + 4 : 0;
    // 지금 보는 방향을 유지하며 다가가기
    const dir = camera.position.clone().sub(controls.target).normalize();
    if (dir.y < 0.15) dir.y = 0.15;
    dir.normalize();
    tween = {
      t: 0,
      dur: 1.4,
      fromPos: camera.position.clone(),
      fromTarget: controls.target.clone(),
      obj,
      offset: info ? dir.multiplyScalar(dist) : null
    };
    focus = info ? { info, object: obj } : null;
    if (obj) obj.getWorldPosition(lastFocusPos);
  }

  function select(info) {
    flyTo(info);
    showInfo(info);
    if (info && info.key !== "sun" && typeof playPlanetSfx === "function") playPlanetSfx(info.key);
  }

  // 클릭(드래그가 아닌 짧은 누름)으로 천체 고르기
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let downAt = null;
  canvas.addEventListener("pointerdown", e => { downAt = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener("pointerup", e => {
    if (!downAt || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 5) return;
    const rect = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(pickables, false)[0];
    if (hit) select(hit.object.userData.info);
  });

  // ---------- 5. 화면 UI ----------
  const $ = id => document.getElementById(id);
  let playing = true;
  let speed = 1;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduceMotion) { speed = 0.5; $("speed").value = 0.5; }

  function paintSpeed() { $("speedVal").textContent = speed + "×"; }
  $("speed").addEventListener("input", e => { speed = Number(e.target.value); paintSpeed(); });
  paintSpeed();

  $("playBtn").addEventListener("click", () => {
    playing = !playing;
    $("playBtn").textContent = playing ? "⏸ 일시정지" : "▶ 재생";
    $("playBtn").setAttribute("aria-pressed", String(playing));
  });
  $("homeBtn").addEventListener("click", () => { flyTo(null); showInfo(null); });
  $("showOrbits").addEventListener("change", e => { orbitLines.visible = e.target.checked; });
  $("showLabels").addEventListener("change", e => { $("labels").classList.toggle("off", !e.target.checked); });
  $("infoClose").addEventListener("click", () => showInfo(null));

  // 색 구슬 클래스 (태양은 solar.css 의 .sun(히어로 그림)과 겹치지 않게 sunball)
  const ballClass = key => (key === "sun" ? "sunball" : key);

  // 정보 패널
  function showInfo(info) {
    const panel = $("info");
    document.querySelectorAll(".jump-btn, .label3d").forEach(el =>
      el.classList.toggle("active", !!info && el.dataset.key === info.key));
    if (!info) { panel.hidden = true; return; }

    $("infoBall").className = "ball " + ballClass(info.key);
    $("infoName").textContent = info.ko;
    $("infoEn").textContent = info.en;
    $("infoTags").innerHTML = "";
    [info.type, info.au].filter(Boolean).forEach(t => {
      const span = document.createElement("span");
      span.className = "tag";
      span.textContent = t;
      $("infoTags").appendChild(span);
    });
    const rows = info.key === "sun"
      ? [["지름", info.size], ["표면 온도", info.temp], ["나이", info.age]]
      : [["지름", info.size], ["공전 주기", info.year], ["하루 길이", info.day], ["태양과 거리", info.au]];
    $("infoData").innerHTML = "";
    rows.forEach(([k, v]) => {
      const dt = document.createElement("dt"); dt.textContent = k;
      const dd = document.createElement("dd"); dd.textContent = v;
      $("infoData").append(dt, dd);
    });
    $("infoDesc").textContent = info.desc;
    panel.hidden = false;
  }

  // 바로 가기 버튼 + 이름표
  const labels = [];
  [SUN_INFO, ...PLANETS].forEach(info => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "jump-btn";
    btn.dataset.key = info.key;
    btn.innerHTML = `<span class="ball ${ballClass(info.key)}"></span>`;
    btn.append(info.ko);
    btn.addEventListener("click", () => select(info));
    $("jump").appendChild(btn);

    const label = document.createElement("div");
    label.className = "label3d";
    label.dataset.key = info.key;
    label.textContent = info.ko;
    label.addEventListener("click", () => select(info));
    $("labels").appendChild(label);
    labels.push({ el: label, obj: objectFor(info), lift: info.key === "sun" ? SUN_R : info.r });
  });

  function updateLabels(w, h) {
    labels.forEach(l => {
      l.obj.getWorldPosition(tmp);
      tmp.y += l.lift;
      tmp.project(camera);
      const visible = tmp.z < 1 && Math.abs(tmp.x) < 1.1 && Math.abs(tmp.y) < 1.1;
      l.el.hidden = !visible;
      if (visible) {
        const x = (tmp.x * 0.5 + 0.5) * w, y = (-tmp.y * 0.5 + 0.5) * h;
        l.el.style.transform = `translate(-50%, -130%) translate(${x}px, ${y}px)`;
      }
    });
  }

  // 크기 맞추기
  let W = 1, H = 1;
  function resize() {
    W = stage.clientWidth;
    H = stage.clientHeight;
    renderer.setSize(W, H, false);
    composer.setSize(W, H);
    bloom.setSize(W, H);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  // ---------- 6. 애니메이션 루프 ----------
  const clock = new THREE.Clock();
  let simTime = 0;
  const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    const step = playing ? dt * speed : 0;
    simTime += step;

    sunMat.uniforms.uTime.value += dt;
    sun.rotation.y += dt * 0.03;

    bodies.forEach(b => {
      b.pivot.rotation.y = b.angle0 + (simTime / (b.data.period * EARTH_YEAR_SEC)) * Math.PI * 2;
      b.mesh.rotation.y += step * b.data.spin;
      if (b.data.moonPivot) b.data.moonPivot.rotation.y += step * 1.6;
    });
    belt.rotation.y += step * 0.02;

    // 카메라 이동(트윈) 과 천체 따라가기
    if (tween) {
      tween.t = Math.min(1, tween.t + dt / tween.dur);
      const k = ease(tween.t);
      let goalTarget, goalPos;
      if (tween.obj) {
        tween.obj.getWorldPosition(tmp);
        goalTarget = tmp.clone();
        goalPos = tmp.clone().add(tween.offset);
      } else {
        goalTarget = new THREE.Vector3();
        goalPos = HOME_POS.clone();
      }
      controls.target.lerpVectors(tween.fromTarget, goalTarget, k);
      camera.position.lerpVectors(tween.fromPos, goalPos, k);
      if (tween.t >= 1) {
        tween = null;
        if (focus) focus.object.getWorldPosition(lastFocusPos);
      }
    } else if (focus) {
      focus.object.getWorldPosition(tmp);
      const delta = tmp.clone().sub(lastFocusPos);
      camera.position.add(delta);
      controls.target.add(delta);
      lastFocusPos.copy(tmp);
    }

    controls.update();
    composer.render();
    updateLabels(W, H);
    requestAnimationFrame(frame);
  }

  msg.hidden = true;
  requestAnimationFrame(frame);
})();
