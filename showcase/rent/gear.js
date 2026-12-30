// 장비 그림. 운반 케이스의 폼 홈 위에 놓이므로 어두운 바탕에서 보이게 그린다.
(() => {
  "use strict";
  const DEFS = `
<linearGradient id="gg-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7d898d"/><stop offset=".14" stop-color="#566165"/><stop offset="1" stop-color="#343d41"/></linearGradient>
<linearGradient id="gg-side" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2c3438"/><stop offset=".3" stop-color="#778488"/><stop offset=".55" stop-color="#4a5559"/><stop offset="1" stop-color="#242b2e"/></linearGradient>
<linearGradient id="gg-alu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef2f2"/><stop offset=".5" stop-color="#aab5b7"/><stop offset="1" stop-color="#717d80"/></linearGradient>
<linearGradient id="gg-aluh" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7a8689"/><stop offset=".35" stop-color="#e8eded"/><stop offset="1" stop-color="#748083"/></linearGradient>
<linearGradient id="gg-cop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6c7a3"/><stop offset=".45" stop-color="#cf7c46"/><stop offset="1" stop-color="#8c451d"/></linearGradient>
<linearGradient id="gg-coph" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8c451d"/><stop offset=".32" stop-color="#f6c7a3"/><stop offset=".6" stop-color="#cf7c46"/><stop offset="1" stop-color="#7c3a16"/></linearGradient>
<radialGradient id="gg-glass" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#c9f3e8"/><stop offset=".22" stop-color="#57ab99"/><stop offset=".6" stop-color="#1e5650"/><stop offset="1" stop-color="#0c1d1f"/></radialGradient>
<linearGradient id="gg-screen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9adccd"/><stop offset=".55" stop-color="#3d8d7f"/><stop offset="1" stop-color="#1d4f4a"/></linearGradient>
<radialGradient id="gg-lamp" cx=".5" cy=".5" r=".55"><stop offset="0" stop-color="#fffdf5"/><stop offset=".45" stop-color="#ffe7bd"/><stop offset="1" stop-color="#e6a368"/></radialGradient>
<radialGradient id="gg-cone" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#6c787c"/><stop offset=".35" stop-color="#2a3236"/><stop offset=".8" stop-color="#495458"/><stop offset="1" stop-color="#1c2225"/></radialGradient>
<pattern id="gg-mesh" width="3.2" height="3.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3.2" height="3.2" fill="#8b979b"/><rect width="2" height="2" fill="#333c40"/></pattern>`;
  const line = 'stroke="#aeb9bc" stroke-opacity=".55" stroke-width=".8"';
  const screw = (x, y, r = 1.4) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#gg-alu)"/><path d="M${x - r * 0.6} ${y}h${r * 1.2}" stroke="#39434a" stroke-width=".5"/>`;
  const repeat = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");

  const rotor = (x, y) => `
<circle cx="${x}" cy="${y}" r="21" fill="#b9c4c6" fill-opacity=".1" stroke="#aeb9bc" stroke-opacity=".45" stroke-width=".7" stroke-dasharray="2 2.4"/>
<path d="M${x - 20} ${y - 5}q10-3 20 4q10 7 20 6q-9 5-20-4q-11-7-20-6z" fill="url(#gg-alu)"/>
<circle cx="${x}" cy="${y}" r="5.4" fill="url(#gg-body)" ${line}/><circle cx="${x}" cy="${y}" r="2.6" fill="url(#gg-cop)"/>`;

  const ART = {
    camera: `
<rect x="18" y="94" width="118" height="3.6" rx="1.8" fill="url(#gg-alu)"/><rect x="18" y="100" width="118" height="2.4" rx="1.2" fill="#657175"/>
<rect x="68" y="88" width="50" height="17" rx="2" fill="url(#gg-side)" ${line}/>
<path d="M70 43V29q0-4 4-4h42q4 0 4 4v14" fill="none" stroke="url(#gg-aluh)" stroke-width="5"/><rect x="77" y="21.500" width="36" height="7" rx="3.500" fill="#2b3337" ${line}/>
${repeat(7, (i) => `<path d="M${82 + i * 4.4} 22.500v5" stroke="#829094" stroke-width=".8"/>`)}
<path d="M103 21v-3" stroke="#aab5b7" stroke-width="3"/><rect x="84" y="2" width="39" height="17" rx="2" fill="#2b3337" ${line}/><rect x="86.500" y="4" width="34" height="13" fill="url(#gg-screen)"/><path d="M86.500 14l9-6 7 5 6-4 12 7v1h-34z" fill="#123b38" fill-opacity=".7"/><rect x="99" y="6.500" width="9" height="7" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width=".6"/>
<rect x="60" y="42" width="66" height="48" rx="4" fill="url(#gg-body)" ${line}/><rect x="60" y="42" width="66" height="5" rx="2.500" fill="url(#gg-cop)"/>
<rect x="84" y="52" width="33" height="15" rx="1.500" fill="#172022" ${line}/><path d="M88 57h12M88 61h8" stroke="#8ed8c8" stroke-width="1.500"/><path d="M106 55.500v8M109 58v5.500M112 56.500v7" stroke="#e39a66" stroke-width="1.700"/>
${repeat(5, (i) => `<rect x="${85 + i * 6.6}" y="72" width="4.600" height="3.600" rx="1" fill="#99a5a8"/>`)}
${repeat(6, (i) => `<path d="M${86 + i * 5} 80.500l3 5" stroke="#1d2427" stroke-width="1.800"/>`)}
<circle cx="72" cy="58" r="5" fill="#232b2e" ${line}/><circle cx="72" cy="58" r="2.700" fill="#d3462f"/>${screw(65, 85)}${screw(121, 85)}
<rect x="126" y="49" width="17" height="36" rx="2.500" fill="url(#gg-side)" ${line}/><path d="M130 55h9M130 59h9" stroke="#1d2427" stroke-width="1.500"/><rect x="130" y="73" width="9" height="6" rx="1" fill="url(#gg-cop)"/>
<rect x="35" y="50" width="26" height="34" rx="2" fill="url(#gg-body)" ${line}/><rect x="41" y="47" width="6" height="40" rx="1.500" fill="url(#gg-cop)"/>
${repeat(9, (i) => `<path d="M51 ${52 + i * 3.8}h7" stroke="#a5b0b3" stroke-width="1.200"/>`)}
<path d="M15 38l20 9v40l-20 9z" fill="#2a3236" ${line}/><path d="M12 36h4v62h-4z" fill="url(#gg-alu)"/><path d="M15 38L32 29v5L18 41z" fill="#444f53" ${line}/>`,
    lens: `
<ellipse cx="80" cy="107" rx="37" ry="7" fill="#0c1011" fill-opacity=".45"/>
<path d="M49 91v10q0 8 31 8t31-8V91z" fill="url(#gg-aluh)"/><path d="M49 95q0 8 31 8t31-8" fill="none" stroke="#5d696d"/>
<path d="M46 66v26q0 9 34 9t34-9V66z" fill="url(#gg-side)" ${line}/>
<path d="M44 46v22q0 9 36 9t36-9V46z" fill="url(#gg-side)" ${line}/>
${repeat(19, (i) => { const t = (i + 0.5) / 19 * Math.PI, x = 80 - Math.cos(t) * 35, y = 9 * Math.sin(t); return `<path d="M${x.toFixed(1)} ${(47 + y).toFixed(1)}v18" stroke="#161c1f" stroke-width="1.700"/><path d="M${(x + 1.2).toFixed(1)} ${(47 + y).toFixed(1)}v18" stroke="#93a0a4" stroke-width=".5"/>`; })}
<path d="M46 72v5q0 9 34 9t34-9v-5q0 9-34 9t-34-9z" fill="url(#gg-coph)"/>
<path d="M60 91.500v4M68 93v3M76 94v4M84 94v3M92 93v3M100 91.500v4" stroke="#e8eded" stroke-width="1"/><circle cx="80" cy="90" r="1.600" fill="#f2a06b"/>
<path d="M41 26v18q0 10 39 10t39-10V26z" fill="url(#gg-side)" ${line}/><path d="M41 37v4q0 10 39 10t39-10v-4q0 10-39 10t-39-10z" fill="url(#gg-coph)"/>
<ellipse cx="80" cy="26" rx="39" ry="17" fill="url(#gg-aluh)"/><ellipse cx="80" cy="26" rx="35.500" ry="14.600" fill="#1a2124"/><ellipse cx="80" cy="27" rx="31" ry="12" fill="url(#gg-glass)"/>
<ellipse cx="80" cy="29" rx="21" ry="7.500" fill="none" stroke="#9adccd" stroke-opacity=".4"/><ellipse cx="80" cy="31" rx="11" ry="4" fill="#081415" fill-opacity=".75"/><path d="M57 23q8-7 22-7-14 3-17 10z" fill="#fff" fill-opacity=".72"/><ellipse cx="97" cy="33" rx="5" ry="1.800" fill="#e39a66" fill-opacity=".65"/>`,
    light: `
<circle cx="70" cy="45" r="43" fill="#ffd9a0" fill-opacity=".12"/>
<path d="M80 84v28" stroke="url(#gg-aluh)" stroke-width="5"/><path d="M80 100l-27 15M80 100l27 15M80 100v16" stroke="#aab5b7" stroke-width="3" stroke-linecap="round"/><rect x="75" y="94" width="10" height="9" rx="2" fill="url(#gg-coph)"/>
<path d="M42 48v22q0 14 16 14h44q16 0 16-14V48" fill="none" stroke="url(#gg-alu)" stroke-width="5"/>
<rect x="58" y="22" width="66" height="50" rx="6" fill="url(#gg-body)" ${line}/>${repeat(8, (i) => `<path d="M${99 + i * 3} 29v35" stroke="#20282b" stroke-width="1.500"/>`)}
<circle cx="118" cy="48" r="7" fill="url(#gg-cop)" ${line}/><path d="M118 43v10M113 48h10" stroke="#7c3a16" stroke-width="1.500"/>
<path d="M44 17L29 3h74L91 17z" fill="#384246" ${line}/><path d="M44 77L29 92h74L91 77z" fill="#2b3438" ${line}/><path d="M37 24L18 12v70l19-12z" fill="#424d51" ${line}/>
<circle cx="67" cy="47" r="33" fill="url(#gg-side)" ${line}/><circle cx="67" cy="47" r="29.500" fill="url(#gg-cop)"/><circle cx="67" cy="47" r="26.500" fill="url(#gg-lamp)"/>
${repeat(12, (i) => { const a = i * Math.PI / 6; return `<circle cx="${(67 + 19 * Math.cos(a)).toFixed(1)}" cy="${(47 + 19 * Math.sin(a)).toFixed(1)}" r="2.500" fill="#fffef8" stroke="#dc9355" stroke-width=".6"/>`; })}
<rect x="57" y="37" width="20" height="20" rx="3" fill="#ffd992" stroke="#d58b4d"/><path d="M57 42h20M57 47h20M57 52h20M62 37v20M67 37v20M72 37v20" stroke="#fff8e4" stroke-width="1.300"/>`,
    tripod: `
<ellipse cx="80" cy="112" rx="52" ry="4" fill="#0c1011" fill-opacity=".4"/>
<path d="M82 47l-1 62" stroke="#3b464a" stroke-width="7"/><path d="M82 47l-1 62" stroke="#8d999c" stroke-width="2"/>
<path d="M74 46L43 105M86 46l33 59" stroke="url(#gg-alu)" stroke-width="3"/><path d="M69 46L34 108M91 46l35 62" stroke="#2f383c" stroke-width="7.500"/><path d="M68 46L34 107M91 46l35 61" stroke="#8d999c" stroke-width="2.200"/>
<path d="M50.500 76l9 5M109 81l9-5" stroke="url(#gg-cop)" stroke-width="7"/><path d="M42 91l8 4M118 95l8-4" stroke="url(#gg-cop)" stroke-width="5.500"/>
<path d="M81 82L55 86M81 82l26 4" stroke="#aab5b7" stroke-width="2.600"/><circle cx="81" cy="82" r="4.500" fill="url(#gg-cop)"/>
<path d="M30 107h9M121 107h9M76 110h10" stroke="#141a1c" stroke-width="5" stroke-linecap="round"/>
<path d="M62 37h36l-5 13H67z" fill="url(#gg-side)" ${line}/><rect x="60" y="33" width="40" height="5" rx="2" fill="url(#gg-cop)"/>
<rect x="66" y="17" width="28" height="17" rx="4" fill="url(#gg-body)" ${line}/><circle cx="80" cy="25.500" r="6" fill="#222a2d" ${line}/><circle cx="80" cy="25.500" r="3" fill="url(#gg-cop)"/>
<rect x="55" y="10" width="50" height="7" rx="1.500" fill="url(#gg-alu)"/><rect x="62" y="6" width="34" height="4.500" rx="1" fill="#434e52" ${line}/><path d="M79 6V2" stroke="#e39a66" stroke-width="2.500"/>
<path d="M94 27l31 14" stroke="url(#gg-alu)" stroke-width="3.500"/><path d="M121 39l22 10" stroke="#2b3337" stroke-width="7.500" stroke-linecap="round"/><path d="M124 39l17 8" stroke="#829094" stroke-width="1.200"/>`,
    mic: `
<g transform="rotate(-24 52 62)"><rect x="42" y="45" width="20" height="62" rx="6" fill="url(#gg-side)" ${line}/><rect x="42" y="96" width="20" height="12" rx="4" fill="url(#gg-coph)"/><rect x="47" y="60" width="10" height="17" rx="2" fill="#172022"/><path d="M49.500 64h5M49.500 67.500h3" stroke="#8ed8c8" stroke-width="1.200"/><circle cx="52" cy="84" r="2.500" fill="#93a0a4"/>
<path d="M39 41h26l-3 9H42z" fill="url(#gg-aluh)"/><rect x="36" y="9" width="32" height="33" rx="14" fill="url(#gg-mesh)" stroke="#d6dedf"/><rect x="35" y="23.500" width="34" height="6" rx="1.500" fill="url(#gg-coph)"/><path d="M42 18q2-5 7-6" stroke="#fff" stroke-opacity=".8" stroke-width="2" fill="none" stroke-linecap="round"/></g>
<path d="M99 48V12M128 48V12" stroke="#1a2022" stroke-width="5" stroke-linecap="round"/><path d="M99 46V13M128 46V13" stroke="#829094" stroke-width="1.300" stroke-linecap="round"/><rect x="95.500" y="40" width="7" height="8" fill="url(#gg-coph)"/><rect x="124.500" y="40" width="7" height="8" fill="url(#gg-coph)"/>
<rect x="87" y="46" width="54" height="60" rx="5" fill="url(#gg-body)" ${line}/><rect x="92" y="52" width="44" height="24" rx="2" fill="#142123" ${line}/><path d="M97 58h13M97 63h8" stroke="#8ed8c8" stroke-width="1.700"/><path d="M116 70V64M120 70V61M124 70V58M128 70v-7M132 70v-9" stroke="#e39a66" stroke-width="2"/><path d="M97 70h12" stroke="#4e9f90" stroke-width="2"/>
<circle cx="101" cy="90" r="8" fill="#252d30" ${line}/><circle cx="101" cy="90" r="5.500" fill="url(#gg-alu)"/><path d="M101 90v-5" stroke="#8c451d" stroke-width="1.600"/><circle cx="127" cy="90" r="8" fill="#252d30" ${line}/><circle cx="127" cy="90" r="5.500" fill="url(#gg-alu)"/><path d="M127 90l4-3" stroke="#8c451d" stroke-width="1.600"/><circle cx="114" cy="98" r="1.600" fill="#8ed8c8"/>`,
    drone: `
<path d="M66 47L36 29M94 47l30-18M66 71L36 91M94 71l30 20" stroke="#2c3539" stroke-width="10"/><path d="M66 46L37 28M94 46l29-18M66 72L37 92M94 72l29 20" stroke="url(#gg-alu)" stroke-width="2.800"/>
<path d="M54 37l-6 7M106 37l6 7M54 81l-6-7M106 81l6-7" stroke="url(#gg-cop)" stroke-width="4"/>
${rotor(33, 27)}${rotor(127, 27)}${rotor(33, 93)}${rotor(127, 93)}
<path d="M63 37q17-9 34 0l7 16v18l-9 17q-15 6-30 0l-9-17V53z" fill="url(#gg-body)" ${line}/><path d="M68 41q12-5 24 0l3 10H65z" fill="url(#gg-cop)"/><path d="M69 57h22v23q-11 4-22 0z" fill="#262f32" ${line}/><path d="M73 62h14M73 66h14M73 70h14" stroke="#778387" stroke-width="1.400"/>
${repeat(4, (i) => `<circle cx="${74 + i * 4}" cy="76" r="1.200" fill="${i < 3 ? "#8ed8c8" : "#e39a66"}"/>`)}
<rect x="71" y="21" width="18" height="13" rx="4" fill="url(#gg-side)" ${line}/><circle cx="80" cy="25" r="6.500" fill="#1a2124" ${line}/><circle cx="80" cy="25" r="4.500" fill="url(#gg-glass)"/><circle cx="60" cy="61" r="1.800" fill="#d3462f"/><circle cx="100" cy="61" r="1.800" fill="#8ed8c8"/>`,
    projector: `
<path d="M56 60L2 34v64z" fill="#ffe3b5" fill-opacity=".16"/>
<path d="M36 40l14-13h92l-10 13z" fill="#96a2a5" ${line}/><path d="M132 40l10-13v47l-10 16z" fill="#2c3539" ${line}/><rect x="24" y="40" width="108" height="50" rx="5" fill="url(#gg-body)" ${line}/><path d="M24 82h108v3q0 5-5 5H29q-5 0-5-5z" fill="url(#gg-cop)"/>
<circle cx="57" cy="62" r="23" fill="url(#gg-side)" ${line}/><circle cx="57" cy="62" r="19.500" fill="url(#gg-cop)"/><circle cx="57" cy="62" r="17" fill="#192123"/><circle cx="57" cy="62" r="14.500" fill="url(#gg-glass)"/><circle cx="57" cy="62" r="8" fill="none" stroke="#c9f3e8" stroke-opacity=".5"/><path d="M47 57q3-7 10-7-6 3-6 9z" fill="#fff" fill-opacity=".8"/>
${repeat(9, (i) => `<path d="M${89 + i * 4.3} 48v22" stroke="#1b2224" stroke-width="2.200"/>`)}<circle cx="92" cy="77" r="1.700" fill="#8ed8c8"/><circle cx="98" cy="77" r="1.700" fill="#e39a66"/>
<path d="M66 31h34l-3 5H62z" fill="#3b464a"/><path d="M71 33.500h5M80 33.500h5M89 33.500h5" stroke="#dfe6e6" stroke-width="1.400"/>
<path d="M136 41v24M139 37v24" stroke="#77848a" stroke-width="1.200"/><rect x="33" y="90" width="13" height="7" rx="2" fill="#1a2022"/><rect x="109" y="90" width="13" height="7" rx="2" fill="#1a2022"/>`,
    speaker: `
<path d="M59 13V7q0-4 4-4h34q4 0 4 4v6" fill="none" stroke="url(#gg-aluh)" stroke-width="5"/>
<path d="M112 13l11 6v83l-11 7z" fill="#262e31" ${line}/><rect x="44" y="11" width="69" height="98" rx="7" fill="url(#gg-body)" ${line}/><rect x="49" y="16" width="59" height="80" rx="4" fill="url(#gg-mesh)" ${line}/>
<circle cx="78.500" cy="68" r="25.500" fill="url(#gg-cop)"/><circle cx="78.500" cy="68" r="23" fill="#1b2225"/><circle cx="78.500" cy="68" r="21" fill="url(#gg-cone)"/><circle cx="78.500" cy="68" r="14" fill="none" stroke="#77858a" stroke-opacity=".6"/><circle cx="78.500" cy="68" r="7.500" fill="url(#gg-cop)"/><path d="M74 65q2-3 5-3" stroke="#fff" stroke-opacity=".8" stroke-width="1.300" fill="none"/>
<path d="M57 22h43l-6 15H63z" fill="#20282b" ${line}/><path d="M69 24h19l-3 10H72z" fill="url(#gg-cone)"/><circle cx="78.500" cy="29" r="3" fill="url(#gg-cop)"/>
<rect x="49" y="99" width="59" height="7" rx="2" fill="#1a2224"/>${repeat(5, (i) => `<circle cx="${57 + i * 7}" cy="102.500" r="2" fill="url(#gg-alu)"/>`)}<path d="M95 102.500h8" stroke="#8ed8c8" stroke-width="1.700"/>
${screw(49, 16)}${screw(108, 16)}${screw(49, 96)}${screw(108, 96)}<rect x="50" y="109" width="12" height="5" rx="1.500" fill="#14191b"/><rect x="95" y="109" width="12" height="5" rx="1.500" fill="#14191b"/>`,
    case: `
<path d="M62 30v-9q0-6 6-6h24q6 0 6 6v9" fill="none" stroke="url(#gg-aluh)" stroke-width="6"/><rect x="68" y="12" width="24" height="7" rx="3.500" fill="#2b3337" ${line}/>
<rect x="19" y="29" width="122" height="75" rx="6" fill="url(#gg-body)" ${line}/>${repeat(8, (i) => `<path d="M${36 + i * 12.6} 34v24M${36 + i * 12.6} 68v31" stroke="#262e31" stroke-width="3"/><path d="M${38 + i * 12.6} 34v24M${38 + i * 12.6} 68v31" stroke="#829094" stroke-width=".7"/>`)}
<rect x="17" y="58" width="126" height="10" fill="url(#gg-alu)"/><path d="M17 63h126" stroke="#4b575b"/>
<path d="M17 45V34q0-7 7-7h11v7H25v11zM143 45V34q0-7-7-7h-11v7h10v11zM17 88v11q0 7 7 7h11v-7H25V88zM143 88v11q0 7-7 7h-11v-7h10V88z" fill="url(#gg-cop)"/>
<rect x="41" y="53" width="17" height="21" rx="2" fill="url(#gg-cop)" ${line}/><rect x="45" y="57" width="9" height="11" rx="1.500" fill="#59290e"/><rect x="102" y="53" width="17" height="21" rx="2" fill="url(#gg-cop)" ${line}/><rect x="106" y="57" width="9" height="11" rx="1.500" fill="#59290e"/>
<rect x="68" y="77" width="25" height="14" rx="1.500" fill="#e9eeee"/><path d="M72 82h17M72 86h10" stroke="#566165" stroke-width="1.500"/>${screw(22, 32)}${screw(138, 32)}${screw(22, 101)}${screw(138, 101)}`,
  };
  const KINDS = [
    ["camera", "카메라"],
    ["lens", "렌즈"],
    ["light", "조명"],
    ["tripod", "삼각대"],
    ["mic", "마이크"],
    ["drone", "드론"],
    ["projector", "프로젝터"],
    ["speaker", "스피커"],
    ["case", "기타"],
  ];
  const holder = document.createElement("div");
  holder.className = "gear-defs";
  holder.setAttribute("aria-hidden", "true");
  holder.innerHTML = `<svg width="0" height="0"><defs>${DEFS}</defs>${KINDS.map(
    ([k]) => `<symbol id="gear-${k}" viewBox="0 0 160 120">${ART[k]}</symbol>`,
  ).join("")}</svg>`;
  document.body.append(holder);
  window.RentGear = {
    KINDS,
    art: (kind, size = "") =>
      `<span class="foam ${size}" aria-hidden="true"><svg viewBox="0 0 160 120"><use href="#gear-${Object.hasOwn(ART, kind) ? kind : "case"}"/></svg></span>`,
  };
})();
