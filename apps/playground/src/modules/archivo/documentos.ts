export {
  type WorkspaceDocument,
  type WorkspaceState,
  type DocumentInsertSnapshot,
  type DocumentInsertStatus,
  insertDocumentAtSnapshot,
  createWorkspaceDocument,
  initialWorkspace,
  normalizeFilename,
  renameWorkspaceDocument,
  updateActiveContent,
  openWorkspaceDocument,
  closeWorkspaceDocument,
  markDocumentSaved,
  persistDraft,
  getDraft,
  clearDraft,
  useDocumentWorkspace,
} from "../../workspaceDocuments.js";

export const SAMPLE_LESSONS: Record<string, { title: string; filename: string; content: string }> = {
  riemann: {
    title: "1. Área entre curvas y suma de Riemann",
    filename: "area_riemann.bwjm",
    content: `# Área entre curvas y suma de Riemann

Las curvas $f_a(x) = a\\cdot x$ y $g(x) = x^2$, con $a > 0$, se cruzan en $(0, 0)$ y $(a, a^2)$; la región encerrada está en $[0, a]$.

$$
A(a) = \\int_0^a (a\\cdot x - x^2)\\,dx = \\frac{a^3}{6}
$$

**Cuando $a = 1$**, el resultado particular es **1/6**; para otros valores de $a$, la referencia cambia junto con la región. La suma de punto medio aproxima esta área usando $n$ rectángulos.

## Parámetros de Riemann

\`\`\`slider
name: n
min: 2
max: 50
step: 1
default: 10
\`\`\`

\`\`\`slider
name: a
min: 0.1
max: 2
step: 0.1
default: 1
\`\`\`

## Ambas curvas, cruces y rectángulos en una escena

\`\`\`calculusviz
id: riemann-interactive
mode: area-dx
domain: [0, 2]
f: a*x
g: x^2
samples: 160
\`\`\`
`,
  },
  revolution: {
    title: "2. Sólidos de Revolución & Giro a 3π",
    filename: "solido_revolucion.bwjm",
    content: `# Sólido de Revolución y Giro Continuo

> **Regla geométrica (Sección 4):** Cuando una región plana gira en torno a un eje, tras $2\\pi$ se completa una vuelta entera. Continuar el barrido hasta $3\\pi$ añade un ciclo cinemático adicional, pero **el volumen del conjunto de puntos no varía tras $2\\pi$**.

El volumen del sólido generado por $y=x$ y $y=x^2$ al girar alrededor del eje $x$ es:

$$
V = \\pi \\int_{0}^{1} (x^2 - x^4)\\,dx = \\pi \\left[ \\frac{x^3}{3} - \\frac{x^5}{5} \\right]_0^1 = \\frac{2\\pi}{15} \\approx 0.41888
$$

## Control del Ángulo de Giro

Pulsa **Play** para observar el barrido en el espacio tridimensional de $0$ a $3\\pi$:

\`\`\`slider
name: alpha
min: 0.1
max: 9.42
step: 0.15
default: 6.28
\`\`\`

## Vista Tridimensional del Sólido

\`\`\`surface3d
equation: sqrt(x^2 + y^2) * sin(alpha * 0.1)
x: [-2, 2]
y: [-2, 2]
samples: 50
contours: true
\`\`\`
`,
  },
  surface: {
    title: "3. Superficie 3D y Oscilador Armónico",
    filename: "onda_armonica.bwjm",
    content: `# Superficie 3D y Oscilador Armónico

Visualización tridimensional interactiva de ondas estacionarias:

$$
z(x, y) = A \\cdot \\frac{\\sin(\\omega \\sqrt{x^2 + y^2})}{\\sqrt{x^2 + y^2}}
$$

\`\`\`slider
name: amplitud
min: 0.2
max: 3.0
step: 0.1
default: 1.5
\`\`\`

\`\`\`slider
name: frecuencia
min: 0.5
max: 4.0
step: 0.25
default: 1.5
\`\`\`

\`\`\`surface3d
equation: amplitud * sin(frecuencia * sqrt(x^2 + y^2 + 0.1))
x: [-6, 6]
y: [-6, 6]
samples: 55
contours: true
\`\`\`
`,
  },
  vector_calculus: {
    title: "4. Cinemática Espacial & Marco Frenet (TNB) en Hélice 3D",
    filename: "cinematica_helice_3d.bwjm",
    content: `# Cinemática Espacial y Triedro de Frenet-Serret

> **Geometría Diferencial de Curvas:** Para una partícula con trayectoria $\\mathbf{r}(t) = (\\cos t, \\sin t, t/3)$, el vector tangente $\\mathbf{T}$, la normal principal $\\mathbf{N}$ y la binormal $\\mathbf{B} = \\mathbf{T} \\times \\mathbf{N}$ constituyen un marco ortonormal móvil. La curvatura $\\kappa = 0.9$ y la torsión $\\tau = 0.3$ describen cómo la curva se flexiona y escapa de su plano osculador.

$$
\\mathbf{r}(t) = \\left( \\cos(t), \\sin(t), \\frac{t}{3} \\right), \\quad |\\mathbf{v}(t)| = \\frac{\\sqrt{10}}{3} \\approx 1.054, \\quad \\kappa = \\frac{9}{10} = 0.9, \\quad \\tau = \\frac{3}{10} = 0.3
$$

## Control de Tiempo y Movimiento

Ajusta el parámetro temporal $t$ o pulsa Play para activar la cinemática animada:

\`\`\`slider
name: t
min: 0.0
max: 6.28
step: 0.05
default: 1.57
\`\`\`

## Visualización Tridimensional de la Curva y Triedro Móvil

\`\`\`curve3d
x: cos(t)
y: sin(t)
z: t / 3
tDomain: [0, 6.28]
color: "#0284c7"
animated: true
showVectors: true
showTNB: true
showLegend: false
showInfo: false
\`\`\`
`,
  },
  vector_field: {
    title: "5. Campos Vectoriales 2D & Teorema de Green",
    filename: "campo_vectorial_green.bwjm",
    content: `# Campos Vectoriales, Circulación y Teorema de Green

> **Cálculo Vectorial:** Para el campo de velocidades en rotación rígida $\\mathbf{F}(x, y) = (-y, x)$, el rotacional mide la velocidad angular local $(\\nabla \\times \\mathbf{F})_z = 2$. Por el Teorema de Green, la circulación a lo largo de la frontera circular $C$ es igual a la integral doble del rotacional sobre el disco encerrado:

$$
\\oint_C \\mathbf{F} \\cdot d\\mathbf{r} = \\iint_D (\\nabla \\times \\mathbf{F})_z\\,dA = 2 \\cdot \\text{Área}(D) = 2\\pi \\approx 6.28318
$$

## Visualización del Campo Vectorial 2D

\`\`\`vectorfield2d
field: ["-y", "x"]
xDomain: [-3, 3]
yDomain: [-3, 3]
density: 12
color: "#0284c7"
\`\`\`
`,
  },
};
