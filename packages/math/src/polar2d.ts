import { compileExpression, evaluateExpression } from "./mathEngine.js";

export interface PolarKinematics {
  theta: number;
  r: number;
  position: { x: number; y: number };
  drDtheta: number;
  velocity: { x: number; y: number };
  tangent: { x: number; y: number };
}

export interface Polar2DSampleResult {
  points: Array<[number, number]>;
  maxRadius: number;
  kinematics: PolarKinematics;
}

function normalizePolarExpression(expr: string): string {
  return expr.replace(/θ/g, "theta");
}

export function samplePolar2D(
  spec: { r: string; thetaDomain: [number, number]; samples: number },
  currentTheta: number,
  scope: Readonly<Record<string, number>> = {},
): Polar2DSampleResult {
  if (!Number.isInteger(spec.samples) || spec.samples < 2 || spec.samples > 600) {
    throw new Error("Polar sampling must be between 2 and 600");
  }
  const normalizedExpr = normalizePolarExpression(spec.r);
  const compiledR = compileExpression(normalizedExpr);

  const evalR = (theta: number): number =>
    evaluateExpression(compiledR, { ...scope, theta, t: theta });

  const points: Array<[number, number]> = [];
  let maxRadius = 0;
  const [thetaMin, thetaMax] = spec.thetaDomain;

  for (let i = 0; i < spec.samples; i++) {
    const theta = thetaMin + (i / (spec.samples - 1)) * (thetaMax - thetaMin);
    let r = Number.NaN;
    try {
      r = evalR(theta);
    } catch {
      // omit singular samples outside real domain
    }
    if (Number.isFinite(r)) {
      const absR = Math.abs(r);
      if (absR > maxRadius) maxRadius = absR;
      points.push([r * Math.cos(theta), r * Math.sin(theta)]);
    }
  }

  if (!Number.isFinite(maxRadius) || maxRadius <= 1e-6) {
    maxRadius = 1;
  }

  let rNow = 0;
  try {
    rNow = evalR(currentTheta);
  } catch {
    rNow = Number.NaN;
  }

  const h = 1e-4;
  let drDtheta = 0;
  try {
    const rPlus = evalR(currentTheta + h);
    const rMinus = evalR(currentTheta - h);
    if (Number.isFinite(rPlus) && Number.isFinite(rMinus)) {
      drDtheta = (rPlus - rMinus) / (2 * h);
    }
  } catch {
    drDtheta = 0;
  }

  const cosT = Math.cos(currentTheta);
  const sinT = Math.sin(currentTheta);
  const posX = Number.isFinite(rNow) ? rNow * cosT : Number.NaN;
  const posY = Number.isFinite(rNow) ? rNow * sinT : Number.NaN;
  const vx = Number.isFinite(rNow) ? drDtheta * cosT - rNow * sinT : 0;
  const vy = Number.isFinite(rNow) ? drDtheta * sinT + rNow * cosT : 0;
  const speed = Math.hypot(vx, vy);
  const tangent =
    speed > 1e-10 ? { x: vx / speed, y: vy / speed } : { x: -sinT, y: cosT };

  return {
    points,
    maxRadius,
    kinematics: {
      theta: currentTheta,
      r: rNow,
      position: { x: posX, y: posY },
      drDtheta,
      velocity: { x: vx, y: vy },
      tangent,
    },
  };
}
