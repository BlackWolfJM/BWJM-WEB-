import { compileExpression, evaluateExpression, sample1D, sampleSurface, extractFreeParameters } from "./mathEngine.js";
import {
  computeExactArea,
  computePiecewiseArea,
  computeRiemannPartition,
  findIntersections,
} from "./regionRiemann.js";
import {
  computeCrossSection,
  computeRevolutionVolume,
  sampleRevolutionMesh,
} from "./solidRevolution.js";
import { 
  computeGreensTheorem,
  computeKinematics,
  computeKinematicsSeries,
  computeLineIntegral,
  integrateFieldLine,
  sampleParametricTrajectory,
  sampleVectorField2D,
} from "./vectorCalculus.js";

export { compileExpression, evaluateExpression, sample1D, sampleSurface, extractFreeParameters };
export { expressionToLatex } from "./latex.js";
export { serializeScientificTable } from "./scientificTable.js";
export { generateFunctionTable, summarizeColumn, fitLinearRegression } from "./scientificAnalysis.js";
export { sampleParametric2D } from "./parametric2d.js";
export { samplePolar2D } from "./polar2d.js";
export type { Polar2DSampleResult, PolarKinematics } from "./polar2d.js";
export { sampleFlow2D } from "./flow2d.js";
export { computeCalculusViz } from "./calculusViz.js";
export { computeVectorStudy } from "./vectorStudy.js";
export type { VectorStudyInput, VectorStudyResult, VectorStudyStep, VectorStudyArrow, VectorStudyMode } from "./vectorStudy.js";
export type { CalculusSpec, CalculusVizResult } from "./calculusViz.js";
export type { ScientificSummary, RegressionResult } from "./scientificAnalysis.js";
export type { ScientificCell, ScientificTableFormat } from "./scientificTable.js";
export { computeExactArea, computePiecewiseArea, computeRiemannPartition, findIntersections };
export { computeCrossSection, computeRevolutionVolume, sampleRevolutionMesh };
export {
  computeGreensTheorem,
  computeKinematics,
  computeKinematicsSeries,
  computeLineIntegral,
  integrateFieldLine,
  sampleParametricTrajectory,
  sampleVectorField2D,
};
export {
  crossProduct,
  crossMagnitude,
  computeCrossProductScene,
  computeCrossProductStudy,
  computeCrossProductOrientation,
  computeCrossProductArea,
  computeCrossProductAnticommutativity,
  computeCrossProductDistributivity,
  inspectCrossProductIdentities,
  verifyPerpendicularity,
  describeCrossProductDeterminant,
  isParallel,
  tripleProduct,
  parallelepipedVolume,
  computeParallelepipedVolume,
  computeTripleProductStudy,
  interpolateCollapseVector,
  computeCollapseStudy,
  testCoplanarity,
  detectCrossProductErrors,
  generateSignChallengeExercise,
  computeLine3DInfo,
  computePlane3DInfo,
  lineLineRelation,
  linePlaneIntersection,
  computePlaneFromPoints,
  computePlaneFromVectors,
  planePlaneIntersection,
  threePlanesIntersection,
  angleBetweenLines,
  angleBetweenPlanes,
  linePlaneAngle,
  pointPlaneDistance,
  pointLineDistance,
  linesDistance,
  normalToPlaneFromVectors,
  crossProductWithSteps,
  isFiniteVector,
} from "./vectorOps.js";
export {
  classifyConic,
  focusDirectrixToGeneral,
  fociToGeneral,
  centerRadiusToGeneral,
  centerAxesToGeneral,
  focusPointToParabola,
  circleFromThreePoints,
  completeSquare,
  identifyConicFromMode,
} from "./conicOps.js";
export type { ConicType, ConicMode, ConicInfo } from "./conicOps.js";
export {
  circleFromCenterRadius,
  circleFromCoefficients,
  parseCircleEquation,
  circleGeometryFromThreePoints,
  resolveCircle,
  serializeCircleBlock,
} from "./conics/circleGeometry.js";
export type { CircleCoefficients, CircleGeometry } from "./conics/circleGeometry.js";
export {
  parseEllipseEquation,
  ellipseFromGeneral,
  coefficientsFromEllipse,
  ellipseAxisCrossings,
  ellipseParametricPoint,
  ellipseTangentNormal,
  ellipseParametricTex,
} from "./conics/ellipseEquation.js";
export type {
  EllipsePoint,
  EllipseCoefficients,
  EllipseDefinition,
  EllipseLine,
} from "./conics/ellipseEquation.js";
export {
  ellipsePoint,
  ellipseFromCenter,
  ellipseFromFoci,
  resolveEllipse,
  serializeEllipseBlock,
} from "./conics/ellipseGeometry.js";
export type { EllipseGeometry } from "./conics/ellipseGeometry.js";
export {
  parabolaPoint,
  coefficientsFromParabola,
  parabolaFromVertex,
  parabolaFromFocusDirectrix,
  parabolaFromGeneral,
  parseParabolaEquation,
  parabolaParametricPoint,
  parabolaTangentNormal,
  parabolaAxisIntersections,
  parabolaParametricTex,
  resolveParabola,
  serializeParabolaBlock,
} from "./conics/parabolaGeometry.js";
export type {
  ParabolaPoint,
  ParabolaCoefficients,
  ParabolaLine,
  ParabolaGeometry,
} from "./conics/parabolaGeometry.js";
export {
  hyperbolaPoint,
  hyperbolaCoefficients,
  hyperbolaFromCenter,
  hyperbolaFromFoci,
  hyperbolaFromGeneral,
  parseHyperbolaEquation,
  hyperbolaParametricPoint,
  hyperbolaTangentNormal,
  hyperbolaAxisIntersections,
  hyperbolaParametricTex,
  resolveHyperbola,
  serializeHyperbolaBlock,
} from "./conics/hyperbolaGeometry.js";
export type {
  HyperbolaPoint,
  HyperbolaBranch,
  HyperbolaCoefficients,
  HyperbolaLine,
  HyperbolaGeometry,
} from "./conics/hyperbolaGeometry.js";
export { computeConicScene } from "./conics/conicScene.js";
export type {
  ConicSceneCurve,
  ConicSceneMarker,
  ConicSceneResult,
} from "./conics/conicScene.js";
export {
  formatCalculusLatex,
  describeMathMDNodeHeader,
  buildCalculusNodeReport,
  buildVectorNodeReport,
  buildContourNodeReport,
  buildCrossProductNodeReport,
  buildConicNodeReport,
  buildPlot2DNodeReport,
  buildSurface3DNodeReport,
  buildParametric2DNodeReport,
  buildPolar2DNodeReport,
  buildVectorField2DNodeReport,
  buildCurve3DNodeReport,
  buildLine3DNodeReport,
  buildPlane3DNodeReport,
  buildAngleBetweenLinesNodeReport,
  buildAngleBetweenPlanesNodeReport,
  buildLinePlaneAngleNodeReport,
  buildPointPlaneDistanceNodeReport,
  buildPointLineDistanceNodeReport,
  buildLinesDistanceNodeReport,
  buildGradientNodeReport,
  buildTangentPlaneNodeReport,
  buildFieldNodeReport,
  buildPointNodeReport,
  buildQuadric3DNodeReport,
  buildCoord3DNodeReport,
  buildLimit2DNodeReport,
  buildHessian3DNodeReport,
  buildLagrangeNodeReport,
  buildTrajectoryReadoutData,
  buildStructuredNodeReport,
} from "./nodeReports.js";
export {
  computeQuadric3DStudy,
  computeCoord3DStudy,
  computeLimit2DStudy,
  computeHessian3DStudy,
  computeLagrangeStudy,
  type QuadricPresetKind,
  type QuadricMeshPatch,
  type QuadricTraceCurve3D,
  type Quadric3DStudyResult,
  type Coord3DStudyResult,
  type LimitPathSample,
  type Limit2DStudyResult,
  type CriticalPointClassification,
  type Hessian3DStudyResult,
  type LagrangeCandidatePoint,
  type LagrangeStudyResult,
} from "./multivariableStudy.js";
export type {
  MathMDNodeHeaderInfo,
  ReportMetricItem,
  ReportDetailSection,
  ReportStepItem,
  StructuredNodeReport,
  TrajectoryReadoutData,
} from "./nodeReports.js";
export type {
  AnticommutativityInfo,
  DistributivityInfo,
  SymbolicIdentityProof,
  CrossProductIdentityReport,
  CrossProductAreaInfo,
  CrossProductCofactor,
  CrossProductDeterminant,
  CrossProductOrientation,
  CrossProductScene,
  CrossProductStudy,
  CrossStep,
  PerpendicularityInfo,
  ParallelepipedVolumeInfo,
  TripleProductStudy,
  CollapseStudy,
  CoplanarityTest,
  CrossProductErrorType,
  CrossProductError,
  SignChallengeExercise,
  Line3DInfo,
  Plane3DInfo,
  LineLineRelation,
  LinePlaneIntersection,
  PlaneFromPointsInfo,
  PlaneFromVectorsInfo,
  PlanePlaneIntersection,
  ThreePlanesIntersection,
  AngleBetweenLinesInfo,
  AngleBetweenPlanesInfo,
  LinePlaneAngleInfo,
  PointPlaneDistanceInfo,
  PointLineDistanceInfo,
  LinesDistanceInfo,
  Vector2,
  Vector3,
} from "./vectorOps.js";
export type {
  ExactAreaResult,
  IntersectionPoint,
  PiecewiseAreaResult,
  RiemannPartitionResult,
  RiemannRectangle,
  SubintervalArea,
} from "./regionRiemann.js";
export type {
  CrossSectionResult,
  RevolutionAxis,
  RevolutionMeshResult,
  RevolutionVolumeResult,
} from "./solidRevolution.js";
export type {
  CurveParametric,
  FieldLineOptions,
  FieldLineResult,
  GreensTheoremOptions,
  GreensTheoremResult,
  KinematicsResult,
  KinematicsSeries,
  LineIntegralResult,
  Vector2D,
  Vector3D,
  VectorFieldAnalysis2D,
  VectorFieldPoint2D,
} from "./vectorCalculus.js";
export {
  computeDoubleIntegral3DStudy,
  computeJacobian2DStudy,
  computeLineIntegralStudy,
  computeParametricSurfaceStudy,
  computeVectorTheorem3DStudy,
} from "./vectorCalculusStudy.js";
export type {
  DoubleIntegralRegionKind,
  RiemannPrism3D,
  DoubleIntegral3DStudyResult,
  JacobianCurve2D,
  Jacobian2DStudyResult,
  LineIntegralStudyResult,
  ParametricSurfaceStudyResult,
  VectorTheoremMode,
  VectorTheoremShapeKind,
  TheoremMesh3D,
  VectorTheorem3DStudyResult,
} from "./vectorCalculusStudy.js";

export default {
  compileExpression,
  evaluateExpression,
  sample1D,
  sampleSurface,
  findIntersections,
  computeExactArea,
  computePiecewiseArea,
  computeRiemannPartition,
  computeRevolutionVolume,
  computeCrossSection,
  sampleRevolutionMesh,
  computeGreensTheorem,
  computeKinematics,
  computeKinematicsSeries,
  integrateFieldLine,
  sampleParametricTrajectory,
  sampleVectorField2D,
  computeLineIntegral,
};

