import type { SourceRange } from "@mathmd/ast";
import { parseMathMD } from "@mathmd/parser";
import type { ConicNode } from "@mathmd/ast";
import { circleFromCenterRadius, resolveCircle, type CircleGeometry } from "./circleGeometry.js";
import type { CircleInteraction } from "./circleDrag.js";
import { ellipseFromCenter, resolveEllipse, type EllipseGeometry } from "./ellipseGeometry.js";
import { coefficientsFromEllipse } from "./ellipseEquation.js";
import type { EllipseInteraction } from "./ellipseDrag.js";
import { coefficientsFromParabola, parabolaFromVertex,
  resolveParabola, type ParabolaGeometry } from "./parabolaGeometry.js";
import type { ParabolaInteraction } from "./parabolaDrag.js";
import {
  hyperbolaCoefficients, hyperbolaFromCenter, resolveHyperbola,
  type HyperbolaGeometry,
} from "./hyperbolaGeometry.js";
import type { HyperbolaInteraction } from "./hyperbolaDrag.js";

type GraphOptionValue = boolean | number | string | readonly number[] | Record<string,number>;

type SupportedBlock = "conic" | "curve3d" | "surface3d" | "parametric2d" | "polar2d" | "contour" | "vector2d" | "vector3d" |
  "crossproduct" | "line3d" | "plane3d" | "anglebetweenlines" | "anglebetweenplanes" | "lineplaneangle" |
  "pointplanedistance" | "pointlinedistance" | "linesdistance" | "gradient" | "tangentplane" | "field" | "point2d" | "point3d" |
  "quadric3d" | "coord3d" | "limit2d" | "hessian3d" | "lagrange" |
  "doubleintegral3d" | "jacobian2d" | "lineintegral" | "parametricsurface" | "vectortheorem3d" |
  "plot2d" | "vectorfield2d" | "flow2d" | "datachart" | "calculusviz";
const colorBlocks = new Set<SupportedBlock>([
  "conic", "plot2d", "surface3d", "curve3d", "parametric2d", "polar2d", "contour", "vector2d", "vector3d", "vectorfield2d", "flow2d", "datachart", "calculusviz",
  "line3d", "plane3d", "gradient", "tangentplane", "field", "point2d", "point3d",
  "quadric3d", "coord3d", "limit2d", "hessian3d", "lagrange",
  "doubleintegral3d", "jacobian2d", "lineintegral", "parametricsurface", "vectortheorem3d",
]);
const crossProductOptions = new Set([
  "showPlane", "showNormal", "showArea", "showTriangle", "showVolume", "showSteps", "showInfo",
  "reverseOrder", "showDeterminant", "showRightHand",
  "showAnticommutative", "showDistributive", "showIdentities",
  "showCollapse", "collapseFactor", "collapseTarget",
  "showSignChallenge", "signChallengeMode", "signChallengeSeed",
]);
const line3dOptions = new Set([
  "showPoint", "showDirection", "showSegment", "showSteps", "showInfo", "segmentT", "tDomain",
  "paramName", "color", "colorPoint", "colorDirection", "labelPoint", "labelDirection", "label",
]);
const plane3dOptions = new Set([
  "mode", "showPoint", "showNormal", "showIntercepts", "showSteps", "showInfo", "xDomain", "yDomain",
  "color", "colorPoint", "colorNormal", "opacity", "labelPoint", "labelNormal", "labelU", "labelV", "label",
  // point-normal
  "point", "normal",
  // three-points
  "pointA", "pointB", "pointC",
  // point-vectors / parametric
  "vectorU", "vectorV",
  // general
  "A", "B", "C", "D",
]);
const angle3dOptions = new Set([
  "showArc", "showProjection", "showDiedro", "showNormals", "showIntersection", "showPerpendicular",
  "showFoot", "showClosestPoints", "showCommonPerpendicular",
  "showSteps", "showInfo",
  "colorLine1", "colorLine2", "colorArc",
  "colorPlane1", "colorPlane2", "colorNormal1", "colorNormal2", "colorDiedro",
  "colorLine", "colorPlane", "colorPoint", "colorProjection", "colorPerpendicular",
]);
const allowedBooleanSettings = new Set([
  "animated", "showInfo", "showLegend", "showTNB", "showVectors",
  "contours", "showTrail", "showVelocity", "showAcceleration",
  "showTangent", "showNormal", "followParticle", "showSteps", "showPlane", "showArea",
  "grid", "showParticles", "polarGrid", "showRadiusVector", "showLabels",
  "showArc", "showProjection", "showDiedro", "showNormals", "showIntersection", "showPerpendicular",
  "showFoot", "showClosestPoints", "showCommonPerpendicular",
  "showSurface", "showLevelCurves", "showProjections",
  "showTracePlane", "showTraceCurve", "showSurfaces", "showBasis",
  "showPaths", "showTaylor", "showContours", "showGradients",
  "showPrisms", "showBase", "showSourceGrid", "showJacobianCell",
  "closed", "showField", "showCurlMap", "showGridCurves", "showBoundary",
]);

/**
 * Persist a supported property in a single .bwjm graph block.
 * The source range must match exactly; never mutate other blocks.
 */
function updateGraphField(
  source: string,
  range: SourceRange,
  blockType: SupportedBlock,
  key: string,
  value: GraphOptionValue | undefined,
): string {
  const { start, end } = range;
  if (!Number.isInteger(start.offset) || !Number.isInteger(end.offset) ||
    start.offset < 0 || end.offset > source.length || end.offset <= start.offset) return source;
  const original = source.slice(start.offset, end.offset);
  const fence = String.fromCharCode(96).repeat(3);
  const newline = original.includes("\r\n") ? "\r\n" : "\n";
  const lines = original.split(/\r?\n/);
  if (lines[0].trim() !== fence + blockType || lines[lines.length - 1].trim() !== fence) return source;
  const setting = new RegExp("^\\s*" + key + "\\s*:");
  const matching: number[] = [];
  for (let i = 1; i < lines.length - 1; i++) if (setting.test(lines[i])) matching.push(i);
  if (matching.length > 1) return source;
  const next = [...lines];
  if (value === undefined) {
    if (!matching.length) return source;
    next.splice(matching[0], 1);
    return source.slice(0, start.offset) + next.join(newline) + source.slice(end.offset);
  }
  const entry = key + ": " + JSON.stringify(value);
  if (matching.length) {
    const index = matching[0];
    const indent = lines[index].match(/^\s*/)?.[0] ?? "";
    if (Array.isArray(value)) {
      // A YAML sequence can continue on indented lines, or with unindented dashes.
      const continuation: number[] = [];
      for (let i = index + 1; i < lines.length - 1; i++) {
        const line = lines[i].trim();
        if (!line || line.startsWith("#")) continue;
        if (!lines[i].startsWith(indent + " ") && !lines[i].startsWith(indent + "- ") &&
          !(lines[index].includes("[") && line.startsWith("]"))) break;
        continuation.push(i);
      }
      continuation.reverse().forEach(line => next.splice(line, 1));
    }
    next[index] = indent + entry;
  } else next.splice(-1, 0, entry);
  return source.slice(0, start.offset) + next.join(newline) + source.slice(end.offset);
}

export function updateGraphOption(
  source: string,
  range: SourceRange,
  blockType: SupportedBlock,
  key: string,
  value: GraphOptionValue,
): string {
  if ((colorBlocks.has(blockType) && key === "color") ||
    (blockType === "crossproduct" && (key === "colorU" || key === "colorPlane")) ||
    (blockType === "anglebetweenlines" && (key === "colorLine1" || key === "colorLine2")) ||
    (blockType === "anglebetweenplanes" && (key === "colorPlane1" || key === "colorPlane2")) ||
    (blockType === "lineplaneangle" && (key === "colorLine" || key === "colorPlane")) ||
    (blockType === "pointplanedistance" && (key === "colorPoint" || key === "colorPlane")) ||
    (blockType === "pointlinedistance" && (key === "colorPoint" || key === "colorLine")) ||
    (blockType === "linesdistance" && (key === "colorLine1" || key === "colorLine2")) ||
    (blockType === "surface3d" && key === "contourColor")) {
    if (typeof value !== "string" || !/^#[\da-f]{6}$/i.test(value)) return source;
    return updateGraphField(source, range, blockType, key, value);
  }
  if (
    blockType === "anglebetweenlines" ||
    blockType === "anglebetweenplanes" ||
    blockType === "lineplaneangle" ||
    blockType === "pointplanedistance" ||
    blockType === "pointlinedistance" ||
    blockType === "linesdistance"
  ) {
    if (!angle3dOptions.has(key)) return source;
    const updated = updateGraphField(source, range, blockType, key, value);
    if (updated === source) return source;
    const end = range.end.offset + updated.length - source.length;
    const node = parseMathMD(updated.slice(range.start.offset, end)).children[0];
    return node?.type === blockType ? updated : source;
  }
  if (blockType === "calculusviz" && (key === "partitions" || key === "riemannMethod")) {
    const updated = updateGraphField(
      source,
      range,
      blockType,
      key,
      key === "partitions" ? Number(value) : value,
    );
    if (updated === source) return source;
    const end = range.end.offset + updated.length - source.length;
    const node = parseMathMD(updated.slice(range.start.offset, end)).children[0];
    return node?.type === "calculusviz" ? updated : source;
  }
  if (blockType === "conic") {
    const allowed=new Set([
      "showCenter","showRadius","showDiameter","showChord","showSecant",
      "showTangent","showIntersections","showEquation","showInfo","showInteractiveControls",
      "showFocus","showVertices","showAxes","showDirectrices","showCoVertices","showLatusRectum",
      "showNormal","showParametric","showDirectrix","showAsymptotes","showRectangle",
    ]);
    if (!allowed.has(key) || typeof value !== "boolean") return source;
    const updated=updateGraphField(source,range,blockType,key,value);
    const end=range.end.offset+updated.length-source.length;
    const parsed=parseMathMD(updated.slice(range.start.offset,end)).children[0];
    return parsed?.type==="conic" ? updated : source;
  }
  if (blockType === "crossproduct") {
    if (!crossProductOptions.has(key)) return source;
    const updated = updateGraphField(source, range, blockType, key, value);
    if (updated === source) return source;
    const end = range.end.offset + updated.length - source.length;
    const node = parseMathMD(updated.slice(range.start.offset, end)).children[0];
    return node?.type === "crossproduct" ? updated : source;
  }
  if (blockType === "line3d") {
    if (!line3dOptions.has(key)) return source;
    const updated = updateGraphField(source, range, blockType, key, value);
    if (updated === source) return source;
    const end = range.end.offset + updated.length - source.length;
    const node = parseMathMD(updated.slice(range.start.offset, end)).children[0];
    return node?.type === "line3d" ? updated : source;
  }
  if (blockType === "plane3d") {
    if (!plane3dOptions.has(key)) return source;
    const updated = updateGraphField(source, range, blockType, key, value);
    if (updated === source) return source;
    const end = range.end.offset + updated.length - source.length;
    const node = parseMathMD(updated.slice(range.start.offset, end)).children[0];
    return node?.type === "plane3d" ? updated : source;
  }
  if (blockType === "quadric3d" && (key === "traceAxis" || key === "traceValue")) {
    if (key === "traceAxis" && value !== "x" && value !== "y" && value !== "z") return source;
    if (key === "traceValue" && (typeof value !== "number" || !Number.isFinite(value))) return source;
    const updated = updateGraphField(source, range, blockType, key, value);
    if (updated === source) return source;
    const end = range.end.offset + updated.length - source.length;
    const node = parseMathMD(updated.slice(range.start.offset, end)).children[0];
    return node?.type === "quadric3d" ? updated : source;
  }
  if (blockType === "coord3d" && key === "system") {
    if (value !== "cylindrical" && value !== "spherical") return source;
    const updated = updateGraphField(source, range, blockType, key, value);
    if (updated === source) return source;
    const end = range.end.offset + updated.length - source.length;
    const node = parseMathMD(updated.slice(range.start.offset, end)).children[0];
    return node?.type === "coord3d" ? updated : source;
  }
  if (blockType === "doubleintegral3d" && (key === "regionType" || key === "nx" || key === "ny")) {
    if (key === "regionType" && value !== "rect" && value !== "type1" && value !== "polar") return source;
    if ((key === "nx" || key === "ny") && (typeof value !== "number" || !Number.isInteger(value) || value < 2 || value > 24)) return source;
    const updated = updateGraphField(source, range, blockType, key, value);
    if (updated === source) return source;
    const end = range.end.offset + updated.length - source.length;
    const node = parseMathMD(updated.slice(range.start.offset, end)).children[0];
    return node?.type === "doubleintegral3d" ? updated : source;
  }
  if (blockType === "parametricsurface" && key === "orientation") {
    if (value !== "positive" && value !== "negative") return source;
    const updated = updateGraphField(source, range, blockType, key, value);
    if (updated === source) return source;
    const end = range.end.offset + updated.length - source.length;
    const node = parseMathMD(updated.slice(range.start.offset, end)).children[0];
    return node?.type === "parametricsurface" ? updated : source;
  }
  if (blockType === "vectortheorem3d" && (key === "theorem" || key === "shape")) {
    if (key === "theorem" && value !== "stokes" && value !== "gauss") return source;
    if (key === "shape" && !["hemisphere", "paraboloid", "sphere", "box", "cylinder"].includes(String(value))) return source;
    const updated = updateGraphField(source, range, blockType, key, value);
    if (updated === source) return source;
    const end = range.end.offset + updated.length - source.length;
    const node = parseMathMD(updated.slice(range.start.offset, end)).children[0];
    return node?.type === "vectortheorem3d" ? updated : source;
  }
  if (typeof value !== "boolean" && typeof value !== "number") return source;
  if (!allowedBooleanSettings.has(key)) return source;
  if (key === "showPlane" || key === "showArea") return source;
  const vector = blockType === "vector2d" || blockType === "vector3d";
  const allowsSteps =
    vector ||
    blockType === "gradient" ||
    blockType === "tangentplane" ||
    blockType === "quadric3d" ||
    blockType === "coord3d" ||
    blockType === "limit2d" ||
    blockType === "hessian3d" ||
    blockType === "lagrange" ||
    blockType === "doubleintegral3d" ||
    blockType === "jacobian2d" ||
    blockType === "lineintegral" ||
    blockType === "parametricsurface" ||
    blockType === "vectortheorem3d";
  if ((vector && key !== "showSteps" && key !== "showInfo") || (!allowsSteps && key === "showSteps"))
    return source;
  return updateGraphField(source, range, blockType, key, value);
}

export function resetSurfaceColor(source: string, range: SourceRange): string {
  const updated = updateGraphField(source, range, "surface3d", "color", undefined);
  const end = range.end.offset + updated.length - source.length;
  return updated !== source && parseMathMD(updated.slice(range.start.offset, end)).children[0]?.type === "surface3d"
    ? updated : source;
}

export function updateCrossProductVector(
  source: string,
  range: SourceRange,
  key: "u" | "v" | "w" | "origin",
  value: readonly [number, number, number],
): string {
  if (value.length !== 3 || !value.every(Number.isFinite)) return source;
  const updated = updateGraphField(source, range, "crossproduct", key, value);
  if (updated === source) return source;
  const end = range.end.offset + updated.length - source.length;
  const node = parseMathMD(updated.slice(range.start.offset, end)).children[0];
  return node?.type === "crossproduct" && node[key]?.every((component, index) => component === value[index])
    ? updated : source;
}

/** Validated slider preference, stored in the native parametric2d block. */
export function updateGraphNumericOption(
  source: string,
  range: SourceRange,
  blockType: "parametric2d",
  key: "trailLength",
  value: number,
): string {
  if (key !== "trailLength" || !Number.isInteger(value) ||
    value < 2 || value > 500) return source;
  return updateGraphField(source, range, blockType, key, value);
}


/** Numeric circle controls persist center/radius into the same .bwjm block. */
export function updateCircleDimensions(
  source:string,range:SourceRange,center:readonly [number,number],radius:number,
):string {
  if(!center.every(Number.isFinite)||!Number.isFinite(radius)||radius<=0||radius>10000||
    center.some(v=>Math.abs(v)>10000))return source;
  const first=updateGraphField(source,range,"conic","center",center);
  const rangeAfter={...range,end:{...range.end,offset:range.end.offset+first.length-source.length}};
  const second=updateGraphField(first,rangeAfter,"conic","radius",radius);
  const end=range.end.offset+second.length-source.length;
  const parsed=parseMathMD(second.slice(range.start.offset,end)).children[0];
  return parsed?.type==="conic"&&
    parsed.mode!=="general"&&parsed.mode!=="three-points"&&
    parsed.radius===radius&&parsed.center?.every((v,i)=>v===center[i])?second:source;
}

/** Persist a canonical ellipse's editable parameters without touching other blocks. */
export function updateEllipseDimensions(
  source:string,range:SourceRange,center:readonly[number,number],a:number,b:number,
):string {
  if(!center.every(Number.isFinite)||center.some(v=>Math.abs(v)>10000)||
    !Number.isFinite(a)||!Number.isFinite(b)||a<=0||b<=0||b>a||a>10000)return source;
  let next=source;
  let currentRange=range;
  for(const [key,value] of [
    ["center",center],["semiMajorAxis",a],["semiMinorAxis",b],
  ] as Array<[string,GraphOptionValue]>){
    const changed=updateGraphField(next,currentRange,"conic",key,value);
    currentRange={...currentRange,end:{...currentRange.end,
      offset:currentRange.end.offset+changed.length-next.length}};
    next=changed;
  }
  const parsed=parseMathMD(next.slice(range.start.offset,currentRange.end.offset)).children[0];
  return parsed?.type==="conic"&&parsed.conicType==="ellipse"&&
    (parsed.mode==="canonical"||parsed.mode==="center-axes")&&
    parsed.center?.every((v,i)=>v===center[i])&&
    parsed.semiMajorAxis===a&&parsed.semiMinorAxis===b?next:source;
}


/**
 * Persist circle interaction in the original construction mode. General circles
 * retain their quadratic coefficients and three-point circles keep three points.
 */
export function updateCircleInteraction(
  source:string,range:SourceRange,node:ConicNode,
  initial:CircleGeometry,change:CircleInteraction,
):string{
  const center=change.center??initial.center;
  const radius=change.radius??initial.radius;
  if(![...center,radius].every(Number.isFinite)||center.some(v=>Math.abs(v)>10000)||
    !(radius>0)||radius>10000)return source;
  let geometry:CircleGeometry;
  try{geometry=circleFromCenterRadius([center[0],center[1]],radius);}catch{return source;}
  const original=source.slice(range.start.offset,range.end.offset);
  if(!original.startsWith(String.fromCharCode(96).repeat(3)+"conic"))return source;
  const patches:Array<[string,GraphOptionValue]>=[];
  const moving=Boolean(change.center||change.radius);
  if(moving){
    if(node.mode==="general"){
      const factor=node.A??1;
      for(const key of ["A","B","C","D","E","F"] as const)
        patches.push([key,geometry.coefficients[key]*factor]);
    }else if(node.mode==="three-points"){
      const scale=radius/initial.radius;
      for(const key of ["pointA","pointB","pointC"] as const){
        const originalPoint=node[key];
        if(!originalPoint)return source;
        const point:[number,number]=[
          center[0]+scale*(originalPoint[0]-initial.center[0]),
          center[1]+scale*(originalPoint[1]-initial.center[1]),
        ];
        if(!point.every(Number.isFinite)||point.some(v=>Math.abs(v)>10000))return source;
        patches.push([key,point]);
      }
    }else if(node.mode==="canonical"||node.mode==="center-radius"||!node.mode){
      patches.push(["center",center],["radius",radius]);
    }else return source;
  }
  for(const [key,value] of Object.entries(change.angles??{})){
    if(!Number.isFinite(value)||Math.abs(value)>3600)return source;
    patches.push([key,value]);
  }
  if(change.tangentPoint){
    if(!change.tangentPoint.every(Number.isFinite))return source;
    patches.push(["tangentPoint",change.tangentPoint]);
  }
  if(!patches.length)return source;
  if(!node.viewCenter)patches.push(["viewCenter",initial.center]);
  if(!node.viewSpan)patches.push(["viewSpan",Math.max(3,initial.radius*1.55)]);
  let next=source,currentRange=range;
  for(const [key,value] of patches){
    const update=updateGraphField(next,currentRange,"conic",key,value);
    currentRange={...currentRange,end:{...currentRange.end,
      offset:currentRange.end.offset+update.length-next.length}};
    next=update;
  }
  const parsed=parseMathMD(next.slice(range.start.offset,currentRange.end.offset)).children[0];
  if(parsed?.type!=="conic"||parsed.conicType!=="circle")return source;
  try {
    const result=resolveCircle(parsed);
    if(Math.hypot(result.center[0]-center[0],result.center[1]-center[1])>1e-6||
       Math.abs(result.radius-radius)>1e-6)return source;
  }catch{return source;}
  return next;
}


/** One validated, mode-preserving update for ellipse pointer/keyboard interactions. */
export function updateEllipseInteraction(
  source:string,range:SourceRange,node:ConicNode,
  original:EllipseGeometry,change:EllipseInteraction,
):string{
  const center=change.center??original.center;
  const a=change.a??original.a,b=change.b??original.b;
  let nextGeometry:EllipseGeometry;
  try{nextGeometry=ellipseFromCenter(center,a,b,"x",original.rotation);}catch{return source;}
  const patches:Array<[string,GraphOptionValue]>=[];
  if(change.center||change.a!==undefined||change.b!==undefined){
    if(node.mode==="foci"){
      patches.push(["focus1",nextGeometry.focus1],["focus2",nextGeometry.focus2],
        ["sumDistances",2*nextGeometry.a]);
    }else if(node.mode==="general"){
      const baseline=coefficientsFromEllipse(original.center,original.a,original.b,original.rotation);
      const factor=(node.A??baseline.A)/baseline.A;
      const next=coefficientsFromEllipse(center,a,b,original.rotation);
      for(const key of ["A","B","C","D","E","F"] as const)
        patches.push([key,next[key]*factor]);
    }else if(node.mode==="canonical"||node.mode==="center-axes"){
      patches.push(["center",center],["semiMajorAxis",a],["semiMinorAxis",b]);
    }else return source;
  }
  if(change.tangentAngle!==undefined){
    if(!Number.isFinite(change.tangentAngle)||Math.abs(change.tangentAngle)>3600)return source;
    patches.push(["tangentAngle",change.tangentAngle]);
  }
  if(patches.length===0)return source;
  if(!node.viewCenter)patches.push(["viewCenter",original.center]);
  if(!node.viewSpan)patches.push(["viewSpan",Math.max(4,original.a*1.7,original.b*2,
    node.showDirectrices&&original.directrixOffset!==undefined&&
      original.directrixOffset<=original.a*4?original.directrixOffset*1.15:0)]);
  let nextSource=source,current=range;
  for(const [key,value] of patches){
    const changed=updateGraphField(nextSource,current,"conic",key,value);
    current={...current,end:{...current.end,offset:current.end.offset+changed.length-nextSource.length}};
    nextSource=changed;
  }
  const parsed=parseMathMD(nextSource.slice(range.start.offset,current.end.offset)).children[0];
  if(parsed?.type!=="conic"||parsed.conicType!=="ellipse")return source;
  try{
    const verified=resolveEllipse(parsed);
    const delta=Math.hypot(verified.center[0]-center[0],verified.center[1]-center[1]);
    if(delta>1e-5*Math.max(1,a)||Math.abs(verified.a-a)>1e-5*Math.max(1,a)||
      Math.abs(verified.b-b)>1e-5*Math.max(1,b))return source;
  }catch{return source;}
  return nextSource;
}


/**
 * Update one parabola atomically, preserving canonical, general or focus-directrix
 * construction. A stable viewport prevents the curve jumping under the pointer.
 */
export function updateParabolaInteraction(
  source:string,range:SourceRange,node:ConicNode,original:ParabolaGeometry,
  change:ParabolaInteraction,
):string{
  const vertex=change.vertex??original.vertex;
  const p=change.p??original.p,rotation=change.rotation??original.rotation;
  let shape:ParabolaGeometry;
  try{shape=parabolaFromVertex(vertex,p,"x",rotation);}catch{return source;}
  const patches:Array<[string,GraphOptionValue]>=[];
  const moving=Boolean(change.vertex||change.p!==undefined||change.rotation!==undefined);
  if(moving){
    if(node.mode==="focus-directrix"){
      const scale=Math.hypot(node.directrix?.A??0,node.directrix?.B??0);
      if(!(scale>0))return source;
      patches.push(["focus",shape.focus],["directrix",{
        A:shape.directrix.a*scale,B:shape.directrix.b*scale,C:shape.directrix.c*scale,
      }]);
    }else if(node.mode==="general"){
      const factor=(node.A??0)+(node.C??0);
      if(!Number.isFinite(factor)||Math.abs(factor)<1e-12)return source;
      const next=coefficientsFromParabola(vertex,p,rotation);
      for(const key of ["A","B","C","D","E","F"] as const)
        patches.push([key,next[key]*factor]);
    }else if(node.mode==="canonical"){
      patches.push(["center",vertex],["focalParameter",p],
        ["rotation",rotation-(node.axis==="y"?Math.PI/2:0)]);
    }else return source;
  }
  if(change.tangentParameter!==undefined){
    if(!Number.isFinite(change.tangentParameter)||Math.abs(change.tangentParameter)>1000)return source;
    patches.push(["tangentParameter",change.tangentParameter]);
  }
  if(patches.length===0)return source;
  if(!node.viewCenter)patches.push(["viewCenter",original.vertex]);
  if(!node.viewSpan)patches.push(["viewSpan",Math.max(3,Math.abs(original.p)*5)]);
  let updated=source,current=range;
  for(const [key,value] of patches){
    const next=updateGraphField(updated,current,"conic",key,value);
    current={...current,end:{...current.end,offset:current.end.offset+next.length-updated.length}};
    updated=next;
  }
  const parsed=parseMathMD(updated.slice(range.start.offset,current.end.offset));
  const result=parsed.children[0];
  if(parsed.diagnostics.some(d=>d.severity==="error")||
    result?.type!=="conic"||result.conicType!=="parabola")return source;
  try{
    const verified=resolveParabola(result);
    if(Math.hypot(verified.vertex[0]-vertex[0],verified.vertex[1]-vertex[1])>
        1e-5*Math.max(1,Math.abs(p))||
       Math.abs(verified.p-p)>1e-5*Math.max(1,Math.abs(p))||
       Math.hypot(Math.cos(verified.rotation)-Math.cos(rotation),
         Math.sin(verified.rotation)-Math.sin(rotation))>1e-5)return source;
  }catch{return source;}
  return updated;
}


/** Persist a hyperbola manipulation within the original conic block and definition mode. */
export function updateHyperbolaInteraction(
  source:string,range:SourceRange,node:ConicNode,initial:HyperbolaGeometry,
  change:HyperbolaInteraction,
):string{
  const center=change.center??initial.center,a=change.a??initial.a,
    b=change.b??initial.b,rotation=change.rotation??initial.rotation;
  let geometry:HyperbolaGeometry;
  try{geometry=hyperbolaFromCenter(center,a,b,"x",rotation);}
  catch{return source;}
  const patches:Array<[string,GraphOptionValue]>=[];
  if(change.center||change.a!==undefined||change.b!==undefined||
     change.rotation!==undefined){
    if(node.mode==="foci"){
      if(change.rotation!==undefined)return source;
      patches.push(["focus1",geometry.focus1],["focus2",geometry.focus2],
        ["diffDistances",2*geometry.a]);
    }else if(node.mode==="general"){
      const baseline=hyperbolaCoefficients(initial.center,initial.a,
        initial.b,initial.rotation);
      const key=(["A","B","C"] as const).reduce((best,key)=>
        Math.abs(baseline[key])>Math.abs(baseline[best])?key:best,"A");
      if(Math.abs(baseline[key])<=1e-12)return source;
      const old=node[key];
      if(!Number.isFinite(old))return source;
      const factor=old!/baseline[key];
      const updated=hyperbolaCoefficients(center,a,b,rotation);
      for(const name of ["A","B","C","D","E","F"] as const)
        patches.push([name,updated[name]*factor]);
    }else if(node.mode==="canonical"||node.mode==="center-axes"){
      patches.push(["center",center],["semiMajorAxis",a],["semiMinorAxis",b],
        ["rotation",rotation-(node.axis==="y"?Math.PI/2:0)]);
    }else return source;
  }
  if(change.tangentParameter!==undefined){
    if(!Number.isFinite(change.tangentParameter)||
      Math.abs(change.tangentParameter)>1000)return source;
    patches.push(["tangentParameter",change.tangentParameter]);
  }
  if(patches.length===0)return source;
  if(!node.viewCenter)patches.push(["viewCenter",initial.center]);
  if(!node.viewSpan)patches.push(["viewSpan",Math.max(4,initial.c*1.7,initial.b*2.1)]);
  let result=source,current=range;
  for(const [name,value] of patches){
    const next=updateGraphField(result,current,"conic",name,value);
    current={...current,end:{...current.end,
      offset:current.end.offset+next.length-result.length}};
    result=next;
  }
  const parsed=parseMathMD(result.slice(range.start.offset,current.end.offset));
  const nodeAfter=parsed.children[0];
  if(parsed.diagnostics.some(item=>item.severity==="error")||
    nodeAfter?.type!=="conic"||nodeAfter.conicType!=="hyperbola")return source;
  try{
    const found=resolveHyperbola(nodeAfter);
    if(Math.hypot(found.center[0]-center[0],found.center[1]-center[1])>
      1e-5*Math.max(1,a,b)||Math.abs(found.a-a)>1e-5*Math.max(1,a)||
      Math.abs(found.b-b)>1e-5*Math.max(1,b))return source;
    const angle=2*(found.rotation-rotation);
    if(Math.hypot(Math.sin(angle),1-Math.cos(angle))>1e-5)return source;
  }catch{return source;}
  return result;
}
