import React, { useId } from 'react';
import './cast-mark.css';

/* The face from Content Content's logo, tipped 30° to the left. Its gradients are Content Content’s: a glow by the eye
   on light backgrounds, pale pastels on dark ones. */
const FACE = 'M50 0.5C77.6142 0.5 100 22.8858 100 50.5C100 78.1142 77.6142 100.5 50 100.5C22.3858 100.5 0 78.1142 0 50.5C0 22.8858 22.3858 0.5 50 0.5ZM16 49.2559C16 53.7208 16.8792 58.1425 18.5879 62.2676C20.2965 66.3925 22.8009 70.1407 25.958 73.2979C29.1151 76.455 32.8633 78.9593 36.9883 80.668C41.1134 82.3766 45.5351 83.2559 50 83.2559C54.4649 83.2559 58.8866 82.3766 63.0117 80.668C67.1367 78.9593 70.8849 76.455 74.042 73.2979C77.1991 70.1407 79.7035 66.3925 81.4121 62.2676C83.1208 58.1425 84 53.7208 84 49.2559H16ZM68.6367 4.16309C70.2152 14.5284 67.5122 24.4046 67.5 24.4492C67.4455 24.4662 60.3501 26.6692 48.0059 24.4531C48.0041 24.4453 48.0028 24.4375 48.001 24.4297C47.9993 24.4369 47.9968 24.4439 47.9951 24.4512C47.9903 24.4503 47.9853 24.4501 47.9805 24.4492C47.985 24.4515 47.9897 24.4537 47.9941 24.4561C46.3426 31.61 39.9006 36.9463 32.2031 36.9463C24.4961 36.9463 18.0459 31.597 16.4043 24.4297C16.1399 25.5843 16 26.7863 16 28.0205C16.0002 36.9162 23.2545 44.1279 32.2031 44.1279C41.1517 44.1279 48.4061 36.9162 48.4062 28.0205C48.4062 26.798 48.2674 25.6074 48.0078 24.4629C61.2694 31.2946 66.5918 30.7979 66.5918 30.7979C66.5918 30.7979 65.2377 38.2779 70.8848 49.2559C70.1689 35.5737 73.3564 30.4355 73.3564 30.4355C73.3564 30.4355 85.3017 24.4493 94.1084 27.0498C86.8837 21.9873 74.252 23.6055 74.252 23.6055C74.252 23.6055 72.5918 10.5967 68.6367 4.16309Z';

const LIGHT = [[0, '#02F0FF'], [0.130208, '#DBFFE9'], [0.160636, '#0500FF'], [0.316423, '#5200FF'], [0.454596, '#D7FFE2'], [0.558462, '#FF008A'], [0.585997, '#5200FF'], [0.630966, '#FF008A'], [0.797931, '#FEFFC5'], [1, '#001AFF']] as const;
const DARK = [[0, '#02F0FF'], [0.130208, '#DBFFE9'], [0.160636, '#0500FF'], [0.316423, '#5200FF'], [0.454596, '#D7FFE2'], [0.558462, '#FF008A'], [0.649416, '#5200FF'], [0.680724, '#FF008A'], [0.776746, '#FEFFC5'], [0.833857, '#FEFFC5'], [1, '#001AFF']] as const;
const stops = (list: ReadonlyArray<readonly [number, string]>) =>
  list.map(([offset, color]) => <stop key={offset} offset={offset} stopColor={color} />);

export function CastMark() {
  const id = useId().replace(/:/g, '');
  const face = (fill: string, opacity?: number) => <path fill={fill} fillOpacity={opacity} fillRule="evenodd" d={FACE} />;
  return (
    <svg className="cast-mark" viewBox="0 0 100 101" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}a`} x1="0" y1="-224.278" x2="0" y2="90.902" gradientUnits="userSpaceOnUse">{stops(LIGHT)}</linearGradient>
        <radialGradient id={`${id}g`} cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(70.347 27.845) rotate(135) scale(80.771)">
          <stop stopColor="#111" stopOpacity="0" />
          <stop offset=".348943" stopColor="#111" stopOpacity=".85" />
          <stop offset=".564221" stopColor="#111" />
        </radialGradient>
        <linearGradient id={`${id}c`} x1="-42.04" y1="-338.058" x2="150.54" y2="81.413" gradientUnits="userSpaceOnUse">{stops(DARK)}</linearGradient>
      </defs>
      <g transform="rotate(-30 50 50.5)">
        <g className="cast-mark-light">{face(`url(#${id}a)`)}{face(`url(#${id}g)`)}</g>
        <g className="cast-mark-dark">{face(`url(#${id}c)`)}{face('#fff', 0.53)}</g>
      </g>
    </svg>
  );
}
