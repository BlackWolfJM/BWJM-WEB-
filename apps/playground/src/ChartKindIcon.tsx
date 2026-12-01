const paths = {
  plot2d: "M3 3v18h18M5 16c3 0 3-9 7-9s4 8 9 5",
  conics: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 12h6",
  surface3d: "m2 15 6 5 14-6-6-5M2 15c3-1 4-8 8-9 4-1 5 7 12 8M5 17c3-1 4-7 8-8 4-1 5 6 7 6M8 20c3-2 4-7 8-8",
  conicas: "M12 5c5 0 9 3.1 9 7s-4 7-9 7-9-3.1-9-7 4-7 9-7Zm-4 7a1 1 0 1 0 0 .01M16 12a1 1 0 1 0 0 .01",
  curve3d: "M6 20c8 2 14-2 11-5-2-2-10-1-10-4 0-3 12-3 12-6 0-2-4-3-8-2",
  vectorfield2d: "m3 9 5-5M5 4h3v3m6 2 5-5m-3 0h3v3M3 20l5-5m-3 0h3v3m6 2 5-5m-3 0h3v3",
  slider: "M3 12h7m4 0h7M10 8h4v8h-4z",
  parametric2d: "M4 12a8 5 0 1 0 16 0 8 5 0 1 0-16 0m6-7 3 2-3 2",
  polar2d: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18Zm0 4a5 5 0 1 0 0 10 5 5 0 1 0 0-10Zm0 5 6-4",
  contour: "M12 4c4.97 0 9 3.58 9 8s-4.03 8-9 8-9-3.58-9-8 4.03-8 9-8Zm0 3c3.04 0 5.5 2.24 5.5 5s-2.46 5-5.5 5-5.5-2.24-5.5-5 2.46-5 5.5-5Zm0 3a2 2 0 1 0 0 4 2 2 0 1 0 0-4Z",
  vector2d: "M4 20V4m0 16h16M6 18 18 6m-5 0h5v5",
  vector3d: "M12 12V3m0 9 8 5m-8-5-8 5m8-5 6-6m-4 0h4v4",
  cardioid: "M12 12c0-4 4-6 6-3s0 7-6 9c-6-2-8-6-6-9s6-1 6 3Z",
  rose4: "M12 12c3-5 7-5 5 0 5-3 5 3 0 0 3 5-3 5 0 0-5 3-5-3 0 0-3-5 3-5-5 0Z",
  rose3: "M12 12c0-6 5-6 3 0 5 3 2 7-3 2-5 5-8 1-3-2-2-6 3-6 3 0Z",
  spiral: "M12 12a1 1 0 0 1 2 0 3 3 0 0 1-6 0 5 5 0 0 1 10 0 7 7 0 0 1-14 0",
  experiment: "M3 4h18v16H3zM3 9h18M9 4v16m3-4 3-4 3 2",
  flow2d: "M3 8c6-8 12 8 18 0M3 14c6-8 12 8 18 0M3 20c6-8 12 8 18 0",
  calculus: "M3 4v16h18M6 17V14h4v3m0 0v-6h4v6m0 0V7h4v10M5 16c5 0 10-6 14-11",
  riemann: "M3 4v16h18M6 20v-6h3v6m3 0v-9h3v9m3 0V8h3v12",
  crossproduct: "M12 18V4m-3 3 3-3 3 3M12 18l8-5m-4-1 4 1-1 4m-7 1-9-4m1 4-1-4 4-1",
  waves: "M3 12c3 0 3-6 6-6s3 6 6 6 3-4 6-4M3 17c3 0 3-6 6-6s3 6 6 6 3-4 6-4",
  bowl: "M3 7c2 8 5 13 9 13s7-5 9-13M3 7a9 3 0 1 0 18 0 9 3 0 1 0-18 0",
  saddle: "M3 5c5 0 5 13 9 13s4-13 9-13M3 19c5 0 5-13 9-13s4 13 9 13",
  plane: "m3 15 6-8 12 2-6 8zM6 11l12 2m-7-5-6 8m11-7-6 8",
  line3d: "M4 20 20 4m-5 0h5v5M8 16a1.5 1.5 0 1 0 0 .01",
  plane3d: "m3 15 6-8 12 2-6 8zM12 12V5m-2 2 2-2 2 2",
  anglebetweenlines: "M4 18 19 6M4 8l15 10M11 10.5a4.5 4.5 0 0 1 0 5",
  anglebetweenplanes: "m2 15 6-7 9 1-6 7zm7 3 6-7 7 1-6 7z",
  lineplaneangle: "m3 16 6-6 12 2-6 6zM6 20 18 4m-4 0h4v4",
  pointplanedistance: "m3 17 6-5 12 2-6 5zM12 5a1.5 1.5 0 1 0 0 .01M12 7v8",
  pointlinedistance: "M4 19 20 7M8 6a1.5 1.5 0 1 0 0 .01M8 8l4 5",
  linesdistance: "M3 18 17 4M7 20 21 8M10 11l4 4",
  gradient: "M4 18c4 0 6-10 16-12m-4 0h4v4M6 19a7 3 0 1 0 12 0",
  tangentplane: "m3 14 7-6 11 2-7 6zM12 11V4m-2 2 2-2 2 2M5 19c4-3 10-3 14 0",
  field: "M4 8l5-4m-3 0h3v3m5 3 5-4m-3 0h3v3M4 18l5-4m-3 0h3v3m5 3 5-4m-3 0h3v3",
  point3d: "M12 12V3m0 9 8 5m-8-5-8 5m11-9a2 2 0 1 0 0 .01M15 7v5l-3 2",
  quadric3d: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18Zm-9 9c3 2.5 15 2.5 18 0M12 3c2.5 3 2.5 15 0 18",
  coord3d: "M12 3v18M3 12h18M5 17a9 4 0 1 0 14 0M12 12l5-6",
  limit2d: "M4 18c4-1 5-6 8-6s4 5 8 6M4 6l16 12M12 12a2 2 0 1 0 0 .01",
  hessian3d: "M3 16c3-7 6-7 9 0s6 7 9 0M12 5a1.8 1.8 0 1 0 0 .01M12 8v5",
  lagrange: "M12 4a8 8 0 1 0 0 16 8 8 0 1 0 0-16Zm-5 9c3-4 7-4 10 0m-3-7 3-2v3",
  doubleintegral3d: "M4 17 12 21l8-4V9l-8-4-8 4v8Zm8 4V13m0 0 8-4m-8 4L4 9m4-2 8 4",
  jacobian2d: "M3 6h6v12H3zM12 12h2m0 0-1.5-1.5M14 12l-1.5 1.5M16 5c3 1 5 4 5 7s-2 6-5 7c2-3 2-11 0-14Z",
  lineintegral: "M12 4a8 8 0 1 0 8 8M12 4l-2.5 2M12 4l2.5 2M7 15l4-4m-3 0h3v3m2 2 4-4m-3 0h3v3",
  parametricsurface: "M3 12c0-4 4-7 9-7s9 3 9 7-4 7-9 7-9-3-9-7Zm5 0c0-1.7 1.8-3 4-3s4 1.3 4 3-1.8 3-4 3-4-1.3-4-3Zm4-3V3m-2 2 2-2 2 2",
  vectortheorem3d: "M4 15a8 8 0 0 1 16 0c0 2.2-3.6 4-8 4s-8-1.8-8-4Zm8-8V3m-2 2 2-2 2 2m5 10 2 1-2 1",
};

export type ChartIconKind = keyof typeof paths;

export function ChartKindIcon({ kind }: { kind: ChartIconKind }) {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[kind]} />
    </svg>
  );
}
