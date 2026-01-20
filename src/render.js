/**
 * Boba Ninja: Chunyang Slice - Rendering System
 * 
 * Three.js rendering with procedurally generated boba-themed objects,
 * background, particles, and visual effects.
 */

import * as THREE from 'three';

// Color palette
export const COLORS = {
    teaDark: 0x3D2914,
    teaBrown: 0x5C3D1E,
    teaLight: 0x8B5A2B,
    milkCream: 0xFFF8F0,
    milkWhite: 0xFFFDF9,
    caramel: 0xC4956A,
    caramelLight: 0xDDA15E,
    pearlBlack: 0x1A1A1A,
    pearlDark: 0x2D2D2D,
    mint: 0x98D9C2,
    pink: 0xFFB7C5,
    blue: 0xA8D8EA,
    gold: 0xFFD700,
    danger: 0xFF6B6B
};

/**
 * Main rendering manager
 */
export class RenderManager {
    constructor(canvas) {
        this.canvas = canvas;

        // Scene setup
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(COLORS.teaDark);

        // Camera - orthographic for arcade feel
        const aspect = window.innerWidth / window.innerHeight;
        this.frustumSize = 20;
        this.camera = new THREE.OrthographicCamera(
            -this.frustumSize * aspect / 2,
            this.frustumSize * aspect / 2,
            this.frustumSize / 2,
            -this.frustumSize / 2,
            0.1,
            100
        );
        this.camera.position.z = 30;

        // Renderer
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true,
            alpha: false
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

        // Lighting
        this.setupLighting();

        // Background
        this.setupBackground();

        // Particle pool
        this.particles = [];
        this.particlePool = [];

        // Handle resize
        window.addEventListener('resize', () => this.onResize());
    }

    setupLighting() {
        // Ambient light - warm tone
        const ambient = new THREE.AmbientLight(0xFFE4C4, 0.6);
        this.scene.add(ambient);

        // Main directional light
        const dirLight = new THREE.DirectionalLight(0xFFFFFF, 0.8);
        dirLight.position.set(5, 10, 10);
        this.scene.add(dirLight);

        // Rim light for highlights
        const rimLight = new THREE.DirectionalLight(0xFFD4A8, 0.3);
        rimLight.position.set(-5, 5, -5);
        this.scene.add(rimLight);
    }

    setupBackground() {
        // Create dreamy boba shop background with layers
        this.bgGroup = new THREE.Group();
        this.bgGroup.position.z = -20;

        // Gradient background plane
        const bgGeo = new THREE.PlaneGeometry(50, 30);
        const bgMat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uColor1: { value: new THREE.Color(COLORS.teaDark) },
                uColor2: { value: new THREE.Color(0x2A1A0A) }
            },
            vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
            fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor1;
        uniform vec3 uColor2;
        varying vec2 vUv;
        
        void main() {
          // Gradient with subtle animation
          float gradient = vUv.y + sin(vUv.x * 3.0 + uTime * 0.5) * 0.05;
          vec3 color = mix(uColor2, uColor1, gradient);
          
          // Add subtle pattern
          float pattern = sin(vUv.x * 20.0) * sin(vUv.y * 20.0) * 0.02;
          color += pattern;
          
          gl_FragColor = vec4(color, 1.0);
        }
      `
        });
        const bgMesh = new THREE.Mesh(bgGeo, bgMat);
        bgMesh.position.z = -5;
        this.bgGroup.add(bgMesh);
        this.bgMaterial = bgMat;

        // Floating bubble decorations
        this.createBgBubbles();

        // Shop silhouettes
        this.createShopElements();

        this.scene.add(this.bgGroup);
    }

    createBgBubbles() {
        const bubbleGeo = new THREE.SphereGeometry(0.3, 16, 16);

        for (let i = 0; i < 30; i++) {
            const mat = new THREE.MeshBasicMaterial({
                color: new THREE.Color().setHSL(
                    0.08 + Math.random() * 0.05, // Brown-orange hue
                    0.3,
                    0.2 + Math.random() * 0.1
                ),
                transparent: true,
                opacity: 0.3 + Math.random() * 0.2
            });

            const bubble = new THREE.Mesh(bubbleGeo, mat);
            bubble.position.set(
                (Math.random() - 0.5) * 40,
                (Math.random() - 0.5) * 25,
                -2 - Math.random() * 3
            );
            bubble.scale.setScalar(0.5 + Math.random() * 2);
            bubble.userData.floatSpeed = 0.5 + Math.random() * 0.5;
            bubble.userData.floatOffset = Math.random() * Math.PI * 2;

            this.bgGroup.add(bubble);
        }
    }

    createShopElements() {
        // Counter silhouette
        const counterGeo = new THREE.BoxGeometry(45, 2, 1);
        const counterMat = new THREE.MeshBasicMaterial({
            color: 0x1A0D05,
            transparent: true,
            opacity: 0.5
        });
        const counter = new THREE.Mesh(counterGeo, counterMat);
        counter.position.set(0, -12, -3);
        this.bgGroup.add(counter);

        // Menu board silhouette
        const menuGeo = new THREE.PlaneGeometry(8, 5);
        const menuMat = new THREE.MeshBasicMaterial({
            color: 0x1A0808,
            transparent: true,
            opacity: 0.4
        });
        const menu = new THREE.Mesh(menuGeo, menuMat);
        menu.position.set(-12, 6, -4);
        this.bgGroup.add(menu);

        // Cup silhouettes
        for (let i = 0; i < 3; i++) {
            const cupGroup = this.createCupSilhouette();
            cupGroup.position.set(-15 + i * 15, 8, -4.5);
            cupGroup.scale.setScalar(0.8 + Math.random() * 0.4);
            cupGroup.rotation.z = (Math.random() - 0.5) * 0.2;
            this.bgGroup.add(cupGroup);
        }
    }

    createCupSilhouette() {
        const group = new THREE.Group();

        // Cup body
        const cupGeo = new THREE.CylinderGeometry(1, 0.7, 3, 8);
        const cupMat = new THREE.MeshBasicMaterial({
            color: 0x251510,
            transparent: true,
            opacity: 0.3
        });
        const cup = new THREE.Mesh(cupGeo, cupMat);
        group.add(cup);

        // Dome lid
        const lidGeo = new THREE.SphereGeometry(1, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2);
        const lid = new THREE.Mesh(lidGeo, cupMat);
        lid.position.y = 1.5;
        group.add(lid);

        return group;
    }

    onResize() {
        const aspect = window.innerWidth / window.innerHeight;

        this.camera.left = -this.frustumSize * aspect / 2;
        this.camera.right = this.frustumSize * aspect / 2;
        this.camera.top = this.frustumSize / 2;
        this.camera.bottom = -this.frustumSize / 2;
        this.camera.updateProjectionMatrix();

        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    /**
     * Update background animation
     */
    updateBackground(time) {
        if (this.bgMaterial) {
            this.bgMaterial.uniforms.uTime.value = time;
        }

        // Animate bubbles
        this.bgGroup.children.forEach(child => {
            if (child.userData.floatSpeed) {
                child.position.y += Math.sin(time * child.userData.floatSpeed + child.userData.floatOffset) * 0.002;
            }
        });
    }

    /**
     * Spawn slice particles at position
     */
    spawnSliceParticles(position, color, count = 10) {
        for (let i = 0; i < count; i++) {
            let particle = this.particlePool.pop();

            if (!particle) {
                const geo = new THREE.SphereGeometry(0.08, 8, 8);
                const mat = new THREE.MeshBasicMaterial({ color: color });
                particle = new THREE.Mesh(geo, mat);
            } else {
                particle.material.color.set(color);
            }

            particle.position.copy(position);
            particle.userData.velocity = new THREE.Vector3(
                (Math.random() - 0.5) * 0.3,
                Math.random() * 0.2 + 0.1,
                (Math.random() - 0.5) * 0.1
            );
            particle.userData.life = 1;
            particle.scale.setScalar(0.5 + Math.random() * 0.5);

            this.scene.add(particle);
            this.particles.push(particle);
        }
    }

    /**
     * Update particles
     */
    updateParticles(deltaTime) {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];

            // Update position
            p.position.add(p.userData.velocity);
            p.userData.velocity.y -= 0.01; // Gravity

            // Update life
            p.userData.life -= deltaTime * 2;
            p.material.opacity = p.userData.life;
            p.scale.multiplyScalar(0.98);

            if (p.userData.life <= 0) {
                this.scene.remove(p);
                this.particles.splice(i, 1);
                this.particlePool.push(p);
            }
        }
    }

    /**
     * Get world bounds for spawning
     */
    getWorldBounds() {
        const aspect = window.innerWidth / window.innerHeight;
        return {
            left: -this.frustumSize * aspect / 2,
            right: this.frustumSize * aspect / 2,
            top: this.frustumSize / 2,
            bottom: -this.frustumSize / 2
        };
    }

    /**
     * Convert screen coordinates to world coordinates
     */
    screenToWorld(screenX, screenY) {
        const x = (screenX / window.innerWidth) * 2 - 1;
        const y = -(screenY / window.innerHeight) * 2 + 1;

        const vector = new THREE.Vector3(x, y, 0);
        vector.unproject(this.camera);

        return vector;
    }

    /**
     * Convert world coordinates to screen coordinates
     */
    worldToScreen(worldPos) {
        const vector = worldPos.clone();
        vector.project(this.camera);

        return {
            x: (vector.x + 1) / 2 * window.innerWidth,
            y: -(vector.y - 1) / 2 * window.innerHeight
        };
    }

    /**
     * Render frame
     */
    render() {
        this.renderer.render(this.scene, this.camera);
    }

    /**
     * Add object to scene
     */
    add(object) {
        this.scene.add(object);
    }

    /**
     * Remove object from scene
     */
    remove(object) {
        this.scene.remove(object);
    }

    /**
     * Clear all particles
     */
    clearParticles() {
        this.particles.forEach(p => {
            this.scene.remove(p);
            this.particlePool.push(p);
        });
        this.particles = [];
    }
}

/**
 * Object factory for creating boba-themed game objects
 */
export class ObjectFactory {
    constructor() {
        // Pre-create geometries for performance
        this.sphereGeo = new THREE.SphereGeometry(1, 24, 24);
        this.hemisphereGeo = new THREE.SphereGeometry(1, 24, 24, 0, Math.PI * 2, 0, Math.PI / 2);
        this.cubeGeo = new THREE.BoxGeometry(1, 1, 1);
        this.roundedCubeGeo = this.createRoundedBoxGeometry(1, 1, 1, 0.1, 4);
        this.cylinderGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 16);

        // Pre-create materials
        this.materials = this.createMaterials();
    }

    createRoundedBoxGeometry(width, height, depth, radius, segments) {
        // Simple rounded box approximation
        const shape = new THREE.Shape();
        const x = -width / 2;
        const y = -height / 2;

        shape.moveTo(x, y + radius);
        shape.lineTo(x, y + height - radius);
        shape.quadraticCurveTo(x, y + height, x + radius, y + height);
        shape.lineTo(x + width - radius, y + height);
        shape.quadraticCurveTo(x + width, y + height, x + width, y + height - radius);
        shape.lineTo(x + width, y + radius);
        shape.quadraticCurveTo(x + width, y, x + width - radius, y);
        shape.lineTo(x + radius, y);
        shape.quadraticCurveTo(x, y, x, y + radius);

        const geo = new THREE.ExtrudeGeometry(shape, {
            depth: depth,
            bevelEnabled: true,
            bevelThickness: radius,
            bevelSize: radius,
            bevelSegments: segments
        });
        geo.center();

        return geo;
    }

    createMaterials() {
        return {
            // Tapioca pearl - glossy black
            tapiocaPearl: new THREE.MeshStandardMaterial({
                color: 0x1A1A1A,
                roughness: 0.2,
                metalness: 0.1,
                emissive: 0x0A0A0A
            }),

            // Popping boba variants (red, green, yellow)
            poppingBobaRed: new THREE.MeshStandardMaterial({
                color: 0xFF6B6B,
                roughness: 0.3,
                metalness: 0.2,
                transparent: true,
                opacity: 0.85,
                emissive: 0x331111
            }),
            poppingBobaGreen: new THREE.MeshStandardMaterial({
                color: 0x98D9C2,
                roughness: 0.3,
                metalness: 0.2,
                transparent: true,
                opacity: 0.85,
                emissive: 0x113322
            }),
            poppingBobaOrange: new THREE.MeshStandardMaterial({
                color: 0xFFA07A,
                roughness: 0.3,
                metalness: 0.2,
                transparent: true,
                opacity: 0.85,
                emissive: 0x332211
            }),

            // Fruit jelly - semi-translucent colored
            jellyPink: new THREE.MeshStandardMaterial({
                color: 0xFFB7C5,
                roughness: 0.4,
                metalness: 0.1,
                transparent: true,
                opacity: 0.8
            }),
            jellyBlue: new THREE.MeshStandardMaterial({
                color: 0xA8D8EA,
                roughness: 0.4,
                metalness: 0.1,
                transparent: true,
                opacity: 0.8
            }),

            // Lychee - milky translucent
            lychee: new THREE.MeshStandardMaterial({
                color: 0xFFF5EE,
                roughness: 0.5,
                metalness: 0.05,
                transparent: true,
                opacity: 0.9
            }),

            // Ice cube - frosted
            ice: new THREE.MeshStandardMaterial({
                color: 0xE0FFFF,
                roughness: 0.6,
                metalness: 0.1,
                transparent: true,
                opacity: 0.7
            }),

            // Mochi - soft matte
            mochi: new THREE.MeshStandardMaterial({
                color: 0xFFF0F5,
                roughness: 0.8,
                metalness: 0
            }),

            // Golden cup
            goldenCup: new THREE.MeshStandardMaterial({
                color: 0xFFD700,
                roughness: 0.2,
                metalness: 0.8,
                emissive: 0x553300
            }),

            // Blender hazard
            blenderBody: new THREE.MeshStandardMaterial({
                color: 0x4A4A4A,
                roughness: 0.3,
                metalness: 0.6
            }),
            blenderDanger: new THREE.MeshStandardMaterial({
                color: 0xFF4444,
                roughness: 0.4,
                metalness: 0.3,
                emissive: 0x551111
            }),

            // Sour vial
            sourVial: new THREE.MeshStandardMaterial({
                color: 0x00FF88,
                roughness: 0.2,
                metalness: 0.3,
                transparent: true,
                opacity: 0.9,
                emissive: 0x003311
            })
        };
    }

    /**
     * Create a tapioca pearl object
     */
    createTapiocaPearl() {
        const group = new THREE.Group();

        const pearl = new THREE.Mesh(this.sphereGeo, this.materials.tapiocaPearl.clone());
        pearl.scale.setScalar(0.6);
        group.add(pearl);

        // Highlight
        const highlightGeo = new THREE.SphereGeometry(0.15, 8, 8);
        const highlightMat = new THREE.MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.6 });
        const highlight = new THREE.Mesh(highlightGeo, highlightMat);
        highlight.position.set(0.2, 0.25, 0.35);
        group.add(highlight);

        group.userData.type = 'tapiocaPearl';
        group.userData.points = 10;
        group.userData.color = 0x1A1A1A;
        group.userData.radius = 0.6;

        return group;
    }

    /**
     * Create a popping boba object
     */
    createPoppingBoba(variant = 'red') {
        const group = new THREE.Group();

        const matKey = `poppingBoba${variant.charAt(0).toUpperCase() + variant.slice(1)}`;
        const mat = this.materials[matKey] || this.materials.poppingBobaRed;

        const boba = new THREE.Mesh(this.sphereGeo, mat.clone());
        boba.scale.setScalar(0.5);
        group.add(boba);

        // Inner glow sphere
        const innerGeo = new THREE.SphereGeometry(0.3, 16, 16);
        const innerMat = new THREE.MeshBasicMaterial({
            color: mat.color,
            transparent: true,
            opacity: 0.3
        });
        const inner = new THREE.Mesh(innerGeo, innerMat);
        group.add(inner);

        group.userData.type = 'poppingBoba';
        group.userData.points = 15;
        group.userData.color = mat.color.getHex();
        group.userData.radius = 0.5;

        return group;
    }

    /**
     * Create a fruit jelly object
     */
    createFruitJelly(variant = 'pink') {
        const group = new THREE.Group();

        const mat = variant === 'blue' ? this.materials.jellyBlue : this.materials.jellyPink;

        const jelly = new THREE.Mesh(this.roundedCubeGeo, mat.clone());
        jelly.scale.set(0.7, 0.7, 0.7);
        group.add(jelly);

        group.userData.type = 'fruitJelly';
        group.userData.points = 12;
        group.userData.color = mat.color.getHex();
        group.userData.radius = 0.5;

        return group;
    }

    /**
     * Create a lychee cube object
     */
    createLychee() {
        const group = new THREE.Group();

        const lychee = new THREE.Mesh(this.roundedCubeGeo, this.materials.lychee.clone());
        lychee.scale.set(0.6, 0.6, 0.6);
        group.add(lychee);

        group.userData.type = 'lychee';
        group.userData.points = 12;
        group.userData.color = 0xFFF5EE;
        group.userData.radius = 0.45;

        return group;
    }

    /**
     * Create an ice cube object
     */
    createIceCube() {
        const group = new THREE.Group();

        const ice = new THREE.Mesh(this.cubeGeo, this.materials.ice.clone());
        ice.scale.set(0.55, 0.55, 0.55);
        ice.rotation.set(
            Math.random() * 0.3,
            Math.random() * Math.PI,
            Math.random() * 0.3
        );
        group.add(ice);

        group.userData.type = 'iceCube';
        group.userData.points = 8;
        group.userData.color = 0xE0FFFF;
        group.userData.radius = 0.4;

        return group;
    }

    /**
     * Create a mochi ball object
     */
    createMochi() {
        const group = new THREE.Group();

        const mochi = new THREE.Mesh(this.sphereGeo, this.materials.mochi.clone());
        mochi.scale.set(0.5, 0.4, 0.5); // Slightly squashed
        group.add(mochi);

        group.userData.type = 'mochi';
        group.userData.points = 15;
        group.userData.color = 0xFFF0F5;
        group.userData.radius = 0.45;

        return group;
    }

    /**
     * Create the golden cup (win objective)
     */
    createGoldenCup() {
        const group = new THREE.Group();

        // Cup body
        const cupGeo = new THREE.CylinderGeometry(0.5, 0.35, 1.2, 16);
        const cup = new THREE.Mesh(cupGeo, this.materials.goldenCup.clone());
        group.add(cup);

        // Dome lid
        const lidGeo = new THREE.SphereGeometry(0.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
        const lid = new THREE.Mesh(lidGeo, this.materials.goldenCup.clone());
        lid.position.y = 0.6;
        group.add(lid);

        // Straw
        const strawGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.8, 8);
        const straw = new THREE.Mesh(strawGeo, this.materials.goldenCup.clone());
        straw.position.set(0.15, 1, 0);
        straw.rotation.z = 0.2;
        group.add(straw);

        // Sparkle particles around it
        for (let i = 0; i < 6; i++) {
            const sparkleGeo = new THREE.OctahedronGeometry(0.08);
            const sparkleMat = new THREE.MeshBasicMaterial({ color: 0xFFFFFF });
            const sparkle = new THREE.Mesh(sparkleGeo, sparkleMat);
            const angle = (i / 6) * Math.PI * 2;
            sparkle.position.set(
                Math.cos(angle) * 0.8,
                Math.sin(angle) * 0.6,
                0.2
            );
            sparkle.userData.sparkleOffset = angle;
            group.add(sparkle);
        }

        group.userData.type = 'goldenCup';
        group.userData.points = 100;
        group.userData.color = 0xFFD700;
        group.userData.radius = 0.7;
        group.userData.isGoldenCup = true;

        return group;
    }

    /**
     * Create blender bomb hazard
     */
    createBlenderBomb() {
        const group = new THREE.Group();

        // Base/body
        const bodyGeo = new THREE.CylinderGeometry(0.35, 0.4, 0.8, 12);
        const body = new THREE.Mesh(bodyGeo, this.materials.blenderBody.clone());
        group.add(body);

        // Container top
        const containerGeo = new THREE.CylinderGeometry(0.4, 0.35, 0.6, 12);
        const container = new THREE.Mesh(containerGeo, new THREE.MeshStandardMaterial({
            color: 0x888888,
            roughness: 0.2,
            metalness: 0.4,
            transparent: true,
            opacity: 0.7
        }));
        container.position.y = 0.7;
        group.add(container);

        // Danger stripes
        const stripeGeo = new THREE.BoxGeometry(0.1, 0.05, 0.5);
        for (let i = 0; i < 3; i++) {
            const stripe = new THREE.Mesh(stripeGeo, this.materials.blenderDanger.clone());
            stripe.position.set(0, 0.3 + i * 0.15, 0.36);
            stripe.rotation.z = (i % 2) ? 0.5 : -0.5;
            group.add(stripe);
        }

        // Spinning blade indication
        const bladeGeo = new THREE.BoxGeometry(0.5, 0.02, 0.1);
        const blade1 = new THREE.Mesh(bladeGeo, this.materials.blenderBody.clone());
        blade1.position.y = 0.5;
        group.add(blade1);

        const blade2 = blade1.clone();
        blade2.rotation.y = Math.PI / 2;
        group.add(blade2);

        group.userData.type = 'blenderBomb';
        group.userData.isHazard = true;
        group.userData.hazardType = 'blender';
        group.userData.color = 0xFF4444;
        group.userData.radius = 0.55;

        return group;
    }

    /**
     * Create sour concentrate hazard
     */
    createSourConcentrate() {
        const group = new THREE.Group();

        // Vial body
        const vialGeo = new THREE.CylinderGeometry(0.18, 0.25, 0.7, 12);
        const vial = new THREE.Mesh(vialGeo, this.materials.sourVial.clone());
        group.add(vial);

        // Neck
        const neckGeo = new THREE.CylinderGeometry(0.1, 0.18, 0.2, 12);
        const neck = new THREE.Mesh(neckGeo, this.materials.sourVial.clone());
        neck.position.y = 0.45;
        group.add(neck);

        // Stopper
        const stopperGeo = new THREE.SphereGeometry(0.12, 8, 8);
        const stopperMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
        const stopper = new THREE.Mesh(stopperGeo, stopperMat);
        stopper.position.y = 0.6;
        stopper.scale.y = 0.7;
        group.add(stopper);

        // Bubbles inside
        for (let i = 0; i < 5; i++) {
            const bubbleGeo = new THREE.SphereGeometry(0.05, 6, 6);
            const bubbleMat = new THREE.MeshBasicMaterial({
                color: 0xFFFFFF,
                transparent: true,
                opacity: 0.5
            });
            const bubble = new THREE.Mesh(bubbleGeo, bubbleMat);
            bubble.position.set(
                (Math.random() - 0.5) * 0.2,
                (Math.random() - 0.5) * 0.4,
                (Math.random() - 0.5) * 0.2
            );
            bubble.userData.bubbleOffset = Math.random() * Math.PI * 2;
            group.add(bubble);
        }

        group.userData.type = 'sourConcentrate';
        group.userData.isHazard = true;
        group.userData.hazardType = 'sour';
        group.userData.color = 0x00FF88;
        group.userData.radius = 0.35;

        return group;
    }

    /**
     * Create split halves for an object
     */
    createSplitHalves(originalObject, sliceDirection) {
        const halves = [];
        const type = originalObject.userData.type;
        const color = originalObject.userData.color;

        // Create two hemispheres/halves based on object type
        for (let i = 0; i < 2; i++) {
            const half = new THREE.Group();

            if (type === 'tapiocaPearl' || type === 'poppingBoba' || type === 'mochi') {
                // Hemisphere for round objects
                const hemiGeo = new THREE.SphereGeometry(
                    originalObject.userData.radius,
                    16, 16,
                    0, Math.PI * 2,
                    i === 0 ? 0 : Math.PI / 2,
                    Math.PI / 2
                );
                const mat = new THREE.MeshStandardMaterial({
                    color: color,
                    roughness: 0.3,
                    metalness: 0.1
                });
                const mesh = new THREE.Mesh(hemiGeo, mat);

                // Flat side
                const flatGeo = new THREE.CircleGeometry(originalObject.userData.radius, 16);
                const flatMat = new THREE.MeshStandardMaterial({
                    color: color,
                    roughness: 0.5,
                    side: THREE.DoubleSide
                });
                const flat = new THREE.Mesh(flatGeo, flatMat);
                flat.rotation.x = i === 0 ? Math.PI / 2 : -Math.PI / 2;

                half.add(mesh);
                half.add(flat);
            } else {
                // Box half for cube-like objects
                const boxGeo = new THREE.BoxGeometry(
                    originalObject.userData.radius * 1.5,
                    originalObject.userData.radius * 0.75,
                    originalObject.userData.radius * 1.5
                );
                const mat = new THREE.MeshStandardMaterial({
                    color: color,
                    roughness: 0.4,
                    metalness: 0.1,
                    transparent: true,
                    opacity: 0.9
                });
                const mesh = new THREE.Mesh(boxGeo, mat);
                mesh.position.y = i === 0 ? 0.2 : -0.2;
                half.add(mesh);
            }

            half.position.copy(originalObject.position);
            half.rotation.copy(originalObject.rotation);

            // Offset in slice direction
            const offset = sliceDirection.clone().multiplyScalar((i === 0 ? 1 : -1) * 0.1);
            half.position.add(offset);

            // Physics data
            half.userData.velocity = new THREE.Vector3(
                sliceDirection.x * (i === 0 ? 1 : -1) * 0.15 + (Math.random() - 0.5) * 0.05,
                0.15 + Math.random() * 0.1,
                (Math.random() - 0.5) * 0.05
            );
            half.userData.rotationSpeed = new THREE.Vector3(
                (Math.random() - 0.5) * 0.2,
                (Math.random() - 0.5) * 0.2,
                (Math.random() - 0.5) * 0.2
            );
            half.userData.isHalf = true;
            half.userData.life = 2;

            halves.push(half);
        }

        return halves;
    }

    /**
     * Create a random topping object
     */
    createRandomTopping() {
        const types = [
            () => this.createTapiocaPearl(),
            () => this.createPoppingBoba('red'),
            () => this.createPoppingBoba('green'),
            () => this.createPoppingBoba('orange'),
            () => this.createFruitJelly('pink'),
            () => this.createFruitJelly('blue'),
            () => this.createLychee(),
            () => this.createIceCube(),
            () => this.createMochi()
        ];

        const weights = [3, 2, 2, 2, 2, 2, 2, 2, 1]; // Tapioca most common
        const totalWeight = weights.reduce((a, b) => a + b, 0);
        let random = Math.random() * totalWeight;

        for (let i = 0; i < types.length; i++) {
            random -= weights[i];
            if (random <= 0) {
                return types[i]();
            }
        }

        return types[0]();
    }
}
