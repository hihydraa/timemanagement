import * as THREE from 'three';

// Normalized avatar space keeps adjacent locks together even with different GLB pivots.
export function sweepHair(material: THREE.MeshStandardMaterial) {
  material.color.set('#94694f');
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `
      vec4 lockPosition = modelMatrix * vec4(transformed, 1.);
      float tip = smoothstep(1.64, 2.03, lockPosition.y);
      lockPosition.x += .135 * tip * tip;
      lockPosition.y += tip * (.065 - .13 * lockPosition.x);
      vec4 mvPosition = viewMatrix * lockPosition;
      gl_Position = projectionMatrix * mvPosition;
    `,
    );
  };
}

// Pattern the actual garment surface, including sides and back. No floating panels.
export function fitShirt(shirt: THREE.Mesh, denim: boolean) {
  const box = new THREE.Box3().setFromObject(shirt, true);
  const material = shirt.material;
  if (!(material instanceof THREE.MeshStandardMaterial)) return;
  material.map = null;
  material.customProgramCacheKey = () => (denim ? 'bib' : 'sailor');
  material.onBeforeCompile = (shader) => {
    shader.uniforms.origin = { value: box.getCenter(new THREE.Vector3()) };
    shader.uniforms.extent = { value: box.getSize(new THREE.Vector3()) };
    shader.vertexShader =
      'uniform vec3 origin, extent; varying vec3 cloth;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
        cloth = (vec3(modelMatrix * vec4(transformed, 1.)) - origin) / extent;
        cloth.y += .5;
        #include <project_vertex>
      `,
      );
    shader.fragmentShader =
      'varying vec3 cloth;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      float x = abs(cloth.x), y = cloth.y;
      vec3 cream = vec3(.98,.84,.62);
      vec3 indigo = vec3(.044,.115,.235);
      vec3 fabric = vec3(.155,.53,.89);
      float edge = max(fwidth(x),fwidth(y));
      ${
        denim
          ? `
        float strap = abs(x - (.18 + .09 * (y-.52))) - .055;
        float bib = max(y-.55,x-.26);
        float cut = min(min(bib,strap), y-.23);
        fabric = mix(indigo,cream,smoothstep(-edge,edge,cut));
        if(abs(cut+.018)<.006) fabric = vec3(.42,.34,.20);
        if(cloth.z>0.) {
          float pocket = max(x-.126, max(y-.412,.222+x*.38-y));
          if(pocket<0.) fabric = vec3(.077,.19,.34);
          if(abs(pocket+.014)<.006) fabric = vec3(.68,.46,.19);
          if(distance(vec2(x,y), vec2(.18,.51))<.033) fabric=vec3(1.,.55,.095);
        }
      `
          : `
        float collar = y - .73 - .65*x;
        if(collar>0. || y<.08) fabric=indigo;
        if(abs(collar-.045)<.014 || abs(y-.13)<.019) fabric=cream;
        if(cloth.z>0. && x<.019 && y>.42 && y<.69 && cos(y*62.)>.55) fabric=cream;
      `
      }
      diffuseColor.rgb = fabric;
    `,
      );
  };
}
