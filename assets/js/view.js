// Let the room preview paint before the main thread builds the WebGL scene.
requestAnimationFrame(async function startStudio() {
  const stage = document.querySelector('#stage'),
    canvas = stage.querySelector('canvas'),
    T = window.THREE
  let renderer
  try {
    renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  } catch (e) {
    showText(true)
    return
  }
  // Let the driver link room shaders while the CPU constructs the scene.
  // Three shares programs by shader source and defines across materials.
  const roomShaders = {
    vertexShader: `
        uniform float blindPart,blindAmount;
        attribute vec4 paint; attribute vec2 light;
        varying vec3 P,N; varying vec2 U,L; varying vec4 C;
        void main(){
          P=position; N=normal; U=uv; L=light; C=paint;
          if(blindPart==1.){
            float angle=mix(-.12,-1.27,blindAmount);
            float s=sin(angle),c=cos(angle);
            mat2 tilt=mat2(c,s,-s,c);
            vec2 origin=vec2(-2.752,3.662-uv.y*.035);
            P.xy=origin+tilt*(position.xy-origin);
            // Gather adjacent slats in pairs against the headrail.
            float stacked=(1.-blindAmount)*mod(uv.y,2.);
            P.y-=uv.y*.16*blindAmount-.012*stacked;
            P.x-=.011*stacked;
            N.xy=tilt*normal.xy;
            // Shallow contact shadow at the lip of each overlapping slat.
            L.x=(.91+.07*normal.y)*(.95+.05*cos(uv.y*5.1))
              *(1.-.32*smoothstep(.07,.11,position.x-origin.x));
          }else if(blindPart==2.){
            P.y-=(3.67-position.y)*4.51*blindAmount;
          }
          gl_Position=projectionMatrix*modelViewMatrix*vec4(P,1.);
        }`,
    fragmentShader: `
      uniform sampler2D leafMap,furMap,tex,morning,town,daytown,mountainMask; uniform float ambientTime; uniform float readingTall; uniform float day,rain,spin,blindAmount;
      uniform float energy[7],travel[7];
      varying vec3 P,N; varying vec2 U,L; varying vec4 C;
      float hash(vec2 p){return fract(sin(dot(p,vec2(41.231,51.329)))*4578.134);}
      float noise(vec2 p){
        vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
        return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
      }
      #ifdef SKY
      // Coordinates follow the 2048 x 1280 village texture, including its parallax.
      float laneBend(float x){return 19.*sin(x*.008)+6.*sin(x*.016);}
      vec3 traffic(vec3 color,vec2 p,float dir,float speed,float spacing,float phase,float edge){
        float x=mod(p.x-dir*ambientTime*speed+phase,spacing)-spacing*.5;
        if(abs(x)>65.) return color;
        vec2 q=vec2(x*dir,p.y-laneBend(p.x-x)-dir*6.);
        vec2 a=abs(q);
        float body=max(a.x-15.,a.y-4.6);
        float roof=max(abs(q.x+1.)+max(q.y-3.,0.)*.75-10.,abs(q.y-6.)-4.);
        float shape=min(body,roof);
        vec3 paint=dir>0.?vec3(.73,.74,.68):vec3(.58,.32,.23);
        paint*=mix(.53,1.,day);
        if(q.y>4.&&q.y<8.5&&abs(q.x+1.)<8.) paint=vec3(.13,.19,.24);
        if(abs(a.x-9.)<2.7&&q.y< -2.) paint=vec3(.08,.1,.12);
        color=mix(color,paint,1.-smoothstep(-edge,edge,shape));
        vec3 light=q.x>0.?vec3(1.,.81,.5):vec3(1.,.21,.08);
        vec2 bulb=vec2(a.x-14.,q.y);
        float glow=1./(1.+dot(bulb,bulb)*.048);
        vec2 reflection=(bulb+vec2(0.,5.))*vec2(.13,.38);
        glow+=.22/(1.+dot(reflection,reflection));
        return color+light*glow*mix(1.4,.27,day);
      }
      #endif
      vec3 n;
      float lamp(vec3 p,float decay){
        vec3 v=p-P;
        return (.19+.81*max(0.,dot(n,normalize(v))))/(1.+decay*dot(v,v));
      }
      void main(){
        n=normalize(N);
        vec3 color=C.xyz;
        #ifdef SOLID
          if(C.w>.5&&C.w<1.5){
            vec2 u=P.z< -2.46&&P.x< -1.08&&P.y>.02?P.yx:P.xz+vec2(0.,P.y);
            float f=noise(u*vec2(1.6,29.));
            color*=.87+.16*f+.14*noise(vec2(u.x*3.,u.y*148.+f*4.));
          }
          if(C.w>1.5&&C.w<2.5){gl_FragColor=vec4(color,1.);return;}
          if(C.w>8.5){
            // Keep the porcelain neutral even beside the amber desk light.
            color=C.xyz;
          }else if(C.w>7.5){
            vec2 fibre=U*vec2(245.,47.);
            float grain=noise(fibre*1.62);
            color*=.88+.19*grain+.08*noise(fibre*.45);
          }else if(C.w>6.5){
            vec2 thread=U*vec2(105.,96.);
            float border=min(abs(U.y-.203),abs(U.y-.25));
            color=mix(color,vec3(.41,.29,.20),1.-smoothstep(.009,.023,border));
            color*=.98+.035*sin(thread.x*6.28)+.035*sin(thread.y*6.28)+.085*(noise(thread*.48)-.5);
          }else if(C.w>5.5){
            color*=1.04;
          }else if(C.w>4.5){
            float fibre=texture2D(furMap,U).r-.5;
            float tuft=noise(U*vec2(135.,43.))-.5;
            color=color*(1.+fibre*.53+tuft*.1)+vec3(.14,.12,.097)*fibre;
          }else if(C.w>3.5){
            float vein=texture2D(leafMap,U).r;
            color*=.55+.82*vein+.23*U.y;
            color+=vec3(.29,.28,.12)*max(0.,vein-.55);
          }else if(C.w>2.5)color*=.93+.07*sin(240.*P.y);
          vec2 vinyl=P.xz-vec2(-2.447,.544);
          if(P.y>1.001 && P.y<1.03 && length(vinyl)<.308){
            float angle=atan(vinyl.y,vinyl.x)-spin*3.49-travel[0]*2.4;
            color+=(.136+.32*energy[0])*pow(abs(cos(angle)),15.);
          }
        #else
          #ifdef CODE
            // Scroll three lines inside the editor, leaving its tabs and sidebar fixed.
            vec2 uv=U;
            if(U.x>.173&&U.x<.89&&U.y>.113&&U.y<.849){
              uv.y=.113+mod(U.y-.113-energy[2]*.122+.736,.736);
            }
            color=texture2D(tex,uv).rgb;
          #else
            color=texture2D(tex,U).rgb;
          #endif
        #endif
        #ifdef SKY
          // Project the outdoor view in camera space. Only the glass and rain
          // follow the pane. The distant horizon stays level at grazing angles.
          vec3 paneEye=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
          vec2 shift=vec2(atan(paneEye.z,paneEye.x)-.785398,.61548-asin(paneEye.y));
          vec2 offset=(mat3(viewMatrix)*(P-vec3(-3.11,2.44,0.))).xy;
          vec2 farUV=vec2(.5,.47)+offset*vec2(.119,.1904)+shift*vec2(.406,.306);
          vec2 nearUV=vec2(.5,.47)+offset*vec2(.143,.2288)+shift*vec2(.224,.19);
          vec3 skyColor=mix(texture2D(tex,farUV).rgb,texture2D(morning,farUV).rgb,day);
          // Two bands of thin cloud moving on the same wind.
          vec2 wind=farUV*vec2(9.,34.)-vec2(ambientTime*.036,0.);
          float vapor=.58*noise(wind)+.29*noise(wind*2.15)+.13*noise(wind*5.2);
          float veil=smoothstep(.47,.76,vapor)*.43+
            smoothstep(.55,.82,noise(wind*vec2(.73,1.7)+vec2(ambientTime*.012,31.)))*.13;
          float clearSky=1.-texture2D(mountainMask,farUV).a;
          skyColor=mix(skyColor,mix(vec3(.98,.84,.83),vec3(1.,.99,.96),day),veil*clearSky);
          vec4 hill=mix(texture2D(town,nearUV),texture2D(daytown,nearUV),day);
          skyColor=mix(skyColor,hill.rgb,hill.a);
          vec2 street=nearUV*vec2(2048.,1280.)-vec2(0.,348.);
          float pixel=max(1.,fwidth(street.x)*.53);
          float curb=clamp(fwidth(street.y),1.,5.);
          if(abs(street.y)<50.){
            float y=street.y-laneBend(street.x);
            vec3 pavement=mix(vec3(.19,.225,.3),vec3(.39,.415,.42),day);
            pavement+=.07*smoothstep(11.,14.,abs(y));
            if(fract(street.x/46.)<.43) pavement+=.18*(1.-smoothstep(.2,2.,abs(y)));
            skyColor=mix(skyColor,pavement,1.-smoothstep(14.-curb,14.+curb,abs(y)));
            skyColor=traffic(skyColor,street,1.,37.,732.,72.,pixel);
            skyColor=traffic(skyColor,street,-1.,44.,913.,328.,pixel);
          }
          float sheen=U.x-U.y*.28+shift.x*.62;
          skyColor+=vec3(.063,.077,.092)*(1.-smoothstep(.0,.14,abs(sheen-.22))+.35*(1.-smoothstep(.0,.02,abs(sheen-.395))));
          skyColor*=.82+.18*smoothstep(0.,.058,min(min(U.x,1.-U.x),min(U.y,1.-U.y)));
          if(rain>0.){
            for(int i=0;i<3;i++){
              float column=(U.x-.06*U.y)*82.+float(i)*27.36;
              float drift=hash(vec2(floor(column),float(i)));
              float t=fract(U.y+rain*(.39+drift*.65)+drift*31.);
              float streak=(1.-smoothstep(.0,.19,abs(fract(column)-.5)))*(1.-smoothstep(.0,.064,t));
              skyColor+=streak*vec3(.29,.36,.44);
            }
          }
          gl_FragColor=vec4(skyColor,1.);return;
        #endif
        #ifdef CODE
          if(readingTall>.5){gl_FragColor=vec4(.05,.08,.13,1.);return;}
          float scan=1.-smoothstep(.0,.28,abs(U.x+U.y*.23-1.66*travel[2]+.2));
          gl_FragColor=vec4(color+vec3(.025,.04,.058)+energy[2]*vec3(.11,.18,.27)*(.4+scan*.6),1.);return;
        #endif
        vec3 eye=normalize(cameraPosition-P);
        float edge=pow(1.-max(dot(n,eye),0.),3.);
        float ao=.19+.81*pow(L.x,.79);
        float top=max(0.,dot(n,normalize(vec3(.42,.77,.45))));
        float key=max(0.,dot(n,normalize(vec3(-.72,.54,.43))));
        vec3 amb=mix(vec3(.42,.47,.59),vec3(.68,.7,.74),day)*(.84+.72*top);
        vec3 sky=mix(vec3(.39,.59,1.19),vec3(1.15,1.07,.91),day);
        float win=(1.-.84*blindAmount)*L.y*(.35+key)*max(0.,1.-.12*(P.x+2.8));
        float pool=lamp(vec3(2.02,2.05,-1.59),3.7)*3.48;
        float led=lamp(vec3(clamp(P.x,-2.74,-.56),3.18,-2.345),6.)*.95
          +lamp(vec3(-1.045,clamp(P.y,.2,4.07),-2.34),11.)*.78
          +lamp(vec3(clamp(P.x,-1.49,2.49),1.32,-2.34),6.)*1.26;
        float screen=lamp(vec3(.39,2.13,-1.71),2.1);
        vec3 warm=vec3(1.0,.53,.215)*(1.23*led+pool)*(1.-day*.76);
        vec3 lit=amb+sky*win+warm+vec3(.19,.39,.69)*screen;
        vec3 reflected=reflect(-eye,n);
        float spec=pow(max(dot(reflected,normalize(vec3(-.76,.57,.32))),0.),12.);
        vec3 bulb=vec3(1.,.54,.215)*(1.-day*.64);
        float reading=lamp(vec3(-2.06,2.403,5.40),1.5)*2.65;
        for(int i=0;i<2;i++)reading+=lamp(vec3(-2.48,3.89,2.97+1.69*float(i)),2.7)*1.45;
        for(int i=0;i<3;i++)reading+=lamp(vec3(clamp(P.x,3.44,4.95),1.02+float(i)*1.038,-1.552),9.)*.86;
        // Local lights follow the physical fixtures and cast a warm pool
        // on nearby surfaces, including the wall behind the framed print.
        float accent=lamp(vec3(2.255,3.87,-2.24),5.)*(.66+1.36*energy[3])
          +lamp(vec3(.25,1.61,4.33),4.6)*(.56+1.24*energy[1])
          +lamp(vec3(-1.446,1.72,-1.65),7.)*(.19+energy[5])
          +lamp(vec3(-2.31,1.24,.53),8.)*(.27+energy[0])
          +lamp(vec3(4.20,3.07,-1.21),3.1)*energy[4]+lamp(vec3(3.862,3.64,-2.3),5.)*.55*energy[6];
        vec3 spill=reading*bulb+accent*vec3(1.,.66,.31)*(1.-day*.57)
          +screen*energy[2]*vec3(.37,.71,1.13);
        warm+=spill;lit+=spill;
        vec3 result=color*lit*ao+ao*(warm*.159+sky*(spec*.09*L.y+edge*.056)+screen*.055);
        #ifdef SOLID
          if(C.w<-.5){
            // Warm the exposed rim as the print swings into the picture light.
            float glint=1.-smoothstep(0.,.32,abs(P.y-4.3+2.5*travel[3]));
            result+=vec3(1.,.62,.24)*energy[3]*(.52+.38*glint);
          }else if(C.w>8.5){
            vec3 glaze=color*mix(vec3(.71,.73,.79),vec3(1.,.99,.94),.24+.76*top);
            float shine=pow(max(0.,dot(reflected,normalize(vec3(.55,.48,-.63)))),22.);
            result=glaze*(.973+.027*ao)+.041*warm+vec3(.14*shine+.055*edge);
          }else if(C.w>7.5){
            result=mix(result,color*(.71+.21*top),.19)+.11*edge*color;
          }else if(C.w>4.5&&C.w<6.5){
            result=mix(result,color*(.81+.17*top),C.w>5.5?.43:.23);
            result+=edge*vec3(.113,.099,.082)*ao;
          }else if(C.w>3.5&&C.w<4.5){
            result+=color*vec3(.22,.26,.10)*(.54+L.y)+.089*spec;
          }
        #endif
        result+=.008*(hash(gl_FragCoord.xy)-.5);
        gl_FragColor=vec4(result,1.);
      }`,
  }
  function warmRoomPrograms() {
    const group = new T.Group()
    const empty = new T.BufferGeometry()
    for (const variant of ['SOLID', 'SKY', 'SURFACE', 'CODE']) {
      const material = new T.ShaderMaterial({ ...roomShaders, defines: { [variant]: 1 } })
      group.add(new T.Mesh(empty, material))
    }
    renderer.compile(group, camera, scene)
    renderer.getContext().flush()
    return () => {
      for (const part of group.children) part.material.dispose()
      empty.dispose()
    }
  }
  let seed = 299
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const vec = (...a) => new T.Vector3(...a)
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-5, 5, 5, -5, 0.1, 60)
  const tau = Math.PI * 2
  let releasePrograms = warmRoomPrograms()
  let clockFace
  // Trace the distant skyline once so clouds always pass behind the mountains.
  const horizon = document.createElement('canvas')
  horizon.width = 2048
  horizon.height = 1280
  const mask = horizon.getContext('2d')
  function surface(id, w = 768, h = 768) {
    const sheet = document.createElement('canvas')
    sheet.width = w
    sheet.height = h
    const c = sheet.getContext('2d')
    const rect = (col, x = 0, y = 0, W = w, H = h) => {
      c.fillStyle = col
      c.fillRect(x, y, W, H)
    }
    const circle = (col, x, y, r) => {
      c.fillStyle = col
      c.beginPath()
      c.arc(x, y, r, 0, tau)
      c.fill()
    }
    const label = (col, str, x, y, size, font = 'monospace') => {
      c.fillStyle = col
      c.font = 'bold ' + size + 'px ' + font
      c.fillText(str, x, y)
    }
    const gradient = (...colors) => {
      const g = c.createLinearGradient(0, 0, 0, h)
      colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col))
      rect(g)
    }
    function ridge(col, x, y, slope, noise) {
      const path = new Path2D()
      path.moveTo(0, h)
      for (let i = 0; i <= w; i++) {
        const dx = Math.abs(i - x)
        path.lineTo(
          i,
          y +
            Math.pow(dx, 0.82) * slope +
            noise *
              (Math.sin(i * 0.014) +
                0.52 * Math.sin(i * 0.043) +
                0.18 * Math.sin(i * 0.137) +
                random() * 0.22)
        )
      }
      path.lineTo(w, h)
      c.fillStyle = col
      c.fill(path)
      if (id === 'sky') mask.fill(path)
    }
    if (id === 'sky' || id === 'morning') {
      const day = id === 'morning'
      gradient(
        ...(day
          ? ['#669bbf', '#b6dcf0', '#fff5d5', '#d0b599']
          : ['#111942', '#374d8c', '#8e9ecc', '#fba582', '#313756'])
      )
      if (!day)
        for (let i = 0; i < 470; i++)
          circle('#def6ff', random() * w, random() * h * 0.51, random() * 1.8)
      circle(day ? '#fffbcc' : '#ffefca', w * 0.501, h * 0.493, day ? 49 : 31)
      for (let i = 0; i < 64; i++)
        rect(
          '#ffdac323',
          random() * w,
          h * (0.42 + random() * 0.25),
          20 + random() * 220,
          random() * 5
        )
      ridge(day ? '#8ea8b3' : '#62648d', w * 0.13, h * 0.575, 1.25, 12)
      ridge(day ? '#68869a' : '#384677', w * 0.567, h * 0.497, 1.16, 9)
      ridge(day ? '#537687' : '#243158', w * 0.967, h * 0.583, 0.88, 14)
    }
    if (id === 'town' || id === 'daytown') {
      const day = id === 'daytown'
      // Reuse the same hillside layout in both lighting conditions.
      const previousSeed = seed
      seed = 4821
      ridge(day ? '#587972' : '#273655', w * 0.13, h * 0.6, 0.39, 13)
      function polygon(color, points) {
        c.fillStyle = color
        c.beginPath()
        for (const [x, y] of points) c.lineTo(x, y)
        c.closePath()
        c.fill()
      }
      function palm(x, y, size, color) {
        c.save()
        c.translate(x, y)
        c.scale(size, size)
        polygon(color, [
          [-2, 0],
          [2, 0],
          [8, -71],
          [6, -72],
        ])
        c.translate(7, -71)
        c.fillStyle = color
        for (let i = 0; i < 9; i++) {
          c.save()
          c.scale(i % 2 ? -1 : 1, 1)
          c.rotate(-1.1 + i * 0.195)
          const length = 23 + random() * 18
          c.beginPath()
          c.moveTo(0, 0)
          c.quadraticCurveTo(length * 0.6, -18, length, 11)
          c.quadraticCurveTo(length * 0.6, -7, 0, 0)
          c.fill()
          c.restore()
        }
        c.restore()
      }
      function cottage(x, y, scale) {
        c.save()
        c.translate(x, y)
        c.scale(scale, scale)
        const clay = random() < 0.6
        const roof = day ? (clay ? '#ae6950' : '#626766') : clay ? '#634555' : '#394561'
        rect(day ? '#c3b298' : '#384154', -38, -25, 76, 28)
        rect(day ? '#827768' : '#252c42', 17, -25, 21, 28)
        rect('#111d344d', -38, -25, 76, 6)
        rect(day ? '#544744' : '#191f32', -9, -17, 11, 18)
        for (const wx of [-29, 6, 23]) {
          const lit = random() < 0.45
          const glow = lit && !day
          if (glow) circle('#ffad4821', wx + 4, -11, 12)
          rect(glow ? '#ffc683' : day ? '#465755' : '#181f37', wx, -16, 8, 10)
          rect('#18213999', wx + 3, -16, 1, 10)
        }
        polygon(roof, [
          [-46, -24],
          [-21, -44],
          [18, -44],
          [46, -24],
        ])
        polygon('#151c375c', [
          [18, -44],
          [46, -24],
          [13, -24],
        ])
        rect(day ? '#734c42' : '#212639', -46, -25, 92, 3)
        rect(day ? '#d99772' : '#86616a', -22, -45, 42, 2)
        c.restore()
      }
      for (let k = 0; k < 4; k++) {
        const scale = [0.58, 0.94, 1.33, 1.74][k]
        const green = (
          day
            ? ['#45695e', '#35584e', '#28493e', '#203f35']
            : ['#202e49', '#19283e', '#142236', '#101c30']
        )[k]
        const ground = (x) =>
          h * 0.681 +
          [0, 145, 225, 330][k] +
          (k < 2 ? -19 * Math.sin(x * 0.008) : 23 * Math.sin(x * 0.008 + 2 * k)) +
          (k < 2 ? -6 * Math.sin(x * 0.016) : 9 * Math.sin(x * 0.023))
        for (let x = -50; x < w + 60; x += 12) {
          const y = ground(x)
          rect(green, x, y, 14, h - y)
          circle(green, x, y, 12 + random() * 16 * scale)
        }
        for (let x = 15; x < w; x += scale * (112 + random() * 96)) {
          const y = ground(x) + random() * 12
          if (random() < 0.82) cottage(x, y, scale * (0.8 + random() * 0.34))
          if (random() < 0.32)
            palm(x + 52 * scale, y + (k === 1 ? 47 : 0), scale * (0.73 + random() * 0.47), green)
        }
        for (let x = 0; x < w; x += 12) {
          const y = ground(x) + 17 * scale
          circle(green, x, y, scale * (14 + random() * 18))
        }
      }
      seed = previousSeed
    }
    if (id === 'code') {
      rect('#101b2d')
      rect('#23344a', 0, 0, w, 40)
      ;['#fa7561', '#ffc45b', '#64ce8e'].forEach((v, i) => circle(v, 25 + 24 * i, 20, 7))
      rect('#172438', 0, 40, 247, h)
      for (let i = 0; i < 18; i++) {
        rect(['#74aba9', '#f1bf5d', '#888abb'][i % 3], 23 + (i % 3) * 13, 83 + 29 * i, 14, 15)
        rect('#7793b8', 78, 85 + 29 * i, random() * 125 + 32, 10)
      }
      label('#bcc9dc', 'index.js', 284, 77, 23)
      rect('#f9ad67', 259, 95, 167, 4)
      const spans = ['#c99cf8', '#8fe6ec', '#ffac68', '#e2e6f3', '#acd995', '#ed7381']
      for (let i = 0; i < 18; i++) {
        label('#445773', String(i + 1), 272, 138 + i * 31, 19)
        let p = 335 + (i % 7 === 0 ? 0 : (i % 4) * 27)
        for (let j = 0; j < (i % 7 === 6 ? 1 : 3 + random() * 6); j++) {
          let width = 19 + random() * 95
          rect(spans[Math.floor(random() * 6)], p, 126 + i * 31, width, 13)
          p += width + 13
        }
      }
      for (let i = 0; i < 75; i++) rect(spans[i % 6], w - 145, 80 + i * 7, random() * 106, 3)
      rect('#306194', 0, h - 23, w, 23)
    }
    if (id === 'clock') {
      clockFace = () => {
        const [hours, minutes] = time.format(new Date()).split(':').map(Number)
        rect('#e0d6bc')
        c.save()
        c.translate(w / 2, h / 2)
        c.fillStyle = '#292321'
        c.font = 'bold 108px Arial'
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        for (let i = 0; i < 12; i++) {
          const a = (i * tau) / 12,
            x = Math.sin(a) * 298,
            y = -Math.cos(a) * 298
          if (i % 3 === 0) c.fillText(String(i || 12), x, y + 5)
          else circle('#292321', x, y, 17)
        }
        function hand(t, r, s, color) {
          c.save()
          c.rotate(t)
          rect(color, -s / 2, -r, s, r + 48)
          c.restore()
        }
        hand(((hours + minutes / 60) * tau) / 12, 182, 32, '#211e21')
        hand((minutes * tau) / 60, 238, 20, '#211e21')
        circle('#a64f28', 0, 0, 29)
        c.restore()
      }
      clockFace()
    }
    // Original foil card, printed once at the same aspect ratio as the model.
    if (id === 'nightOwl') {
      const navy = '#132841',
        gold = '#ffcf75',
        cream = '#ffefc6'
      rect(gold)
      rect(navy, 4, 4, 242, 312)
      rect(cream, 10, 10, 230, 300)
      label(navy, 'Duskwing', 20, 36, 23, 'serif')
      circle(navy, 216, 26, 15)
      label(gold, '3', 210, 32, 18)
      const sky = c.createLinearGradient(0, 49, 0, 222)
      sky.addColorStop(0, '#152353')
      sky.addColorStop(0.64, '#417992')
      sky.addColorStop(1, '#f6a76a')
      rect(sky, 15, 48, 220, 174)
      circle(gold, 125, 129, 72)
      for (const x of [31, 49, 189, 213]) {
        const y = 65 + ((x * 17) % 37)
        rect(cream, x - 1, y - 6, 2, 12)
        rect(cream, x - 5, y - 1, 10, 2)
      }
      c.save()
      c.beginPath()
      c.rect(15, 48, 220, 174)
      c.clip()
      c.translate(125, 0)
      const ellipse = (color, x, y, a, b, r = 0) => {
        c.fillStyle = color
        c.beginPath()
        c.ellipse(x, y, a, b, r, 0, tau)
        c.fill()
      }
      for (const side of [-1, 1]) {
        ellipse(navy, side * 72, 190, 24, 88, -side * 1.08)
        ellipse('#367676', side * 73, 179, 14, 69, -side * 1.08)
        ellipse(navy, side * 39, 113, 16, 36, -side * 0.52)
      }
      ellipse(navy, 0, 178, 57, 76)
      ellipse('#bd623b', 0, 148, 57, 52)
      for (const side of [-1, 1]) {
        ellipse(cream, side * 24, 149, 29, 31)
        ellipse(navy, side * 23, 150, 10, 12)
        circle(cream, side * 23 - 3, 146, 3)
        for (let j = 0; j < 3; j++)
          ellipse(gold, side * (9 + j * 13), 207 - j * 4, 3, 7, -side * 0.5)
      }
      ellipse(gold, 0, 167, 6, 10)
      c.restore()
      label(navy, 'NIGHT SCOUT', 22, 246, 16)
      label(navy, 'Draw a card at dusk.', 22, 269, 15)
      rect(navy, 10, 279, 230, 31)
      label(gold, '01 / 08', 20, 300, 14)
      label(cream, 'ATK  60', 157, 301, 16)
    }
    if (id === 'rug') {
      // Rasterize fibres into a single buffer rather than 95k canvas commands.
      const pixels = c.createImageData(w, h),
        rgb = pixels.data
      for (let k = 0; k < rgb.length; k += 4) {
        const speck = (random() - 0.5) * 13
        rgb[k] = 86 + speck
        rgb[k + 1] = 89 + speck
        rgb[k + 2] = 100 + speck
        rgb[k + 3] = 255
      }
      c.putImageData(pixels, 0, 0)
    }
    const map = new T.CanvasTexture(sheet)
    map.anisotropy = 4
    return map
  }
  const town = surface('town', 2048, 1280),
    daytown = { value: town }
  const maps = {
    sky: surface('sky', 2048, 1280),
    morning: surface('morning', 2048, 1280),
    code: surface('code', 1440, 768),
    rug: surface('rug'),
    nightOwl: surface('nightOwl', 250, 320),
    clock: surface('clock'),
  }
  const morning = { value: maps.sky }
  function prepareDaylight() {
    if (morning.value !== maps.sky) return
    morning.value = maps.morning
    daytown.value = surface('daytown', 2048, 1280)
    renderer.initTexture(daytown.value)
    renderer.initTexture(morning.value)
  }
  function syncClock() {
    clockFace()
    maps.clock.needsUpdate = true
    ui.contact.draw()
    requestDraw()
    clearTimeout(syncClock.timer)
    syncClock.timer = setTimeout(syncClock, 60010 - (Date.now() % 60000))
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) syncClock()
    else clearTimeout(refresh)
  })
  setTimeout(syncClock, 60010 - (Date.now() % 60000))

  // Merge static objects by texture. Two baked channels give ambient visibility
  // and soft window shadows independent of the camera angle.
  const batches = new Map()
  let cursor = 0
  // Mipmapped textures keep the short fibres and leaf veins stable through the zoom.
  function organicMap(isLeaf, coat) {
    const sheet = document.createElement('canvas')
    sheet.width = isLeaf ? 256 : 1024
    sheet.height = 512
    const c = sheet.getContext('2d')
    let seed = 764
    const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    c.fillStyle = '#808080'
    c.fillRect(0, 0, sheet.width, 512)
    if (isLeaf) {
      for (const side of [-1, 1]) {
        const light = c.createLinearGradient(128, 0, 128 + 128 * side, 0)
        light.addColorStop(0, side === 1 ? '#8a8a8a' : '#676767')
        light.addColorStop(0.73, '#949494')
        light.addColorStop(1, '#666666')
        c.fillStyle = light
        c.fillRect(128, 0, 128 * side, 512)
        for (let j = 0; j < 46; j++) {
          const y = 539 - j * 12 + rnd() * 4
          c.strokeStyle = j % 4 ? '#ffffff21' : '#ffffff70'
          c.lineWidth = j % 4 ? 1.1 : 2.5
          c.beginPath()
          c.moveTo(128, y)
          c.quadraticCurveTo(128 + side * 65, y - 25, 128 + side * 136, y - 119 + rnd() * 24)
          c.stroke()
        }
      }
      c.fillStyle = '#f2f2f2'
      c.beginPath()
      c.moveTo(124, 512)
      c.lineTo(128, 0)
      c.lineTo(132, 512)
      c.fill()
      for (let i = 0; i < 9500; i++) {
        c.fillStyle = i % 2 ? '#ffffff27' : '#0000002a'
        c.fillRect(rnd() * 256, rnd() * 512, 1 + rnd() * 3, 1 + rnd() * 2)
      }
    } else {
      const pixels = new ImageData(coat, 1024, 512)
      c.putImageData(pixels, 0, 0)
    }
    const map = new T.CanvasTexture(sheet)
    map.anisotropy = 4
    return { value: map }
  }
  const leafMap = organicMap(true),
    furMap = { value: null }
  const studio = makeStudio(T)
  const mountainMask = { value: new T.CanvasTexture(horizon) },
    ambientTime = { value: 0 }
  const { neck: neckOrigin, screen: phoneCenter, bindings, plaque, shelfZ } = studio.userData
  // Allocate once per draw group. Retain the bake offsets even when we
  // reorder the static geometry to draw foreground objects before the walls.
  studio.traverse((m) => {
    if (!m.isMesh) return
    const key = m.rolling ? 'rolling' : m.motion || (maps[m.finish] ? m.finish : 'solid')
    if (!batches.has(key)) batches.set(key, { items: [], count: 0, indexCount: 0 })
    const batch = batches.get(key),
      geo = m.geometry
    batch.items.push({ m, start: cursor })
    batch.count += geo.attributes.position.count
    batch.indexCount += geo.index.count
    cursor += 2 * geo.attributes.position.count
  })
  // Transform straight into the final vertex buffers. Reuse scratch space across meshes.
  // Preserve draw order. Record the bounds and index span of each fixed object
  // so a close-up can skip everything outside the orthographic camera.
  const ranges = []
  let staticGeo, fullIndex, croppedIndex
  const clipMatrix = new T.Matrix4(),
    frustum = new T.Frustum()
  function cullRoom(close) {
    if (!close) {
      staticGeo.setIndex(fullIndex)
      staticGeo.setDrawRange(0, Infinity)
      return
    }
    const original = fullIndex.array
    if (!croppedIndex)
      croppedIndex = new T.BufferAttribute(new original.constructor(original.length), 1).setUsage(
        T.DynamicDrawUsage
      )
    frustum.setFromProjectionMatrix(
      clipMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    )
    let count = 0
    for (const { box, start, end } of ranges) {
      if (!frustum.intersectsBox(box)) continue
      croppedIndex.array.set(original.subarray(start, end), count)
      count += end - start
    }
    croppedIndex.clearUpdateRanges()
    if (count) croppedIndex.addUpdateRange(0, count)
    croppedIndex.needsUpdate = true
    staticGeo.setIndex(croppedIndex)
    staticGeo.setDrawRange(0, count)
  }
  const normalMatrix = new T.Matrix3()
  function merge({ items, count, indexCount }, fixed) {
    const geo = new T.BufferGeometry()
    const pos = new Float32Array(count * 3),
      nor = new Float32Array(count * 3),
      uv = new Float32Array(count * 2)
    const ink = new Float32Array(count * 4),
      light = new Uint8Array(count * 2)
    const indices = count > 65535 ? new Uint32Array(indexCount) : new Uint16Array(indexCount)
    let offset = 0,
      used = 0
    for (let item = items.length - 1; item >= 0; item--) {
      const { m, start } = items[item],
        name = m.finish
      const mode = m.glaze
        ? 9
        : m.knit
          ? 8
          : m.linen
            ? 7
            : m.fur
              ? m.guard
                ? 6
                : 5
              : m.leaf
                ? 4
                : name === 'mesh'
                  ? 3
                  : name.startsWith('lit:')
                    ? 2
                    : name.startsWith('wood:')
                      ? 1
                      : 0
      const { attributes: a, index } = m.geometry
      const matrix = m.matrixWorld.elements
      const nm = normalMatrix.getNormalMatrix(m.matrixWorld).elements
      const xyz = a.position.array,
        normals = a.normal.array
      const rgb = mode === 3 ? 0x474852 : parseInt(name.slice(-6), 16)
      const red = (rgb >> 16) / 255,
        green = ((rgb >> 8) & 255) / 255,
        blue = (rgb & 255) / 255

      uv.set(a.uv.array, offset * 2)
      let minX = Infinity,
        minY = Infinity,
        minZ = Infinity,
        maxX = -Infinity,
        maxY = -Infinity,
        maxZ = -Infinity
      for (let i = 0; i < a.position.count; i++) {
        const j = offset + i,
          p = j * 4
        const src = i * 3,
          dst = j * 3
        const x = xyz[src],
          y = xyz[src + 1],
          z = xyz[src + 2]
        pos[dst] = matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12]
        pos[dst + 1] = matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13]
        pos[dst + 2] = matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14]
        if (fixed) {
          minX = Math.min(minX, pos[dst])
          minY = Math.min(minY, pos[dst + 1])
          minZ = Math.min(minZ, pos[dst + 2])
          maxX = Math.max(maxX, pos[dst])
          maxY = Math.max(maxY, pos[dst + 1])
          maxZ = Math.max(maxZ, pos[dst + 2])
        }
        const nx = normals[src],
          ny = normals[src + 1],
          nz = normals[src + 2]
        const dx = nm[0] * nx + nm[3] * ny + nm[6] * nz
        const dy = nm[1] * nx + nm[4] * ny + nm[7] * nz
        const dz = nm[2] * nx + nm[5] * ny + nm[8] * nz
        const inv = 1 / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1)
        nor[dst] = dx * inv
        nor[dst + 1] = dy * inv
        nor[dst + 2] = dz * inv
        if (m.coat) {
          const shade = 0.145 + 0.765 * m.coat[i]
          ink[p] = shade * 1.16
          ink[p + 1] = shade * 0.995
          ink[p + 2] = shade * (0.767 + 0.095 * m.coat[i])
        } else {
          ink[p] = red
          ink[p + 1] = green
          ink[p + 2] = blue
        }
        ink[p + 3] = m.motion === 'frame' ? -1 : mode
      }
      light.set(bake.subarray(start, start + 2 * a.position.count), 2 * offset)
      const list = index.array
      if (fixed)
        ranges.push({
          box: new T.Box3(vec(minX, minY, minZ), vec(maxX, maxY, maxZ)).expandByScalar(0.001),
          start: used,
          end: used + list.length,
        })
      for (let k = 0; k < list.length; k++) indices[used++] = offset + list[k]
      offset += a.position.count
    }
    for (const [name, arr, n] of [
      ['position', pos, 3],
      ['normal', nor, 3],
      ['uv', uv, 2],
      ['paint', ink, 4],
      ['light', light, 2],
    ])
      geo.setAttribute(name, new T.BufferAttribute(arr, n, name === 'light'))
    geo.setIndex(new T.BufferAttribute(indices, 1))
    return geo
  }
  const blindAmount = { value: 0 }
  let blindTarget = 0,
    blindStart = 0,
    blindFrom = 0
  function toggleBlinds() {
    if (state.stop || journey) return
    blindTarget = 1 - blindTarget
    blindStart = performance.now()
    blindFrom = blindAmount.value
    $('#blind').setAttribute('aria-pressed', String(!!blindTarget))
    $('#blind').textContent = blindTarget ? 'Open window blinds' : 'Close window blinds'
    requestDraw()
  }
  $('#blind').onclick = toggleBlinds
  const readingTall = { value: 0 },
    daylight = { value: 0 },
    rain = { value: 0 },
    spin = { value: 0 }
  const energy = new Float32Array(7),
    travel = new Float32Array(7)
  const neck = new T.Group()
  neck.position.copy(neckOrigin)
  scene.add(neck)
  // Geometry is batched in world space. Restore just the moving pivots.
  const pivots = {}
  for (const name of ['pull', 'stylus', 'ear', 'frame', 'certificate']) {
    const pivot = (pivots[name] = new T.Group())
    pivot.position.copy(studio.userData[name])
    scene.add(pivot)
    if (name === 'ear') neck.attach(pivot)
  }
  let chair, volume, torso, legs, eyes, lids, handset
  let bake = await window.studioBake
  if (!bake) {
    showText(true)
    return
  }
  for (const [key, g] of batches) {
    const geo = merge(g, key === 'solid')
    if (key === 'solid') {
      staticGeo = geo
      fullIndex = geo.index
    }
    const material = new T.ShaderMaterial({
      defines: {
        [key === 'code' || key === 'sky' ? key.toUpperCase() : maps[key] ? 'SURFACE' : 'SOLID']: 1,
      },
      uniforms: {
        blindAmount,
        blindPart: { value: key === 'blinds' ? 1 : key === 'tapes' ? 2 : 0 },
        leafMap,
        furMap,
        mountainMask,
        ambientTime,
        tex: { value: maps[key] || null },
        morning,
        town: { value: town },
        daytown,
        readingTall,
        day: daylight,
        rain,
        spin,
        energy: { value: energy },
        travel: { value: travel },
      },
      ...roomShaders,
    })
    const part = new T.Mesh(geo, material)
    // The room shell encloses every camera pose. Skip its full bounds scan.
    if (key === 'solid' || key === 'blinds' || key === 'tapes') part.frustumCulled = false
    scene.add(part)
    if (['head', 'eyes', 'lids'].includes(key)) neck.attach(part)
    if (pivots[key]) pivots[key].attach(part)
    if (key === 'handset') handset = part
    if (key === 'eyes') eyes = part
    if (key === 'lids') lids = part
    if (key === 'legs') legs = part
    if (key === 'breath') torso = part
    if (key === 'rolling') chair = part
    if (key === 'volume') volume = part
  }
  batches.clear()
  studio.clear()
  bake = window.studioBake = null
  // The plane pivots around the cup's vertical axis and depth-tests against the room.
  const steam = new T.Mesh(
    new T.PlaneGeometry(0.48, 0.62),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { ambientTime },
      vertexShader: `
      varying vec2 st;
      void main(){
        st=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 st;
      uniform float ambientTime;
      float wisp(float offset,float phase){
        float h=st.y;
        float flow=ambientTime*1.65-5.6*h+phase;
        float center=offset+h*(.14+.13*sin(flow)+.065*sin(1.67*flow+phase))
                    +.034*sin(flow*.71);
        float dist=(st.x-center)/(.042+.103*h);
        return exp(-dist*dist)*(.73+.27*cos(flow*1.26));
      }
      void main(){
        float density=wisp(.404,0.)+.75*wisp(.565,2.4);
        float fade=smoothstep(0.,.13,st.y)*(1.-smoothstep(.18,.98,st.y));
        gl_FragColor=vec4(1.,.95,.89,.26*density*fade);
      }`,
    })
  )
  steam.position.copy(studio.userData.coffee)
  steam.position.y += 0.317
  scene.add(steam)

  // Expand only the ribcage and its markings, leaving the chin and paws at rest.
  const anchor = torso.geometry.boundingBox || new T.Box3().setFromObject(torso)
  const base = anchor.getCenter(new T.Vector3())
  base.y = anchor.min.y + 0.066
  const cameraAim = vec()
  const catCenter = vec(2.485, 0.612, 2.865)
  let wakeTime = null
  function wakeCat() {
    if (state.stop || journey || wakeTime !== null) return
    wakeTime = performance.now()
    requestDraw()
  }
  $('#wake').onclick = wakeCat
  // Lift the head from the paws, reach forward, scan each side, then tuck back in.
  function poseCat(now, lift) {
    const t = wakeTime === null ? -1 : (now - wakeTime) / 1000
    const still = reduced.matches
    if (t >= (still ? 1.6 : 7.82)) wakeTime = null
    const ease = (a, b) => T.MathUtils.smoothstep(t, a, b)
    const hold = (a, b, c, d) => ease(a, b) - ease(c, d)
    const rise = still ? 0 : hold(0.25, 1.32, 5.65, 7.35)
    const stretch = still ? 0 : hold(1.05, 2.13, 2.38, 3.34)
    const look = still
      ? 0
      : -0.77 * hold(2.71, 3.56, 3.98, 4.96) + 0.64 * hold(4.14, 5.02, 5.49, 6.46)
    const blink =
      hold(0.54, 0.61, 0.69, 0.78) + hold(3.9, 3.98, 4.07, 4.17) + hold(5.52, 5.62, 5.75, 5.86)
    eyes.visible = still ? wakeTime !== null : hold(0.08, 0.33, 6.22, 6.71) - blink > 0.5
    lids.visible = !eyes.visible
    neck.position.copy(neckOrigin)
    neck.position.y += 0.138 * rise - 0.055 * stretch + 0.006 * rise * lift
    neck.position.z += 0.065 * stretch
    neck.rotation.set(-0.24 * rise + 0.39 * stretch, look, -0.12 * look + 0.056 * stretch, 'YXZ')
    legs.position.set(0.044 * stretch, 0.008 * rise + 0.012 * stretch, 0.14 * stretch)
    torso.scale.set(
      1 + 0.012 * lift,
      1 + 0.073 * lift + 0.128 * stretch + 0.05 * rise,
      1 + 0.029 * lift + 0.11 * stretch
    )
    torso.position.copy(base).multiply(torso.scale).negate().add(base)
    torso.position.z += 0.032 * stretch
  }
  function drift(now) {
    const moving = !reduced.matches
    const t = (ambientTime.value = moving ? now * 0.001 : 0)
    const phase = t * 1.83 + 0.18 * Math.sin(t * 0.49)
    const lift = moving
      ? Math.pow(0.5 - 0.5 * Math.cos(phase), 1.45) * (0.92 + 0.08 * Math.sin(t * 0.72))
      : 0
    poseCat(now, lift)
    steam.rotation.y = yaw
    steam.visible = moving
  }
  const bloom = document.createElement('canvas')
  bloom.width = bloom.height = 128
  const b = bloom.getContext('2d'),
    fade = b.createRadialGradient(64, 64, 0, 64, 64, 64)
  ;[
    [0, 1],
    [0.16, 0.56],
    [0.44, 0.15],
    [1, 0],
  ].forEach(([s, v]) => fade.addColorStop(s, 'rgba(255,255,255,' + v + ')'))
  b.fillStyle = fade
  b.fillRect(0, 0, 128, 128)
  const glowMap = new T.CanvasTexture(bloom),
    glows = []
  function glow(x, y, z, r, c, strength) {
    glows.push({ x, y, z, r, c, strength })
  }
  glow(2.02, 2.089, -1.58, 1.81, 0xffa54e, 0.78)
  glow(0.34, 2.14, -1.92, 2.94, 0x508fff, 0.146)
  glow(-2.8, 2.38, 0.42, 4.36, 0x668cff, 0.165)
  for (let i = 0; i < 11; i++) glow(-1.07, 0.29 + i * 0.383, -2.459, 0.94, 0xff8936, 0.206)
  for (let i = 0; i < 7; i++) glow(-2.62 + 0.326 * i, 3.236, -2.32, 0.84, 0xff9641, 0.26)

  glow(-2.059, 2.403, 5.403, 2.65, 0xffa253, 0.66)
  for (const z of [2.97, 4.66]) glow(-2.583, 4.002, z, 1.51, 0xffc174, 0.22)
  // Batch all the additive, camera-facing lamp halos into a single draw.
  const glowOpacity = { value: 1 }
  const haloGeo = new T.BufferGeometry()
  const centers = [],
    corners = [],
    tints = [],
    faces = []
  glows.forEach(({ x, y, z, r, c, strength }, i) => {
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      centers.push(x, y, z)
      corners.push(u, v, r, x === -2.8 ? 1 : 0)
      tints.push((c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255, strength)
    }
    const a = i * 4
    faces.push(a, a + 1, a + 2, a, a + 2, a + 3)
  })
  haloGeo.setAttribute('position', new T.Float32BufferAttribute(centers, 3))
  haloGeo.setAttribute('corner', new T.Float32BufferAttribute(corners, 4))
  haloGeo.setAttribute('tint', new T.Float32BufferAttribute(tints, 4))
  haloGeo.setIndex(faces)
  const halos = new T.Mesh(
    haloGeo,
    new T.ShaderMaterial({
      uniforms: { glowOpacity, blindAmount, bloom: { value: glowMap } },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
      uniform float glowOpacity,blindAmount;
      attribute vec4 corner,tint;varying vec4 tone;varying vec2 st;
      void main(){
        st=corner.xy;tone=vec4(tint.rgb,tint.a*glowOpacity*(1.-.85*corner.w*blindAmount));
        vec4 center=modelViewMatrix*vec4(position,1.);
        center.xy+=(st-.5)*corner.z;
        // Keep the task lamp bloom behind the nearby cup and desk surface.
        if(tint.a>.75)center.z-=.31;
        gl_Position=projectionMatrix*center;
      }`,
      fragmentShader: `
      uniform sampler2D bloom;varying vec4 tone;varying vec2 st;
      void main(){gl_FragColor=texture2D(bloom,st)*tone;}`,
    })
  )
  halos.frustumCulled = false
  scene.add(halos)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const center = vec(1.105, 2.011, 1.488),
    home = center.clone()
  const diagonal = Math.PI / 4,
    iso = Math.asin(1 / Math.sqrt(3))
  const poses = [
    [home, diagonal, iso, 12.94, 11.96],
    [
      vec(0.091, 0.9046 + 0.0624 * aboutScale, 4.248),
      -1.73,
      1.51,
      1.01 * aboutScale,
      0.68 * aboutScale,
    ],
    [vec(0.343, 2.234, -2.03), 0.033, 0.057, 2.67, 1.38],
    [vec(2.257, 3.12, -2.443), 0.105, 0.046, 1.285, 1.65],
    [vec(4.207, 2.027, shelfZ + 0.398), 0.028, 0.037, 1.52, 2.076],
    [phoneCenter, 0.34, 0.26, 0.424, 0.817],
    [plaque.center, 0, plaque.incline, 1.32 * plaque.scale, 1.004 * plaque.scale],
  ]
  const vertical = [vec(0.343, 2.234, -2.03), -0.036, 0.018, 0.73, 1.209]
  let yaw = diagonal,
    pitch = iso,
    span = 12.7,
    target = yaw,
    tilt = pitch,
    light = 0,
    drag,
    then = 0,
    frame = 0,
    refresh,
    aspect = 1
  let journey = null,
    wheelSum = 0,
    lastWheel = -1000,
    wheelLock = 0
  furMap.value = organicMap(false, await window.coatPixels).value
  window.coatPixels = null
  await window.studioFonts
  const ui = makeSurfaces(T, scene, requestDraw, phoneCenter, bindings, plaque, shelfZ),
    { state } = ui
  pivots.frame.attach(ui.exp.board)
  pivots.certificate.attach(ui.register.board)
  const links = [...document.querySelectorAll('nav a')]
  let highlighted = 0,
    bookPeek = 0
  let open = 0,
    hoverAt = 0,
    restAt = Infinity
  const order = [1, 2, 3, 4, 6, 5, 0]
  const cues = [1, 2, 3, 4, 6, 5, 0, -3, -2]
  const clamp = T.MathUtils.clamp
  function highlight(i = 0) {
    if (!stage.classList.contains('ready') || state.stop || journey) i = 0
    if (i === highlighted) return
    highlighted = i
    hoverAt = performance.now()
    requestDraw()
  }
  // Each fixture catches the light in turn, then sits still between passes.
  // Pointer and keyboard focus take priority over the ambient sequence.
  function animateObjects(now, k) {
    const idle =
      now >= restAt &&
      !state.stop &&
      !journey &&
      !drag &&
      !highlighted &&
      !reduced.matches &&
      wakeTime === null
    const elapsed = Math.max(0, now - restAt)
    const introLength = cues.length * 1100
    const intro = elapsed < introLength
    const gap = intro ? 1100 : 4000
    const cycle = intro ? elapsed : elapsed - introLength
    const age = cycle % gap
    const step = Math.floor(cycle / gap) % cues.length
    const duration = intro ? 1100 : 1720
    let changing = false
    for (let i = 0; i < order.length; i++) {
      const focused = highlighted === (i || -1)
      const catchLight = idle && age >= 0 && age < duration && i === cues[step]
      const pulse = catchLight ? Math.sin((Math.PI * age) / duration) ** 2 : 0
      const goal = focused ? 1 : pulse * 0.68
      const motion = focused ? clamp((now - hoverAt) / 720, 0, 1) : catchLight ? age / duration : 0
      energy[i] = reduced.matches ? 0 : energy[i] + (goal - energy[i]) * k
      travel[i] = reduced.matches ? 0 : motion
      if (
        !idle &&
        !reduced.matches &&
        (Math.abs(goal - energy[i]) > 0.004 || (focused && motion < 1))
      )
        changing = true
    }
    // A single gesture on approach, repeated only on the room's idle tour.
    function gesture(id) {
      if (reduced.matches || state.stop || journey) return 0
      const t =
        highlighted === id
          ? (now - hoverAt) / 1060
          : idle && cues[step] === id
            ? age / duration
            : -1
      if (t < 0 || t >= 1) return 0
      if (!idle) changing = true
      return Math.sin(t * Math.PI) ** 2 * Math.sin(t * 2 * Math.PI)
    }
    // Suspend the print and its clickable surface from the same top edge.
    pivots.frame.rotation.x = -0.102 * energy[3]
    pivots.frame.rotation.z = 0.042 * gesture(3)
    pivots.pull.rotation.x = 0.139 * gesture(-3)
    pivots.ear.rotation.z = 0.33 * gesture(-2)
    pivots.stylus.rotation.y = 0.16 * energy[0]
    handset.position.y = 0.041 * energy[5]
    ui.contact.board.position.y = phoneCenter.y + handset.position.y
    volume.position.z = 0.099 * energy[4]
    pivots.certificate.rotation.x = 0.105 * energy[6]
    // Keep the book closed during idle glints. Only a deliberate hover lifts it.
    const targetPeek = highlighted === 1 && !state.stop && !reduced.matches ? 1 : 0
    bookPeek += (targetPeek - bookPeek) * k
    if (Math.abs(targetPeek - bookPeek) < 0.001) bookPeek = targetPeek
    else changing = true
    ui.move(open, energy, travel, bookPeek)
    if (changing) return 0
    if (idle) return age < duration ? 66 : gap - age + 12
    return Infinity
  }

  links.forEach((el, i) => {
    el.onpointerenter = el.onfocus = () => highlight(i)
    el.onpointerleave = el.onblur = () => highlight()
    el.onclick = () => {
      if (!i && location.hash === '#hero') route()
    }
  })
  const ray = new T.Raycaster(),
    devices = []
  for (const o of ui.surfaces) devices.push(o.board)
  const routes = new Map()
  // Transparent pick volumes for the monitor, shelf, book, phone and turntable.
  function pick(x, y, z, w, h, d, id) {
    const region = new T.Mesh(
      new T.BoxGeometry(w, h, d),
      new T.MeshBasicMaterial({ visible: false })
    )
    region.position.set(x, y, z)
    region.updateMatrixWorld()
    devices.push(region)
    routes.set(region, id)
  }
  pick(-2.583, 3.14, 1.59, 0.126, 1.23, 0.158, -3)
  pick(-2.798, 2.45, 0, 0.2, 2.49, 3.49, -3)
  pick(0.343, 2.23, -2.03, 2.144, 1.15, 0.16, 2)
  pick(4.21, 2.02, shelfZ + 0.43, 1.83, 2.12, 0.14, 4)
  pick(0.091, 0.985, 4.248, 0.61 * aboutScale, 0.18 * aboutScale, 0.53 * aboutScale, 1)
  pick(...phoneCenter.toArray(), 0.392, 0.668, 0.218, 5)
  pick(-2.447, 1.013, 0.544, 0.84, 0.177, 1.06, -1)
  pick(2.485, 0.646, 2.865, 0.96, 0.602, 0.894, -2)
  const touchCenters = [
    vec(-2.447, 1.013, 0.544),
    ...poses.slice(1).map((x) => x[0]),
    vec(2.485, 0.607, 2.865),
  ]
  function nearby(e, r) {
    let distance = 25,
      choice = null
    for (let i = 0; i < touchCenters.length; i++) {
      const p = touchCenters[i].clone().project(camera)
      const d = Math.hypot(
        r.left + r.width * (0.5 + p.x * 0.5) - e.clientX,
        r.top + r.height * (0.5 - p.y * 0.5) - e.clientY
      )
      if (d < distance) {
        distance = d
        choice = i === touchCenters.length - 1 ? -2 : i || -1
      }
    }
    return choice
  }
  // Fit the projected footprint and wall height, including the plinth.
  function portraitRoom() {
    return innerWidth < 720 && innerWidth / innerHeight <= 0.75
  }
  function roomSpan(a, b) {
    if (!portraitRoom())
      return Math.max(
        innerWidth < 720 ? 12.54 : 12.94,
        aspect * (4.71 * Math.cos(b) + 12.14 * Math.sin(b) + 1.1)
      )
    const width = 8.59 * Math.cos(a) + 8.64 * Math.sin(a)
    const depth = 8.59 * Math.sin(a) + 8.64 * Math.cos(a)
    return Math.max(width + 0.21, aspect * (4.77 * Math.cos(b) + depth * Math.sin(b) + 0.42))
  }
  function pose() {
    const [p, a, b, w, h] = state.stop === 2 && state.vertical ? vertical : poses[state.stop]
    const tight = innerWidth < 720
    if (!state.stop) {
      const a = portraitRoom() ? 0.32 : diagonal,
        b = portraitRoom() ? 0.865 : iso
      return { p: home, a, b, s: roomSpan(a, b) }
    }
    if (state.stop === 1 && state.singlePage) {
      return {
        p: p.clone().add(vec(0.1764 * aboutScale, 0, 0).applyAxisAngle(vec(0, 1, 0), -1.73)),
        a,
        b,
        s: aboutScale * Math.max(0.413, aspect * 0.575),
      }
    }
    const width = tight
      ? [12.54, 0.812 * aboutScale, 0.77, 1.12, 1.14, 0.405, 1.185 * plaque.scale][state.stop]
      : w
    return { p, a, b, s: Math.max(width, aspect * h) }
  }
  let lastRoomPortrait
  let lastWidth = 0,
    lastHeight = 0,
    lastDpr = 0
  function resize() {
    const { clientWidth: w, clientHeight: h } = stage
    if (!w || !h) return
    if (lastWidth === w && lastHeight === h && lastDpr === devicePixelRatio) return
    lastWidth = w
    lastHeight = h
    lastDpr = devicePixelRatio
    const ratio = Math.min(2, Math.max(1.63, devicePixelRatio), Math.sqrt(3400000 / (w * h)))
    if (canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio))
      renderer.setDrawingBufferSize(w, h, ratio)
    aspect = w / h
    const portrait = w < 980 && aspect < 1.18
    const singlePage = aspect < 1.045
    if (state.vertical !== portrait || state.singlePage !== singlePage) {
      state.singlePage = singlePage
      state.vertical = portrait
      if (stage.classList.contains('ready')) {
        ui.paint()
        semantic()
      }
    }
    const dest = pose()

    if (journey) journey.dest = dest
    else {
      span = dest.s
      if (state.stop || (!drag && lastRoomPortrait !== portraitRoom())) {
        yaw = target = dest.a
        pitch = tilt = dest.b
        center.copy(dest.p)
      }
    }
    if (!state.stop) {
      lastRoomPortrait = portraitRoom()
    }
    requestDraw()
  }
  const whenIdle = window.requestIdleCallback || ((fn) => setTimeout(fn, 70))
  function prepareFirst() {
    if (document.hidden || state.stop || journey || wakeTime !== null || drag) return
    ui.prepareMonitor(renderer, whenIdle)
  }
  let croppedPose = ''
  function requestDraw() {
    if (!frame) frame = requestAnimationFrame(draw)
  }
  function draw(now) {
    clearTimeout(refresh)
    frame = 0
    if ($('#studio').hidden || document.hidden) return
    const k = reduced.matches ? 1 : 1 - Math.exp(-Math.min(60, now - then) / 70)
    const elapsed = clamp((now - then) / 1000, 0, 0.25)
    then = now
    if (journey) {
      if (!journey.start) journey.start = now
      const { start, from, a, b, s, dest, bow, opening, leaf } = journey
      const t = reduced.matches
        ? 1
        : clamp(
            (now - start) / (touchLayout.matches ? (opening ? 1050 : 690) : opening ? 1590 : 960),
            0,
            1
          )
      const dolly = opening ? Math.min(t * 1.42, 1) : t
      const f = dolly * dolly * (3 - 2 * dolly)
      open = opening
        ? leaf + (1 - leaf) * clamp((t - 0.39) / 0.61, 0, 1)
        : leaf * (1 - clamp(t * 1.28, 0, 1))
      center.lerpVectors(from, dest.p, f)
      yaw = a + (dest.a - a) * f
      const arc = opening || leaf > 0 ? Math.sin(Math.PI * f) * 0.63 : 0
      pitch = Math.min(1.556, b + (dest.b - b) * f + arc)
      span = s + (dest.s - s) * f + bow * 4 * f * (1 - f)
      if (t === 1) {
        journey = null
        target = yaw
        tilt = pitch
        if (state.stop !== 2) ui.paint()
        else whenIdle(ui.loadPreviews)
      }
    } else {
      yaw += (target - yaw) * k
      pitch += (tilt - pitch) * k
    }
    daylight.value += (light - daylight.value) * k
    const roll = 1 - T.MathUtils.smoothstep(center.distanceTo(poses[2][0]), 0.38, 1.85)
    const clearPhone = 1 - T.MathUtils.smoothstep(center.distanceTo(phoneCenter), 0.32, 1.65)
    chair.position.set(-1.28 * roll + 0.62 * clearPhone, 0, 0.831 * roll)
    if (blindAmount.value !== blindTarget) {
      const f = reduced.matches ? 1 : T.MathUtils.smootherstep(now - blindStart, 0, 1040)
      blindAmount.value = blindFrom + (blindTarget - blindFrom) * f
    }
    const visible = T.MathUtils.smoothstep(span, 2.6, 7.5)
    halos.visible = visible > 0
    glowOpacity.value = (1 - daylight.value * 0.88) * visible
    const roomSize = state.stop || journey ? span : roomSpan(yaw, pitch)
    // Frame the cat transiently, leaving the user's orbit and section poses intact.
    const age = wakeTime === null ? -1 : (now - wakeTime) / 1000
    const focus =
      state.stop || journey || reduced.matches
        ? 0
        : T.MathUtils.smootherstep(age, 0, 1.57) - T.MathUtils.smootherstep(age, 6.21, 7.82)
    const size = roomSize / (1 + focus * (aspect < 0.85 ? 1.54 : 0.87))
    const aim = cameraAim.copy(center).lerp(catCenter, 0.88 * focus)
    camera.right = size / 2
    camera.left = -size / 2
    camera.top = size / aspect / 2
    camera.bottom = -camera.top
    camera.updateProjectionMatrix()
    camera.position.setFromSphericalCoords(18, Math.PI / 2 - pitch, yaw).add(aim)
    camera.lookAt(aim)
    camera.updateMatrixWorld()
    rain.value = reduced.matches ? 0 : now / 1000
    if (playing && !reduced.matches) spin.value += elapsed
    drift(now)
    const ambientDelay = !state.stop && !reduced.matches ? 48 : Infinity
    const wakeDelay =
      wakeTime === null ? Infinity : reduced.matches ? Math.max(1, 1600 - now + wakeTime) : 0
    const delay = Math.min(animateObjects(now, k), ambientDelay, wakeDelay)
    readingTall.value = state.vertical && state.stop === 2 ? 1 : 0
    // Only rebuild on arrival or resize. Orbit, travel and cat animation use
    // the full static index, with no per-frame uploads.
    const poseKey = state.stop && !journey ? [state.stop, lastWidth, lastHeight].join('/') : ''
    if (poseKey !== croppedPose) {
      cullRoom(!!poseKey)
      croppedPose = poseKey
    }
    renderer.render(scene, camera)
    if (releasePrograms) {
      releasePrograms()
      releasePrograms = null
    }
    if (!stage.classList.contains('ready')) {
      // Match the neutral loading preview before starting the idle tour.
      restAt = performance.now() + 600
      stage.classList.add('ready')
      whenIdle(prepareFirst)
      whenIdle(prepareDaylight)
    }
    if (
      blindAmount.value !== blindTarget ||
      journey ||
      !delay ||
      Math.abs(target - yaw) + Math.abs(tilt - pitch) + Math.abs(daylight.value - light) > 0.0008
    )
      requestDraw()
    else if (Number.isFinite(delay)) {
      // Base the next deadline on the start of this frame, not the end of the GPU submission.
      refresh = setTimeout(requestDraw, Math.max(0, delay - (performance.now() - now) - 7))
    }
  }
  const projectHash = (i) =>
    i === 0 ? '#projects' : i === firstWorkProject ? '#work-projects' : '#project-' + projects[i].id
  function activate(action) {
    if (action === 'cert-prev' || action === 'cert-next') {
      if (journey || ui.paging || certificatePages < 2) return
      const direction = action === 'cert-next' ? 1 : -1
      ui.focus('')
      state.certPage = (state.certPage + direction + certificatePages) % certificatePages
      ui.turnCertificates(reduced.matches ? 0 : direction)
      semantic()
      return
    }
    if (action === 'preview') {
      state.preview = !state.preview
      ui.paint()
      semantic()
      return
    }
    if (action === 'personal') action = '#projects'
    if (action === 'work') action = '#work-projects'
    if (action === 'prev' || action === 'next') {
      const dir = action === 'prev' ? -1 : 1
      action = projectHash((state.project + dir + projects.length) % projects.length)
    }
    if (!action) return
    if (action[0] === '#') {
      if (location.hash === action) route()
      else location.hash = action
    } else if (action.startsWith('mailto:')) location.href = action
    else window.open(action, '_blank', 'noopener,noreferrer')
  }
  function semantic() {
    const holder = $('#accessible')
    const p = projects[state.project]
    holder.innerHTML =
      '<h1>' +
      names[state.stop] +
      ' · ' +
      ([1, 6].includes(state.stop) ? fullName : 'Suyoga Gitayana') +
      '</h1>' +
      [
        '<p>' + roleTitle + '. Use the section links to explore.</p>',
        '<p>' + roleTitle + '. ' + intro + ' Open to work.</p>',
        '<h2>' + p.name + '</h2><p>' + p.desc + '</p>',
        experience,
        skillsMarkup,
        '<p>Open to work</p>',
        '<p>Certifications, page ' + (state.certPage + 1) + ' of ' + certificatePages + '</p>',
      ][state.stop]
    for (const item of ui.selected?.links || []) {
      const btn = document.createElement('button')
      btn.textContent = item.label
      btn.onclick = () => activate(item.action)
      btn.onfocus = () => ui.focus(item.id)
      btn.onblur = () => ui.focus('')
      holder.append(btn)
    }
  }
  function route(initial = false) {
    const id = location.hash.slice(1)
    if (id === 'text') {
      showText()
      return
    }
    $('#plain').hidden = true
    $('#studio').hidden = false
    const old = state.stop,
      prior = state.project
    ui.focus('')
    highlight()
    canvas.style.cursor = ''
    const story = id.startsWith('story-'),
      project = id.startsWith('project-')
    let index =
      story || project
        ? projects.findIndex((p) => p.id === id.slice(story ? 6 : 8).split('/')[0])
        : -1
    if (id === 'work-projects') index = firstWorkProject
    state.stop = index >= 0 ? 2 : Math.max(0, stops.indexOf(id))
    if (old !== state.stop)
      state.certPage = old === 5 && state.stop === 6 ? certificatePages - 1 : 0
    resetHint()
    if (!initial && !state.stop) restAt = performance.now() + 960
    state.project = Math.max(index, 0)
    state.preview = false
    $('#studio').classList.toggle('reading', state.stop > 0)
    links.forEach((e, i) => {
      e.tabIndex = state.stop || i === 0 ? -1 : 0
      if (i === state.stop) e.setAttribute('aria-current', 'page')
      else e.removeAttribute('aria-current')
    })
    document.title =
      (state.stop === 2 ? projects[state.project].name : state.stop ? names[state.stop] : 'Home') +
      ' — Suyoga Gitayana'
    const from = center.clone(),
      a = yaw,
      b = pitch
    let s = old || journey ? span : roomSpan(a, b)
    if (wakeTime !== null) {
      // Starting another section mid-stretch should continue from the current frame.
      from.copy(camera.position).addScaledVector(camera.getWorldDirection(vec()), 18)
      s = camera.right * 2
      wakeTime = null
    }
    resize()
    const dest = pose()
    if (initial || reduced.matches) {
      open = state.stop === 1 ? 1 : 0
      journey = null
      center.copy(dest.p)
      yaw = target = dest.a
      pitch = tilt = dest.b
      span = dest.s
    } else if (old !== state.stop || !state.stop) {
      journey = {
        start: 0,
        from,
        a,
        b,
        s,
        dest,
        opening: state.stop === 1,
        leaf: open,
        bow: old && state.stop ? Math.min(5, from.distanceTo(dest.p) * 0.86) : 0,
      }
    }
    const slide = old === 2 && state.stop === 2 && !reduced.matches
    if (!journey && state.stop === 2) whenIdle(ui.loadPreviews)
    ui.paint(false, slide ? Math.sign(state.project - prior) : 0)
    semantic()
    requestDraw()
  }
  function getHit(e) {
    if (journey) return
    if (state.stop === 6 && ui.paging) return { id: 'paper' }
    const r = canvas.getBoundingClientRect()
    ray.setFromCamera(
      { x: ((e.clientX - r.left) * 2) / r.width - 1, y: 1 - ((e.clientY - r.top) * 2) / r.height },
      camera
    )
    for (const hit of ray.intersectObjects(devices, false)) {
      const board = hit.object
      if (!board.visible) continue
      const o = ui.surfaces.find((p) => p.board === board)
      if (!state.stop) {
        const n = o ? o.stop : routes.get(board)
        if (n === 0) continue
        return {
          id: 'view' + n,
          action: n === -3 ? 'blind' : n === -2 ? 'cat' : n < 0 ? 'audio' : '#' + stops[n],
        }
      }
      if (o && o.stop === state.stop) {
        const x = hit.uv.x * o.width,
          y = (1 - hit.uv.y) * o.height
        return (
          o.links.find((l) => x >= l.x && y >= l.y && x < l.x + l.w && y < l.y + l.h) || {
            id: 'paper',
          }
        )
      }
    }
    if (!state.stop && e.pointerType === 'touch') {
      const n = nearby(e, r)
      if (n) return { id: 'view' + n, action: n === -2 ? 'cat' : n < 0 ? 'audio' : '#' + stops[n] }
    }
  }
  function next(dir) {
    if (journey) return
    if (state.stop === 6) {
      if (ui.paging) return
      const page = state.certPage + dir
      if (page >= 0 && page < certificatePages) {
        activate(dir > 0 ? 'cert-next' : 'cert-prev')
        return
      }
    }
    if (state.stop === 2) {
      if (state.preview) {
        activate('preview')
        return
      }

      const i = state.project + dir
      if (i >= 0 && i < projects.length) {
        activate(projectHash(i))
        return
      }
    }
    if (state.stop === 3 && dir < 0) activate(projectHash(projects.length - 1))
    else
      activate('#' + stops[order[(order.indexOf(state.stop) + dir + order.length) % order.length]])
  }
  function turn(x, y) {
    target = Math.abs(x - diagonal) < 0.029 ? diagonal : clamp(x, 0.24, Math.PI / 2 - 0.24)
    tilt = Math.abs(y - iso) < 0.025 ? iso : clamp(y, 0.24, portraitRoom() ? 0.94 : 0.8)
    requestDraw()
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary) return
    if (!state.stop && e.pointerType === 'touch') {
      const hit = getHit(e)
      if (hit) highlight(Number(hit.id.slice(4)))
    }
    canvas.setPointerCapture(e.pointerId)
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      a: yaw,
      b: pitch,
      time: e.timeStamp,
      axis: null,
    }
  }
  canvas.onpointermove = (e) => {
    if (drag) {
      if (e.pointerId !== drag.id) return
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y
      if (e.pointerType === 'touch') {
        if (!drag.axis && Math.hypot(dx, dy) > 9)
          drag.axis = Math.abs(dy) > Math.abs(dx) ? 'y' : 'x'
        if (drag.axis !== 'x') return
      }
      if (!state.stop && !journey) turn(drag.a - dx * 0.004, drag.b + dy * 0.003)
      return
    }
    const hit = getHit(e)
    canvas.style.cursor = hit?.action ? 'pointer' : hit ? 'default' : ''
    ui.focus(state.stop && hit?.action ? hit.id : '')
    highlight(hit?.id.startsWith('view') ? Number(hit.id.slice(4)) : 0)
  }
  canvas.onpointerleave = () => {
    ui.focus('')
    highlight()
  }
  canvas.onpointerup = (e) => {
    if (!drag || e.pointerId !== drag.id) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    const { axis, time } = drag
    drag = null
    if (Math.hypot(dx, dy) < 8) {
      const hit = getHit(e)
      if (hit?.action === 'blind') toggleBlinds()
      else if (hit?.action === 'cat') wakeCat()
      else if (hit?.action === 'audio') toggleSound()
      else if (hit) activate(hit.action)
      else if (state.stop && !journey) activate('#hero')
    } else if (e.pointerType === 'touch') {
      const vertical = axis ? axis === 'y' : Math.abs(dy) > Math.abs(dx)
      const threshold = e.timeStamp - time < 270 ? 26 : 46
      if (vertical && Math.abs(dy) >= threshold) next(dy < 0 ? 1 : -1)
      else if (!vertical && state.stop === 2 && Math.abs(dx) >= threshold)
        activate(dx > 0 ? 'prev' : 'next')
      else if (!vertical && state.stop === 6 && Math.abs(dx) >= threshold)
        activate(dx > 0 ? 'cert-prev' : 'cert-next')
    }
  }
  canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
    if (drag && drag.id !== e.pointerId) return
    drag = null
    if (e.pointerType === 'touch') highlight()
    requestDraw()
  }
  canvas.ondblclick = () => {
    if (!state.stop) route()
  }
  document.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || $('#studio').hidden) return
    if (e.key.toLowerCase() === 'b' && !e.repeat) toggleBlinds()
    else if (e.key.toLowerCase() === 'c') wakeCat()
    else if (e.key === 'Escape' || e.key === 'Home') activate(state.preview ? 'preview' : '#hero')
    else if (/^[1-7]$/.test(e.key)) activate('#' + stops[Number(e.key) - 1])
    else if (['ArrowDown', 'PageDown', 'ArrowUp', 'PageUp'].includes(e.key))
      next(e.key.endsWith('Down') ? 1 : -1)
    else if (['ArrowRight', 'ArrowLeft'].includes(e.key)) {
      const d = e.key === 'ArrowRight' ? 1 : -1
      if (!state.stop) turn(yaw + 0.14 * d, pitch)
      else if (state.stop === 2) activate(d === 1 ? 'next' : 'prev')
      else if (state.stop === 6 && certificatePages > 1)
        activate(d === 1 ? 'cert-next' : 'cert-prev')
      else next(d)
    } else return
    e.preventDefault()
  })
  stage.onwheel = (e) => {
    if (e.ctrlKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
    e.preventDefault()
    const now = performance.now(),
      gap = now - lastWheel
    lastWheel = now
    if (journey || now < wheelLock) {
      wheelSum = 0
      return
    }
    const delta = e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? stage.clientHeight : 1)
    if (gap > 165 || delta * wheelSum < 0) wheelSum = 0
    wheelSum += delta
    if (Math.abs(wheelSum) < 34) return
    const direction = Math.sign(wheelSum)
    const page = state.certPage + direction
    const withinPlaque = state.stop === 6 && page >= 0 && page < certificatePages
    wheelLock = now + (state.stop === 2 || withinPlaque ? 345 : 970)
    next(direction)
    wheelSum = 0
  }
  $('#light').onclick = (e) => {
    prepareDaylight()
    light = 1 - light
    document.body.classList.toggle('day', !!light)
    e.currentTarget.title = light ? 'Switch to dusk' : 'Switch to daylight'
    e.currentTarget.setAttribute('aria-label', e.currentTarget.title)
    requestDraw()
  }
  window.addEventListener('hashchange', () => route())
  reduced.addEventListener('change', requestDraw)
  document.addEventListener('ambience', requestDraw)
  new ResizeObserver(resize).observe(stage)

  // The hint shares the room's idle state without polling the renderer.
  const hint = document.createElement('span')
  hint.className = 'explore-hint'
  const touchLayout = matchMedia('(pointer: coarse), (max-width: 719px)')
  function setHintLabel() {
    hint.textContent = touchLayout.matches ? 'Swipe to Explore' : 'Scroll to Explore'
  }
  setHintLabel()
  touchLayout.addEventListener('change', setHintLabel)
  hint.setAttribute('aria-hidden', 'true')
  stage.append(hint)
  let hintTimer
  function resetHint() {
    clearTimeout(hintTimer)
    hint.classList.remove('visible')
    if (document.hidden || state.stop) return
    hintTimer = setTimeout(showHint, 2000)
  }
  function showHint() {
    if (state.stop || document.hidden || drag) return
    if (journey || wakeTime !== null) {
      hintTimer = setTimeout(showHint, 400)
      return
    }
    hint.classList.add('visible')
  }
  for (const event of [
    'wheel',
    'scroll',
    'pointerdown',
    'pointerup',
    'pointercancel',
    'visibilitychange',
  ]) {
    window.addEventListener(event, resetHint, { capture: true, passive: true })
  }
  renderer.compile(scene, camera)
  renderer.getContext().flush()
  route(true)
  // Resolve program metadata before the first frame queues texture and mesh uploads.
  for (const program of renderer.info.programs) {
    program.getUniforms()
    program.getAttributes()
  }
})
